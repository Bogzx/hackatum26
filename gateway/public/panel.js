// "What the cloud saw": a live view of every request the gateway recorded. Recorded text comes from app
// screens and is untrusted, so it is only ever inserted as text nodes, never as HTML.
'use strict';

const POLL_MS = 1000;
const SCRIPTED = 'Scripted planner, no model';
const HANDLE = /<[A-Z]+_\d+>/g;

const state = {
  sessions: [],
  selected: null,
  follow: true,
  records: [],
  query: '',
  search: null,
  health: null,
  down: false,
  open: new Set(),
};

function el(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat()) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function fill(container, ...children) {
  container.replaceChildren(...children.flat().filter((c) => c !== undefined && c !== null && c !== false));
}

async function getJson(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

// Matches the query ignoring case and whitespace, like the server-side search.
function queryPattern() {
  const chars = [...state.query.replace(/\s+/g, '')];
  if (chars.length === 0) return null;
  const escaped = chars.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(escaped.join('\\s*'), 'gi');
}

function countHits(texts) {
  const pattern = queryPattern();
  if (pattern === null) return 0;
  let hits = 0;
  for (const text of texts) hits += (text.match(pattern) ?? []).length;
  return hits;
}

function withHandles(text) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(HANDLE)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(el('span', { class: 'handle' }, match[0]));
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

// Text with search matches in <mark> and handles as chips.
function rich(text) {
  const pattern = queryPattern();
  if (pattern === null) return withHandles(text);
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match[0] === '') continue;
    if (match.index > last) parts.push(...withHandles(text.slice(last, match.index)));
    parts.push(el('mark', {}, match[0]));
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(...withHandles(text.slice(last)));
  return parts;
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function time(iso) {
  return iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }) : '';
}

function describeAction(action) {
  if (!action || typeof action !== 'object') return '';
  const { type, ...fields } = action;
  const args = Object.entries(fields).map(([key, value]) =>
    key === 'target' ? `#${value}` : `${key}=${JSON.stringify(value)}`,
  );
  return [type, ...args].join(' ');
}

// One step = a request record and the provider and response records that follow it.
function groupSteps(records) {
  const steps = [];
  for (const record of records) {
    if (record.kind === 'request' || record.kind === 'rejected' || steps.length === 0) {
      steps.push({ request: record, providers: [], response: undefined });
    } else if (record.kind === 'provider') steps.at(-1).providers.push(record);
    else if (record.kind === 'response') steps.at(-1).response = record;
  }
  return steps;
}

function providerTexts(provider) {
  if (provider.cached || provider.scripted) return { prompt: '', reply: provider.content ?? provider.message ?? '' };
  const exchange = (provider.exchanges ?? []).at(-1);
  if (!exchange) return { prompt: '', reply: provider.message ?? '' };
  const request = parse(exchange.requestText);
  const messages = Array.isArray(request?.messages) ? request.messages : [];
  const prompt = messages.filter((m) => m.role !== 'system').map((m) => `[${m.role}]\n${m.content}`).join('\n\n');
  const response = parse(exchange.responseText);
  const reply = response?.choices?.[0]?.message?.content ?? response?.content ?? exchange.responseText;
  return { prompt, reply: typeof reply === 'string' ? reply : JSON.stringify(reply) };
}

function detailsBlock(key, title, text) {
  const hits = countHits([text]);
  const details = el(
    'details',
    { open: state.open.has(key) || hits > 0, ontoggle: (e) => toggleOpen(key, e.currentTarget.open) },
    el('summary', {}, hits > 0 ? `${title} · ${hits} match${hits === 1 ? '' : 'es'}` : title),
    el('pre', {}, rich(text)),
  );
  return details;
}

function modelBlock(key, title, prompt, reply) {
  const hits = countHits([prompt, reply]);
  return el(
    'details',
    { open: state.open.has(key) || hits > 0, ontoggle: (e) => toggleOpen(key, e.currentTarget.open) },
    el('summary', {}, hits > 0 ? `${title} · ${hits} match${hits === 1 ? '' : 'es'}` : title),
    prompt ? [el('span', { class: 'label' }, 'Prompt'), el('pre', {}, rich(prompt))] : null,
    el('span', { class: 'label' }, 'Reply'),
    el('pre', {}, rich(reply)),
  );
}

function toggleOpen(key, open) {
  if (open) state.open.add(key);
  else state.open.delete(key);
}

function screenList(body) {
  const nodes = Array.isArray(body?.screen?.nodes) ? body.screen.nodes : [];
  const shown = nodes.filter((n) => n.text || n.hint);
  if (shown.length === 0) return el('p', { class: 'thought' }, 'No text on this screen.');
  return el(
    'ul',
    { class: 'screen-text' },
    shown.map((n) =>
      el(
        'li',
        {},
        el('span', { class: 'role' }, n.role),
        rich(n.text),
        n.hint ? el('span', { class: 'thought' }, ' hint: ', rich(n.hint)) : null,
      ),
    ),
  );
}

function stepCard(step) {
  const request = step.request;
  const key = `${state.selected}:${request.seq}`;
  if (request.kind === 'rejected') {
    const raw = request.received ?? request.receivedPrefix ?? request.receivedBase64 ?? '';
    return el(
      'article',
      { class: 'step' },
      el('div', { class: 'step-head' }, el('span', { class: 'tag err' }, 'Rejected'), el('span', {}, request.reason),
        el('time', { class: 'step-time' }, time(request.at))),
      detailsBlock(`${key}:raw`, 'Exact body received', raw),
    );
  }
  const body = parse(request.received ?? '') ?? {};
  const off = request.blindfold === 'off';
  const response = step.response?.response;
  const texts = [request.received ?? ''];
  const blocks = [];
  step.providers.forEach((provider, i) => {
    const { prompt, reply } = providerTexts(provider);
    texts.push(prompt, reply);
    const title = provider.scripted
      ? `Scripted reply${i > 0 ? ' 2' : ''} · no model`
      : `Model call${i > 0 ? ' 2 (repair)' : ''}${provider.cached ? ' · from cache, nothing sent' : ''}`;
    blocks.push(modelBlock(`${key}:call${i}`, title, prompt, reply));
  });
  const hits = countHits(texts);
  const cached = step.providers.length > 0 && step.providers.every((p) => p.cached);
  const scripted = step.providers.some((p) => p.scripted);

  let decision;
  if (response?.kind === 'action') {
    decision = el('div', { class: 'decision' }, el('span', { class: 'action' }, rich(describeAction(response.action))),
      response.thought ? el('p', { class: 'thought' }, rich(response.thought)) : null);
  } else if (response?.kind === 'error') {
    decision = el('div', { class: 'decision' }, el('span', {}, el('span', { class: 'tag err' }, response.code)),
      el('p', { class: 'error-message' }, response.message));
  } else {
    decision = el('p', { class: 'thought' }, 'Waiting for the model…');
  }

  return el(
    'article',
    { class: `step${off ? ' off' : ''}` },
    el(
      'div',
      { class: 'step-head' },
      el('span', { class: 'step-no' }, `Step ${request.step}`),
      el('span', { class: 'step-app' }, body.screen?.app ?? ''),
      off ? el('span', { class: 'tag off' }, 'Blindfold off · raw text') : null,
      hits > 0 ? el('span', { class: 'tag hit' }, `${hits} match${hits === 1 ? '' : 'es'}`) : null,
      cached ? el('span', { class: 'tag cached' }, 'cached') : null,
      scripted ? el('span', { class: 'tag cached' }, SCRIPTED) : null,
      el('time', { class: 'step-time', datetime: request.at }, time(request.at)),
    ),
    decision,
    el('span', { class: 'label' }, 'Screen text received'),
    screenList(body),
    detailsBlock(`${key}:raw`, 'Exact request body received', request.received ?? ''),
    blocks,
  );
}

const REJECTED = '_rejected';

function count(session) {
  if (session.id === REJECTED) return `${session.records} request${session.records === 1 ? '' : 's'}`;
  return `${session.steps} step${session.steps === 1 ? '' : 's'}`;
}

// Newest first; rejected bodies last, and never followed automatically.
function ordered(sessions) {
  return [...sessions.filter((s) => s.id !== REJECTED), ...sessions.filter((s) => s.id === REJECTED)];
}

function tags(session) {
  const hits = state.search?.sessions.find((h) => h.id === session.id)?.hits ?? 0;
  if (!session.blindfoldOff && hits === 0) return null;
  return el(
    'span',
    { class: 'session-tags' },
    session.blindfoldOff ? el('span', { class: 'tag off' }, 'Blindfold off') : null,
    hits > 0 ? el('span', { class: 'tag hit' }, `${hits} match${hits === 1 ? '' : 'es'}`) : null,
  );
}

function renderSessions() {
  const list = document.getElementById('session-list');
  list.closest('nav').hidden = state.sessions.length === 0;
  list.replaceChildren(
    ...state.sessions.map((s) =>
      el(
        'li',
        {},
        el(
          'button',
          {
            class: 'session',
            type: 'button',
            'aria-current': s.id === state.selected ? 'true' : 'false',
            onclick: () => selectSession(s.id, s.id !== state.sessions[0]?.id),
          },
          el('span', { class: 'session-id' }, s.id === REJECTED ? 'Rejected requests' : s.id),
          el('span', { class: 'session-meta' }, `${count(s)} · ${time(s.updatedAt)}`),
          tags(s),
        ),
      ),
    ),
  );
}

function renderSteps() {
  const container = document.getElementById('steps');
  if (state.sessions.length === 0) {
    fill(
      container,
      el('div', { class: 'empty' }, el('strong', {}, 'Nothing received yet'), 'Start a task on the phone. Each step shows up here live.'),
    );
    return;
  }
  const summary = state.sessions.find((s) => s.id === state.selected);
  const steps = groupSteps(state.records).reverse();
  const first = parse(state.records.find((r) => r.kind === 'request')?.received ?? '');
  fill(
    container,
    summary?.blindfoldOff
      ? el('div', { class: 'banner', role: 'alert' }, 'Blindfold was off: the cloud received raw screen text in this session.')
      : null,
    el(
      'div',
      { class: 'session-head' },
      el('h2', {}, state.selected === REJECTED ? 'Rejected requests' : `Session ${state.selected}`),
      first?.task ? el('p', { class: 'task' }, el('b', {}, 'Task: '), rich(first.task)) : null,
    ),
    steps.map(stepCard),
  );
}

function renderStatus() {
  const status = document.getElementById('status');
  if (state.down) {
    status.textContent = 'Gateway not reachable. Retrying…';
    status.className = 'status down';
    return;
  }
  const h = state.health;
  status.className = 'status';
  if (!h) status.textContent = 'Connecting…';
  else if (h.planner === 'script') status.textContent = `Live · ${SCRIPTED}`;
  else {
    const spent = `$${(h.spentMicroUsd / 1e6).toFixed(4)} of $${(h.capMicroUsd / 1e6).toFixed(2)} spent`;
    status.textContent = `Live · model ${h.model} · ${spent}`;
  }
}

function renderSearch() {
  const line = document.getElementById('search-result');
  const result = state.search;
  if (!state.query.trim() || result === null) {
    line.replaceChildren();
    line.className = 'search-result';
    return;
  }
  const scope = `in ${result.searchedRecords} records across ${result.searchedSessions} session${result.searchedSessions === 1 ? '' : 's'}`;
  if (result.total === 0) {
    line.className = 'search-result none';
    line.replaceChildren('✓ ', el('strong', {}, '0 matches'), ` for “${result.query}” ${scope}`);
  } else {
    const steps = result.sessions.reduce((n, s) => n + new Set(s.records.map((r) => r.step)).size, 0);
    line.className = 'search-result found';
    line.replaceChildren('✗ ', el('strong', {}, `${result.total} match${result.total === 1 ? '' : 'es'}`),
      ` for “${result.query}” in ${steps} step${steps === 1 ? '' : 's'} (${result.sessions.map((s) => s.id).join(', ')})`);
  }
}

async function selectSession(id, pinned) {
  state.selected = id;
  state.follow = !pinned;
  state.records = (await getJson(`/api/sessions/${encodeURIComponent(id)}`)).records;
  renderSessions();
  renderSteps();
}

async function runSearch() {
  const query = state.query.trim();
  state.search = query ? await getJson(`/api/search?q=${encodeURIComponent(query)}`) : null;
  renderSearch();
  renderSessions();
}

let lastSignature = '';
let lastListSignature = '';
async function poll() {
  try {
    const [health, list] = await Promise.all([getJson('/api/health'), getJson('/api/sessions')]);
    state.health = health;
    state.down = false;
    state.sessions = ordered(list.sessions);
    const newest = state.sessions[0]?.id ?? null;
    if (state.follow || !state.sessions.some((s) => s.id === state.selected)) state.selected = newest;
    const current = state.sessions.find((s) => s.id === state.selected);
    const signature = `${state.selected}:${current?.records ?? 0}:${state.sessions.length}`;
    if (signature !== lastSignature) {
      lastSignature = signature;
      state.records = state.selected ? (await getJson(`/api/sessions/${encodeURIComponent(state.selected)}`)).records : [];
      renderSteps();
      if (state.query.trim()) await runSearch();
    }
    const listSignature = JSON.stringify([state.selected, state.sessions]);
    if (listSignature !== lastListSignature) {
      lastListSignature = listSignature;
      renderSessions();
    }
  } catch {
    state.down = true;
  }
  renderStatus();
  setTimeout(poll, POLL_MS);
}

let searchTimer;
document.getElementById('q').addEventListener('input', (e) => {
  state.query = e.currentTarget.value;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    renderSteps();
    runSearch().catch(() => {
      state.down = true;
      renderStatus();
    });
  }, 200);
});
document.getElementById('search-form').addEventListener('submit', (e) => e.preventDefault());

void poll();

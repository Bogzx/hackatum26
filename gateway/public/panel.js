// "What the cloud saw": a live view of every request the gateway recorded. Each step's screen is drawn as a
// wireframe from the node bounds the phone sent; the exact bytes stay one click away as the evidence.
// Recorded text comes from app screens and is untrusted, so it is only ever inserted as text nodes, never as HTML.
import { alignSteps, appName, approvedOnPhone, approvedSteps, comparePair, handleSources, handleTypes, hasFlag, outcomeNote, refusedSteps, layoutScreen, matchedIn, nodeLabel, screenBounds, screenUnit, sessionName, sessionStart, splitNotes } from './steps.js';

const POLL_MS = 1000;
const SCRIPTED = 'Scripted planner, no model';
const HANDLE = /<[A-Z]+_\d+>/g;
const REJECTED = '_rejected';
// Device units; used only when no step of the session sent a node with bounds.
const DEFAULT_FRAME = { x: 0, y: 0, w: 360, h: 720, unit: 1, screen: { x1: 0, y1: 0, x2: 360, y2: 720 } };
// Wireframe sizes, in vp (a frame's `unit` converts them to its device units). Below MIN_FONT a label is cut instead of shrinking.
const MIN_FONT = 9;
const MAX_TEXT_FONT = 20;
const MAX_CONTROL_FONT = 15;
const LINE_HEIGHT = 18;
// Room between the outermost nodes and the phone's edge, in device units.
const FRAME_PAD = 6;
const OUTCOME = {
  refused: 'Refused by House Rules on the phone',
  not_found: 'Target not found on the phone',
  invalid: 'Rejected by the phone as invalid',
  failed: 'Failed on the phone',
};

const state = {
  sessions: [],
  selected: null,
  follow: true,
  records: [],
  query: '',
  search: null,
  health: null,
  down: false,
  tabs: new Map(),
  // Session id → its task and start time. A session's first request never changes, so each is read once.
  starts: new Map(),
  // Session id → steps the phone refused, and the record count it was counted at.
  refused: new Map(),
  // Handle → what on the phone masked it, in the selected session (empty for phones that don't say).
  sources: new Map(),
  // The newest Blindfold-on and Blindfold-off runs of one task, and the compare view while it is open.
  pair: { kind: 'none' },
  compare: null,
};

function el(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'vars') for (const [name, v] of Object.entries(value)) node.style.setProperty(name, String(v));
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function fill(container, ...children) {
  container.replaceChildren(...children.flat(Infinity).filter((c) => c !== undefined && c !== null && c !== false));
}

async function getJson(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function plural(n, word, suffix = 's') {
  return `${n} ${word}${n === 1 ? '' : suffix}`;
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

// What masked a value, as the key and a chip's tooltip say it. Rule and name-run chips look as they always did.
const SOURCE_NAMES = {
  owner: 'your saved details', model: 'on-device model', image: 'read from a photo', rule: 'rules', 'name-run': 'name pattern',
};
const MARKED_SOURCES = ['owner', 'model', 'image'];

function handleChip(handle, sources) {
  const source = sources.get(handle);
  const marked = MARKED_SOURCES.includes(source);
  return el(
    'span',
    { class: marked ? `handle src-${source}` : 'handle', title: source ? `Masked by: ${SOURCE_NAMES[source]}` : undefined },
    handle,
  );
}

function withHandles(text, sources) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(HANDLE)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(handleChip(match[0], sources));
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

// Text with search matches in <mark> and handles as chips, marked by what masked them in the selected session.
function rich(text, sources = state.sources) {
  const pattern = queryPattern();
  if (pattern === null) return withHandles(text, sources);
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match[0] === '') continue;
    if (match.index > last) parts.push(...withHandles(text.slice(last, match.index), sources));
    parts.push(el('mark', {}, match[0]));
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(...withHandles(text.slice(last), sources));
  return parts;
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function str(value) {
  return typeof value === 'string' ? value : '';
}

function time(iso) {
  return iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }) : '';
}

function size(text) {
  const bytes = new TextEncoder().encode(text).length;
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

function describeAction(action) {
  if (!action || typeof action !== 'object') return '';
  const { type, ...fields } = action;
  const args = Object.entries(fields).map(([key, value]) =>
    key === 'target' ? `#${value}` : `${key}=${JSON.stringify(value)}`,
  );
  return [type, ...args].join(' ');
}

// One step = a request record and the provider and response records that follow it. The outcome of a
// step's action comes back in the history of the phone's next request.
function buildSteps(records) {
  const steps = [];
  for (const record of records) {
    if (record.kind === 'request' || record.kind === 'rejected' || steps.length === 0) {
      steps.push({ request: record, providers: [], response: undefined, body: undefined, outcome: undefined });
    } else if (record.kind === 'provider') steps.at(-1).providers.push(record);
    else if (record.kind === 'response') steps.at(-1).response = record;
  }
  const outcomes = new Map();
  for (const step of steps) {
    if (step.request.kind !== 'request') continue;
    const body = parse(step.request.received ?? '');
    step.body = body !== null && typeof body === 'object' ? body : {};
    for (const entry of Array.isArray(step.body.history) ? step.body.history : []) {
      if (entry && typeof entry.step === 'number') outcomes.set(entry.step, entry);
    }
  }
  for (const step of steps) if (step.body) step.outcome = outcomes.get(step.request.step);
  return steps;
}

function nodesOf(body) {
  const nodes = body?.screen?.nodes;
  return Array.isArray(nodes) ? nodes.filter((n) => n !== null && typeof n === 'object') : [];
}

/** One frame for the whole session, so every step's phone has the same size. */
function frameOf(steps) {
  const box = screenBounds(steps.map((step) => nodesOf(step.body)));
  if (!box) return DEFAULT_FRAME;
  const unit = screenUnit(box);
  const pad = FRAME_PAD * unit;
  return { x: box.x1 - pad, y: box.y1 - pad, w: box.x2 - box.x1 + 2 * pad, h: box.y2 - box.y1 + 2 * pad, unit, screen: box };
}

function targetId(action) {
  return action && Number.isInteger(action.target) && action.target >= 0 ? action.target : undefined;
}

/** A first guess at the label's font size from its box; fitText shrinks it where it overflows. */
function startFont(text, height, control) {
  const lines = text.length <= 16 ? 1 : Math.max(1, Math.round(height / LINE_HEIGHT));
  const cap = control ? MAX_CONTROL_FONT : MAX_TEXT_FONT;
  return Math.max(MIN_FONT, Math.min(cap, (height / lines) * 0.75));
}

function wireNode({ node, box, words: shown, state: onOff, selected }, frame, isTarget) {
  const [x1, y1, x2, y2] = box;
  const x = x1 - frame.x;
  const y = y1 - frame.y;
  const editable = hasFlag(node, 'editable');
  const control = editable || hasFlag(node, 'clickable');
  // A label box too small for one letter (the home screen's hidden dock labels) gets one line under its centre.
  const tiny = shown.kind !== 'none' && ((x2 - x1) / frame.unit < MIN_FONT || (y2 - y1) / frame.unit < MIN_FONT);
  const kind = onOff ? `switch ${onOff}` : editable ? 'field' : control ? 'press' : 'plain';
  const classes = ['wf-node', kind, selected ? 'selected' : '', tiny ? 'tiny' : '', isTarget ? 'target' : ''];
  let content = null;
  if (shown.kind !== 'none') {
    const fs = startFont(shown.value, (y2 - y1) / frame.unit, control);
    content = el(
      'span',
      { class: 'wf-text', 'data-fs': fs.toFixed(2), vars: { '--fs': fs.toFixed(2) } },
      el('span', { class: shown.kind === 'hint' ? 'wf-line wf-hint' : 'wf-line' }, rich(shown.value)),
    );
  }
  return el(
    'div',
    {
      class: classes.filter(Boolean).join(' '),
      role: onOff ? 'img' : undefined,
      'aria-label': onOff ? `Switch ${onOff}` : undefined,
      vars: {
        '--x': ((x / frame.w) * 100).toFixed(3),
        '--y': ((y / frame.h) * 100).toFixed(3),
        '--w': (((x2 - x1) / frame.w) * 100).toFixed(3),
        '--h': (((y2 - y1) / frame.h) * 100).toFixed(3),
      },
    },
    content,
    onOff ? el('span', { class: 'wf-switch' }, onOff === 'on' ? 'On' : 'Off') : null,
    selected ? el('span', { class: 'wf-selected', role: 'img', 'aria-label': 'Selected' }, '✓') : null,
    isTarget ? el('span', { class: 'wf-badge' }, `#${node.id}`) : null,
  );
}

function wireframe(step, frame, off) {
  const nodes = nodesOf(step.body);
  const target = targetId(step.response?.response?.action);
  const { drawn, listed } = layoutScreen(nodes, frame.screen, target);
  // Bigger boxes first, so rows and lists sit under the labels inside them.
  const area = ({ box: b }) => (b[2] - b[0]) * (b[3] - b[1]);
  drawn.sort((a, b) => area(b) - area(a));
  return el(
    'figure',
    { class: `phone${off ? ' off' : ''}` },
    el(
      'div',
      {
        class: 'screen',
        role: 'group',
        'aria-label': `Screen of step ${step.request.step} as the cloud received it`,
        vars: { '--W': frame.w, '--H': frame.h, '--U': frame.w / frame.unit },
      },
      drawn.map((item) => wireNode(item, frame, item.node.id === target)),
      nodes.length === 0 ? el('p', { class: 'screen-empty' }, 'No screen content sent') : null,
    ),
    listed.length > 0
      ? el(
          'figcaption',
          { class: 'unplaced' },
          el('span', { class: 'label' }, 'Also received: covered, off screen or an icon label'),
          el('ul', {}, listed.map((text) => el('li', {}, rich(text)))),
        )
      : null,
  );
}

/**
 * Shrinks each wireframe label until it fits its box, all boxes at once per round. A label that does not fit even
 * at MIN_FONT keeps the lines its box holds and ends in an ellipsis, as the app itself cuts a long preview; spilling
 * it would draw it over its neighbours. The full text stays in the request and in the label's title.
 */
function fitText(root) {
  let pending = [...root.querySelectorAll('.wf-text')];
  for (const t of pending) {
    t.classList.remove('clamp');
    t.removeAttribute('title');
    t.style.setProperty('--fs', t.dataset.fs);
  }
  for (let round = 0; round < 16 && pending.length > 0; round++) {
    const over = pending.filter((t) => t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1);
    pending = [];
    for (const t of over) {
      const fs = Number(t.style.getPropertyValue('--fs')) * 0.88;
      if (fs < MIN_FONT) {
        t.style.setProperty('--fs', MIN_FONT.toFixed(2));
        const line = parseFloat(getComputedStyle(t).lineHeight) || 1;
        t.style.setProperty('--lines', String(Math.max(1, Math.floor((t.clientHeight + 1) / line))));
        t.classList.add('clamp');
        t.title = t.textContent ?? '';
        continue;
      }
      t.style.setProperty('--fs', fs.toFixed(2));
      pending.push(t);
    }
  }
}

function targetRef(nodes, id) {
  if (id === undefined) return [];
  const node = nodes.find((n) => n.id === id);
  const badge = el('span', { class: 'ref' }, `#${id}`);
  if (!node) return [badge, el('span', { class: 'ref-label' }, ' not on this screen')];
  return [badge, ' ', el('span', { class: 'ref-label' }, rich(nodeLabel(nodes, node)))];
}

function actionLine(action, body) {
  const nodes = nodesOf(body);
  const ref = targetRef(nodes, targetId(action));
  switch (action?.type) {
    case 'tap':
      return ['Tap ', ...ref];
    case 'long_press':
      return ['Long-press ', ...ref];
    case 'type':
      return ['Type ', el('q', { class: 'typed' }, rich(str(action.text))), ' into ', ...ref];
    case 'scroll':
      return [`Scroll ${str(action.direction)}`, ...(ref.length > 0 ? [' in ', ...ref] : [])];
    case 'back':
      return ['Back'];
    case 'home':
      return ['Home'];
    case 'open_app':
      return ['Open ', el('span', { class: 'ref-label' }, appName(body, action.app))];
    case 'wait':
      return [`Wait ${Number(action.ms) || 0} ms`];
    case 'ask_user':
      return ['Ask the user: ', rich(str(action.question))];
    case 'done':
      return ['Done: ', rich(str(action.summary))];
    case 'fail':
      return ['Give up: ', rich(str(action.reason))];
    default:
      return [describeAction(action)];
  }
}

function decision(step) {
  const response = step.response?.response;
  if (response?.kind === 'action') {
    return [
      el('p', { class: 'caption' }, actionLine(response.action, step.body)),
      outcomeLine(step.outcome, str(response.thought)),
      response.thought ? thoughtBlock(str(response.thought)) : null,
    ];
  }
  if (response?.kind === 'error') {
    return [
      el('p', { class: 'caption' }, el('span', { class: 'tag err' }, str(response.code))),
      el('p', { class: 'error-message' }, str(response.message)),
    ];
  }
  return el('p', { class: 'caption waiting' }, 'Waiting for the model…');
}

/** The model's thought, with the labelled notes it keeps for later steps (prompt plan-v2) set out as a list. */
function thoughtBlock(thought) {
  const split = splitNotes(thought);
  if (split.kind === 'plain') return el('p', { class: 'thought' }, rich(split.text));
  return [
    el(
      'div',
      { class: 'notes' },
      el('span', { class: 'label' }, "Model's notes"),
      el('dl', {}, split.notes.map((n) => el('div', { class: 'note' }, el('dt', {}, n.label), el('dd', {}, rich(n.value))))),
    ),
    split.rest ? el('p', { class: 'thought' }, rich(split.rest)) : null,
  ];
}

function outcomeLine(outcome, thought) {
  if (approvedOnPhone(outcome)) {
    const note = outcomeNote(str(outcome.note), thought).replace(/^approved: the user approved /, '');
    return el('p', { class: 'outcome approved' }, el('strong', {}, 'Approved on the phone'), ' · ', rich(note));
  }
  if (!outcome || outcome.outcome === 'ok') return null;
  const refused = outcome.outcome === 'refused';
  const note = outcomeNote(str(outcome.note), thought);
  return el(
    'p',
    { class: `outcome ${refused ? 'refused' : 'problem'}` },
    el('strong', {}, OUTCOME[outcome.outcome] ?? str(outcome.outcome)),
    note ? [' · ', rich(note)] : null,
  );
}

/** The exact texts behind a step: what the phone sent, and what went to and came back from the model. */
function evidenceItems(step) {
  const items = [];
  const received = step.request.received ?? step.request.receivedPrefix ?? step.request.receivedBase64 ?? '';
  items.push({ id: 'request', label: 'What the phone sent', note: size(received), text: received });
  step.providers.forEach((p, i) => {
    const repair = p.attempt === 2 || i > 0 ? ' (repair)' : '';
    if (p.scripted) {
      items.push({ id: `p${i}`, label: `Scripted reply${repair}`, note: 'no model', text: str(p.content) || str(p.message) });
    } else if (p.cached) {
      items.push({ id: `p${i}`, label: `Model reply${repair}`, note: 'from cache, nothing sent', text: str(p.content) });
    } else {
      const exchange = Array.isArray(p.exchanges) ? p.exchanges.at(-1) : undefined;
      if (exchange) {
        const sent = str(exchange.requestText);
        items.push({ id: `p${i}s`, label: `Sent to the model${repair}`, note: size(sent), text: sent });
        items.push({ id: `p${i}r`, label: `Model reply${repair}`, note: '', text: str(exchange.responseText) });
      } else {
        items.push({ id: `p${i}r`, label: `Model call${repair}`, note: str(p.result), text: str(p.message) || str(p.result) });
      }
    }
  });
  return items;
}

function evidence(step, key) {
  const items = evidenceItems(step);
  const panel = el('div', { class: 'evidence-text' });
  const buttons = [];
  const show = (id) => {
    if (id === undefined) state.tabs.delete(key);
    else state.tabs.set(key, id);
    for (const b of buttons) b.setAttribute('aria-expanded', String(b.dataset.id === id));
    const item = items.find((i) => i.id === id);
    fill(panel, item ? el('pre', {}, rich(item.text)) : null);
    panel.hidden = !item;
  };
  for (const item of items) {
    const hits = countHits([item.text]);
    buttons.push(
      el(
        'button',
        {
          type: 'button',
          class: 'evidence-tab',
          'data-id': item.id,
          'aria-expanded': 'false',
          onclick: (e) => show(e.currentTarget.dataset.id === state.tabs.get(key) ? undefined : e.currentTarget.dataset.id),
        },
        item.label,
        item.note ? el('span', { class: 'evidence-note' }, item.note) : null,
        hits > 0 ? el('span', { class: 'tag hit' }, plural(hits, 'match', 'es')) : null,
      ),
    );
  }
  const block = el('div', { class: 'evidence' }, el('div', { class: 'evidence-tabs' }, buttons), panel);
  show(state.tabs.get(key));
  return block;
}

function stepTexts(step) {
  return [step.request.received ?? '', ...evidenceItems(step).slice(1).map((i) => i.text)];
}

function rejectedCard(step, key) {
  const request = step.request;
  return el(
    'article',
    { class: 'step rejected' },
    el(
      'div',
      { class: 'step-body' },
      el('div', { class: 'step-head' }, el('span', { class: 'tag err' }, 'Rejected'), el('span', {}, str(request.reason)),
        el('time', { class: 'step-time' }, time(request.at))),
      evidence(step, key),
    ),
  );
}

function stepCard(step, frame) {
  const request = step.request;
  const key = `${state.selected}:${request.seq}`;
  if (request.kind !== 'request') return rejectedCard(step, key);
  const off = request.blindfold === 'off';
  const hits = countHits(stepTexts(step));
  const cached = step.providers.length > 0 && step.providers.every((p) => p.cached);
  return el(
    'article',
    { class: `step${off ? ' off' : ''}` },
    wireframe(step, croppedFrame(frame, [step]), off),
    el(
      'div',
      { class: 'step-body' },
      el(
        'div',
        { class: 'step-head' },
        el('span', { class: 'step-no' }, `Step ${request.step}`),
        el('span', { class: 'step-app' }, appName(step.body, step.body?.screen?.app)),
        off ? el('span', { class: 'tag off' }, 'Raw text sent') : null,
        hits > 0 ? el('span', { class: 'tag hit' }, plural(hits, 'match', 'es')) : null,
        cached ? el('span', { class: 'tag quiet' }, 'cached') : null,
        el('time', { class: 'step-time', datetime: request.at }, time(request.at)),
      ),
      decision(step),
      evidence(step, key),
    ),
  );
}

function count(session) {
  if (session.id === REJECTED) return plural(session.records, 'request');
  return plural(session.steps, 'step');
}

// Newest first; rejected bodies last, and never followed automatically.
function ordered(sessions) {
  return [...sessions.filter((s) => s.id !== REJECTED), ...sessions.filter((s) => s.id === REJECTED)];
}

function refusedTag(n) {
  return n > 0 ? el('span', { class: 'tag refused' }, `${n} refused by House Rules`) : null;
}

function approvedTag(n) {
  return n > 0 ? el('span', { class: 'tag approved' }, `${n} approved on the phone`) : null;
}

function tags(session) {
  const hits = state.search?.sessions.find((h) => h.id === session.id)?.hits ?? 0;
  const rejected = session.id === REJECTED;
  if (rejected && hits === 0) return null;
  return el(
    'span',
    { class: 'session-tags' },
    rejected ? null : el('span', { class: `tag ${session.blindfoldOff ? 'off' : 'on'}` }, `Blindfold ${session.blindfoldOff ? 'off' : 'on'}`),
    refusedTag(state.refused.get(session.id)?.count ?? 0),
    approvedTag(state.refused.get(session.id)?.approved ?? 0),
    hits > 0 ? el('span', { class: 'tag hit' }, plural(hits, 'match', 'es')) : null,
  );
}

/** A session named by its task, start time and Blindfold setting; the device's id underneath. */
function sessionButton(session) {
  const start = state.starts.get(session.id);
  const rejected = session.id === REJECTED;
  const title = rejected ? 'Rejected requests' : start?.task;
  return el(
    'button',
    {
      class: 'session',
      type: 'button',
      title: rejected ? undefined : `${start?.task ?? ''} (${session.id})`,
      'aria-current': session.id === state.selected ? 'true' : 'false',
      onclick: () => selectSession(session.id, session.id !== state.sessions[0]?.id),
    },
    el('span', { class: 'session-task' }, title ? rich(title, new Map()) : 'Task not received'),
    el(
      'span',
      { class: 'session-row' },
      el('span', { class: 'session-meta' }, `${time(start?.at ?? session.updatedAt)} · ${count(session)}`),
      tags(session),
    ),
  );
}

/** Reads the task and the refused steps of every session that is new or has grown since it was last read. */
async function readStarts(sessions) {
  const unread = sessions.filter((s) => s.id !== REJECTED && state.refused.get(s.id)?.records !== s.records);
  await Promise.all(
    unread.map(async (s) => {
      const records = (await getJson(`/api/sessions/${encodeURIComponent(s.id)}`)).records;
      const start = sessionStart(records);
      if (start.kind === 'ok') state.starts.set(s.id, start);
      state.refused.set(s.id, { records: s.records, count: refusedSteps(records), approved: approvedSteps(records).length });
    }),
  );
}

function renderSessions() {
  const list = document.getElementById('session-list');
  list.closest('nav').hidden = state.sessions.length === 0;
  list.replaceChildren(...state.sessions.map((s) => el('li', {}, sessionButton(s))));
}

// What each kind of placeholder stands for, in the key under the header.
const TYPE_NAMES = {
  NAME: 'name', ADDRESS: 'address', TEXT: 'other text', IBAN: 'IBAN', CARD: 'card', EMAIL: 'email', PHONE: 'phone',
  URL: 'link', DATE: 'date or time', AMOUNT: 'amount', NUM: 'number',
};

/** The selected session's kinds of placeholder, e.g. "<NAME_n> name ×1", or nothing while comparing or empty. */
function renderTypes() {
  const line = document.getElementById('handle-types');
  const types = state.compare || state.selected === REJECTED ? [] : handleTypes(state.records);
  line.hidden = types.length === 0;
  line.replaceChildren(
    ...types.map(({ type, count }) =>
      el('span', {}, el('span', { class: 'handle' }, `<${type}_n>`), ` ${TYPE_NAMES[type] ?? type.toLowerCase()} ×${count}`),
    ),
  );
  renderSources();
}

/** What on the phone masked the selected session's handles, e.g. "on-device model ×3", with each chip's marking. */
function renderSources() {
  const line = document.getElementById('handle-sources');
  const { byHandle, counts } = state.compare || state.selected === REJECTED ? { byHandle: new Map(), counts: [] } : handleSources(state.records);
  state.sources = byHandle;
  line.hidden = counts.length === 0;
  line.replaceChildren(
    el('span', { class: 'label' }, 'Masked on the phone by'),
    ...counts.map(({ source, count }) =>
      el('span', {}, el('span', { class: MARKED_SOURCES.includes(source) ? `handle src-${source}` : 'handle' }, SOURCE_NAMES[source]), ` ×${count}`),
    ),
  );
}

function renderSteps() {
  const container = document.getElementById('steps');
  document.body.classList.toggle('comparing', state.compare !== null);
  renderTypes();
  if (state.compare) {
    renderCompare(container);
    return;
  }
  if (state.sessions.length === 0) {
    fill(
      container,
      el('div', { class: 'empty' }, el('strong', {}, 'Nothing has reached the cloud yet'), 'When an agent on the phone asks the cloud for its next step, the screen House Rules let through shows up here, with placeholders for private values.'),
    );
    return;
  }
  const summary = state.sessions.find((s) => s.id === state.selected);
  const steps = buildSteps(state.records);
  const frame = frameOf(steps);
  const first = steps.find((s) => s.body)?.body;
  const scripted = steps.some((s) => s.providers.some((p) => p.scripted));
  fill(
    container,
    summary?.blindfoldOff
      ? el('div', { class: 'banner', role: 'alert' }, el('strong', {}, 'Blindfold was off.'), ' House Rules masked nothing: the cloud received the raw screen text in this session.')
      : null,
    el(
      'div',
      { class: 'session-head' },
      el(
        'h2',
        { title: state.selected === REJECTED ? undefined : state.selected },
        state.selected === REJECTED ? 'Rejected requests' : first?.task ? rich(str(first.task)) : 'Task not received',
      ),
      refusedTag(refusedSteps(state.records)),
      approvedTag(approvedSteps(state.records).length),
      scripted ? el('span', { class: 'tag scripted' }, SCRIPTED) : null,
    ),
    [...steps].reverse().map((step) => stepCard(step, frame)),
  );
  fitText(container);
}

function stepOf(run, number) {
  return run.steps.find((s) => s.request.step === number && s.body);
}

/** The session's frame cut just below the lowest thing drawn on either screen, so a half-empty screen is drawn
 * bigger. Both sides get the same cut, so the two phones stay the same size. */
function croppedFrame(frame, steps) {
  let bottom = -Infinity;
  for (const step of steps) {
    const target = targetId(step.response?.response?.action);
    for (const { box } of layoutScreen(nodesOf(step.body), frame.screen, target).drawn) bottom = Math.max(bottom, box[3]);
  }
  if (!Number.isFinite(bottom)) return frame;
  return { ...frame, h: Math.min(frame.h, bottom - frame.y + FRAME_PAD * 4 * frame.unit) };
}

function compareSide(run, number, off, frame) {
  const step = stepOf(run, number);
  if (!step) return el('section', { class: 'side' }, el('p', { class: 'caption waiting' }, 'Step not recorded'));
  const action = step.response?.response?.action;
  return el(
    'section',
    { class: `side${off ? ' off' : ''}`, 'aria-label': off ? 'Blindfold off' : 'Blindfold on' },
    el(
      'div',
      { class: 'side-head' },
      el('span', { class: `tag big ${off ? 'off' : 'on'}` }, off ? 'Blindfold off' : 'Blindfold on'),
      el('span', { class: 'side-what' }, off ? 'the cloud got the real text' : 'the cloud got placeholders'),
      el('span', { class: 'side-step' }, `Step ${number} · ${appName(step.body, step.body?.screen?.app)}`),
    ),
    el('p', { class: 'caption', title: action ? describeAction(action) : undefined }, action ? actionLine(action, step.body) : 'No action'),
    wireframe(step, frame, off),
  );
}

function moveCompare(delta) {
  const c = state.compare;
  if (!c) return;
  const index = Math.min(c.pairs.length - 1, Math.max(0, c.index + delta));
  if (index === c.index) return;
  c.index = index;
  renderSteps();
}

function renderCompare(container) {
  const c = state.compare;
  const bar = el(
    'div',
    { class: 'compare-bar' },
    el('button', { type: 'button', class: 'btn', onclick: closeCompare }, '‹ All sessions'),
    el('h2', { class: 'compare-title' }, el('span', { class: 'label' }, 'Same task, Blindfold on and off'), rich(c.task)),
  );
  if (c.pairs.length === 0) {
    fill(container, bar, el('div', { class: 'empty' }, el('strong', {}, 'No screen in common'), 'The two runs never showed the same app.'));
    return;
  }
  const pair = c.pairs[c.index];
  bar.append(
    el(
      'div',
      { class: 'stepper' },
      el('button', { type: 'button', class: 'btn', 'aria-label': 'Previous step', disabled: c.index === 0, onclick: () => moveCompare(-1) }, '‹'),
      el('span', { class: 'stepper-pos' }, `${c.index + 1} of ${c.pairs.length}`),
      el('button', { type: 'button', class: 'btn', 'aria-label': 'Next step', disabled: c.index === c.pairs.length - 1, onclick: () => moveCompare(1) }, '›'),
    ),
  );
  const shown = [stepOf(c.on, pair.on), stepOf(c.off, pair.off)].filter(Boolean);
  const frame = croppedFrame(c.on.frame, shown);
  fill(container, bar, el('div', { class: 'compare' }, compareSide(c.on, pair.on, false, frame), compareSide(c.off, pair.off, true, frame)));
  fitText(container);
}

async function loadRun(id) {
  const records = (await getJson(`/api/sessions/${encodeURIComponent(id)}`)).records;
  const steps = buildSteps(records);
  return { records, steps, frame: frameOf(steps) };
}

async function openCompare() {
  const pair = state.pair;
  if (pair.kind !== 'ok') return;
  const [on, off] = await Promise.all([loadRun(pair.on), loadRun(pair.off)]);
  const pairs = alignSteps(on.records, off.records);
  // Opens on the last screen both runs reached: the filled-in form, where the difference is plainest.
  state.compare = { task: pair.task, on, off, pairs, index: Math.max(0, pairs.length - 1) };
  renderSteps();
  window.scrollTo(0, 0);
}

function closeCompare() {
  state.compare = null;
  renderSteps();
  document.getElementById('compare-open').focus();
}

function renderCompareButton() {
  const button = document.getElementById('compare-open');
  button.hidden = state.pair.kind !== 'ok';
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

/** The sticky session list starts under the header, which grows when a search result wraps. */
function measureHeader() {
  document.documentElement.style.setProperty('--header-h', `${document.querySelector('.top').offsetHeight}px`);
}

function renderSearch() {
  const line = document.getElementById('search-result');
  requestAnimationFrame(measureHeader);
  const result = state.search;
  if (!state.query.trim() || result === null) {
    line.replaceChildren();
    line.className = 'search-result';
    return;
  }
  line.className = 'search-result';
  if (result.total === 0) {
    const scope = `in ${plural(result.searchedRequests, 'request')} across ${plural(result.searchedSessions, 'session')}`;
    line.replaceChildren(el('span', { class: 'none' }, el('strong', {}, '0 matches'), ` for “${result.query}” ${scope}`));
    return;
  }
  const where = result.sessions.map((s) => {
    const start = state.starts.get(s.id);
    return {
      name: s.id === REJECTED ? 'rejected requests' : sessionName(s.id, start, time(start?.at)),
      off: state.sessions.find((x) => x.id === s.id)?.blindfoldOff === true,
    };
  });
  const steps = result.sessions.reduce((n, s) => n + new Set(s.records.map((r) => r.step)).size, 0);
  const clean = result.searchedRequests - result.sessions.reduce((n, s) => n + s.requests, 0);
  fill(line,
    el('span', { class: 'found' }, el('strong', {}, plural(result.total, 'match', 'es')),
      ` for “${result.query}” in ${plural(steps, 'step')} (${matchedIn(where)})`),
    clean > 0 ? el('span', { class: 'none' }, el('strong', {}, '0'), ` in the other ${plural(clean, 'request')}`) : null,
  );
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
    await readStarts(state.sessions);
    state.pair = comparePair(state.sessions, state.starts);
    renderCompareButton();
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
    const listSignature = JSON.stringify([state.selected, state.sessions, state.starts.size, [...state.refused]]);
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
document.getElementById('compare-open').addEventListener('click', () => {
  openCompare().catch(() => {
    state.down = true;
    renderStatus();
  });
});
document.addEventListener('keydown', (e) => {
  if (!state.compare || e.target instanceof HTMLInputElement) return;
  if (e.key === 'ArrowLeft') moveCompare(-1);
  else if (e.key === 'ArrowRight') moveCompare(1);
  else if (e.key === 'Escape') closeCompare();
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    measureHeader();
    fitText(document.getElementById('steps'));
  }, 150);
});

void poll();

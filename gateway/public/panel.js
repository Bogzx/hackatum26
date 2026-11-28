// House Rules panel: a live stream of what the cloud received in the newest session, one block per request.
// Recorded text comes from app screens and is untrusted, so it is only ever inserted as text nodes, never as HTML.
import { requestBlocks, sessionTask, vaultRows } from './steps.js';

const POLL_MS = 1000;
const REJECTED = '_rejected';
const TAG = /<[A-Z][A-Z_]*_\d+>/g;
// How far above the page bottom the viewer may be and still count as following the stream, in px.
const FOLLOW_SLACK = 120;

const stream = document.getElementById('stream');
const empty = document.getElementById('empty');
const taskBox = document.getElementById('task');
const vaultBtn = document.getElementById('vault-btn');
const vault = document.getElementById('vault');
const vaultClose = document.getElementById('vault-close');
const vaultEmpty = document.getElementById('vault-empty');
const vaultTable = document.getElementById('vault-table');
const vaultBody = document.getElementById('vault-rows');

const state = {
  session: null,
  recordCount: -1,
  // Block id → { section, card signature, card host, steps host, log elements and their signatures }.
  blocks: new Map(),
  vaultSignature: '',
  rendered: false,
  following: true,
};

function el(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function tagChip(tag) {
  return el('span', { class: 'tag' }, tag);
}

// Plain text with every tag it holds shown as a chip.
function withTags(text) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(TAG)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(tagChip(match[0]));
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

// With House Rules off every word reached the cloud as it was on the screen, so plain words are marked raw.
function segments(value, off = false) {
  if (value.length === 0) return [el('span', { class: 'blank' }, 'empty')];
  return value.map((s) => ('tag' in s ? tagChip(s.tag) : off ? el('span', { class: 'raw' }, s.text) : s.text));
}

function pct(n) {
  return `${Math.max(0, Math.min(100, n))}%`;
}

function imageCard(card) {
  const frame = el('div', { class: 'frame', role: 'img', 'aria-label': `Photo read on the phone: ${card.summary}` });
  frame.style.aspectRatio = String(card.aspect > 0 ? card.aspect : 1.5);
  for (const box of card.boxes) {
    const node = el('div', { class: box.tag ? 'tagbox' : 'tagbox line' }, box.tag ? el('span', {}, box.tag) : null);
    node.style.left = pct(box.x);
    node.style.top = pct(box.y);
    node.style.width = pct(box.w);
    node.style.height = pct(box.h);
    frame.append(node);
  }
  return frame;
}

function textCard(card) {
  const form = el('div', { class: 'form' }, card.title ? el('h3', {}, card.title) : null);
  for (const item of card.items) {
    if (item.kind === 'field') form.append(el('div', { class: 'field' }, item.label, el('span', { class: 'v' }, segments(item.value, card.off))));
    else form.append(el('p', { class: 'para' }, segments(item.value, card.off)));
  }
  return form;
}

function cardNode(block, index) {
  const { card } = block;
  return el(
    'div',
    { class: card.off ? 'card off' : 'card' },
    el('div', { class: 'cap' }, el('span', {}, `Request ${index + 1}`), el('span', { class: card.off ? 'bad' : 'good' }, card.summary)),
    card.kind === 'image' ? imageCard(card) : textCard(card),
  );
}

function fullRequest(block) {
  const pre = el('pre', {}, block.full);
  return { node: el('details', { class: 'full' }, el('summary', {}, 'Full request the cloud received'), pre), pre };
}

function renderTask(task, requests, kept) {
  taskBox.hidden = task.kind !== 'ok';
  if (task.kind !== 'ok') return;
  taskBox.classList.toggle('off', task.off);
  const banner = el('p', { class: 'offline', role: 'alert' }, el('strong', {}, 'House Rules OFF: raw values sent.'), ' The cloud received the real text of every screen in this session.');
  const summary = task.off
    ? `${count(requests, 'request')} · nothing kept on the phone`
    : `${count(requests, 'request')} · ${count(kept, 'value')} kept on the phone, sent as tags`;
  taskBox.replaceChildren(
    ...(task.off ? [banner] : []),
    el('div', { class: 'cap' }, el('span', {}, 'Task the cloud received')),
    el('p', { class: 'task-text' }, segments(task.task, task.off)),
    el('p', { class: 'task-sum' }, summary),
  );
}

function count(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function logSummary(log, index) {
  return [
    el('span', { class: 'n' }, index + 1),
    el('span', { class: 'what' }, el('b', {}, log.title), el('small', {}, withTags(log.detail))),
    el('span', { class: `res ${log.badge.tone}` }, log.badge.text),
    el('span', { class: 'chev', 'aria-hidden': 'true' }, '›'),
  ];
}

function logDetail(log) {
  const rows = log.rows.length
    ? el(
        'dl',
        { class: 'kv' },
        log.rows.map((row) => [el('dt', {}, row.k), el('dd', {}, withTags(row.v), row.rule ? el('span', { class: 'det' }, 'rule') : null)]),
      )
    : null;
  return [rows, log.code ? el('pre', {}, log.code) : null];
}

// Builds a log once; later changes refill its parts in place, so a step the viewer opened stays open.
function upsertLog(entry, log, index, fresh) {
  const signature = JSON.stringify(log);
  const existing = entry.logs[index];
  if (existing && existing.signature === signature) return;
  if (existing) {
    existing.summary.replaceChildren(...logSummary(log, index));
    existing.detail.replaceChildren(...logDetail(log).filter(Boolean));
    existing.signature = signature;
    return;
  }
  const summary = el('summary', {}, logSummary(log, index));
  const detail = el('div', { class: 'detail' }, logDetail(log));
  const node = el('details', { class: fresh ? 'step fresh' : 'step' }, summary, detail);
  entry.steps.append(node);
  entry.logs[index] = { node, summary, detail, signature };
}

// The phone screen as grey bars and boxes at the positions the phone reported, placeholders as chips where they
// sat, and a ring on what the agent acted on. Words stay out of it: they are in Details and the full request.
function sketchNode(sketch, off) {
  const phone = el('div', { class: off ? 'sketch off' : 'sketch', 'aria-hidden': 'true' });
  phone.style.aspectRatio = String(sketch.aspect > 0 ? sketch.aspect : 0.5);
  for (const item of sketch.items) {
    const kind = item.kind === 'chip' ? 'sk-chip' : item.kind === 'field' ? 'sk-field' : item.kind === 'text' ? 'sk-bar' : 'sk-box';
    const node = el('div', { class: `${kind}${item.target ? ' sk-ring' : ''}` }, item.tag ? el('span', {}, item.tag) : null);
    node.style.left = pct(item.x);
    node.style.top = pct(item.y);
    node.style.height = pct(item.h);
    node.style.width = pct(item.kind === 'text' ? Math.min(item.w, (item.chars ?? 10) * 2.2) : item.w);
    phone.append(node);
  }
  return phone;
}

function quoted(text) {
  return text ? ['“', text, '”'] : [];
}

function didLine(did) {
  switch (did.kind) {
    case 'pending': return ['Waiting for the cloud’s next step'];
    case 'tap': return ['Tapped ', ...quoted(did.target)];
    case 'type': return ['Typed ', ...withTags(did.text), ' into ', ...quoted(did.target)];
    case 'open_app': return ['Opened ', did.app];
    case 'scroll': return [`Scrolled ${did.direction}`];
    case 'done': return ['Finished: ', ...withTags(did.text)];
    case 'fail': return ['Stopped: ', ...withTags(did.text)];
    default: return [did.type];
  }
}

// The outcome of a typed placeholder (typed back on the phone, or refused), shown beside the action.
function outcomeBadge(block) {
  const last = block.logs.at(-1);
  return last && (last.badge.text === 'typed' || last.badge.text === 'refused') ? el('span', { class: `res ${last.badge.tone}` }, last.title) : null;
}

function headNode(block, index) {
  const tags = block.off ? 'raw values sent' : block.card.summary.split(' · ')[0];
  return [
    el('div', { class: 'req-cap' }, el('span', {}, `Request ${index + 1}`), block.card.title ? el('span', {}, block.card.title) : null, el('span', { class: block.off ? 'bad' : 'good' }, tags)),
    el('p', { class: 'did' }, didLine(block.did)),
    outcomeBadge(block),
  ];
}

function upsertBlock(block, index, fresh) {
  let entry = state.blocks.get(block.id);
  if (!entry) {
    const steps = el('div', { class: 'steps' });
    const cardHost = el('div', {});
    const full = fullRequest(block);
    const sketchHost = el('div', { class: 'sketch-host' });
    const head = el('div', { class: 'req-head' });
    const more = el('details', { class: 'more' }, el('summary', {}, 'Details'), cardHost, steps, full.node);
    const section = el('section', { class: fresh ? 'req fresh' : 'req', 'aria-label': `Request ${index + 1}` }, sketchHost, el('div', { class: 'req-main' }, head, more));
    stream.append(section);
    entry = { section, cardHost, steps, full: full.pre, sketchHost, head, headSignature: '', cardSignature: '', logs: [] };
    state.blocks.set(block.id, entry);
  }
  entry.section.classList.toggle('off', block.off);
  if (entry.full.textContent !== block.full) entry.full.textContent = block.full;
  const headSignature = JSON.stringify([index, block.did, block.sketch, block.off, block.logs.at(-1)?.badge, block.card.summary, block.card.title]);
  if (headSignature !== entry.headSignature) {
    entry.sketchHost.replaceChildren(sketchNode(block.sketch, block.off));
    entry.head.replaceChildren(...headNode(block, index).filter(Boolean));
    entry.headSignature = headSignature;
  }
  const cardSignature = JSON.stringify([index, block.card]);
  if (cardSignature !== entry.cardSignature) {
    entry.cardHost.replaceChildren(cardNode(block, index));
    entry.cardSignature = cardSignature;
  }
  block.logs.forEach((log, i) => upsertLog(entry, log, i, state.rendered && (fresh || i >= entry.logs.length)));
  for (const stale of entry.logs.splice(block.logs.length)) stale.node.remove();
  return entry;
}

function renderBlocks(blocks) {
  const fresh = state.rendered;
  const before = state.blocks.size;
  const seen = new Set();
  let newest = null;
  blocks.forEach((block, index) => {
    seen.add(block.id);
    const isNew = !state.blocks.has(block.id);
    const entry = upsertBlock(block, index, fresh && isNew);
    if (isNew) newest = entry.section;
  });
  for (const [id, entry] of state.blocks) {
    if (seen.has(id)) continue;
    entry.section.remove();
    state.blocks.delete(id);
  }
  empty.hidden = blocks.length > 0;
  state.rendered = true;
  // A session opens at its latest request; later requests scroll in while the viewer follows the stream.
  if (newest && state.following) newest.scrollIntoView({ behavior: before > 0 ? smooth() : 'auto', block: 'start' });
}

function renderVault(rows) {
  const signature = JSON.stringify(rows);
  if (signature === state.vaultSignature) return;
  state.vaultSignature = signature;
  vaultBody.replaceChildren(...rows.map((row) => el('tr', {}, el('td', {}, tagChip(row.tag)), el('td', {}, row.type), el('td', {}, row.source))));
  vaultTable.hidden = rows.length === 0;
  vaultEmpty.hidden = rows.length > 0;
}

function resetStream() {
  for (const entry of state.blocks.values()) entry.section.remove();
  state.blocks.clear();
  state.rendered = false;
}

function setDown(down) {
  empty.classList.toggle('down', down);
  empty.textContent = down ? "Can't reach the gateway. Retrying…" : "Waiting for the agent's first request";
  if (down) empty.hidden = false;
  else empty.hidden = state.blocks.size > 0;
}

function smooth() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

async function getJson(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function poll() {
  try {
    const { sessions } = await getJson('/api/sessions');
    const newest = sessions.find((s) => s.id !== REJECTED) ?? null;
    if ((newest?.id ?? null) !== state.session) {
      resetStream();
      state.session = newest?.id ?? null;
      state.recordCount = -1;
    }
    const count = newest?.records ?? 0;
    if (count !== state.recordCount) {
      const records = newest ? (await getJson(`/api/sessions/${encodeURIComponent(newest.id)}`)).records : [];
      const blocks = requestBlocks(records);
      const vaultList = vaultRows(records);
      renderTask(sessionTask(records), blocks.length, vaultList.length);
      renderBlocks(blocks);
      renderVault(vaultList);
      state.recordCount = count;
    }
    setDown(false);
  } catch {
    setDown(true);
  }
  setTimeout(poll, POLL_MS);
}

// The stream follows the newest block until the viewer scrolls away from the bottom.
// Scrolling up stops following; coming back to the bottom resumes it. Auto-scroll only moves down, so it never
// stops following by itself.
let lastY = window.scrollY;
window.addEventListener(
  'scroll',
  () => {
    const bottom = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    if (bottom < FOLLOW_SLACK) state.following = true;
    else if (window.scrollY < lastY) state.following = false;
    lastY = window.scrollY;
  },
  { passive: true },
);

function setVault(open) {
  vault.hidden = !open;
  document.body.classList.toggle('vault-open', open);
  vaultBtn.setAttribute('aria-expanded', String(open));
  (open ? vaultClose : vaultBtn).focus();
}
vaultBtn.addEventListener('click', () => setVault(vault.hidden));
vaultClose.addEventListener('click', () => setVault(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !vault.hidden) setVault(false);
});

void poll();

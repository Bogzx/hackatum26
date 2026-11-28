// House Rules panel: a live twin of the phone's screen as the cloud received it, for the newest session.
// Recorded text comes from app screens and is untrusted, so it is only ever inserted as text nodes, never as HTML.
import { twinSession } from './steps.js';

const POLL_MS = 1000;
const REJECTED = '_rejected';

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const top = $('top');
const taskBox = $('task');
const statusBox = $('status');
const keptBox = $('kept');
const empty = $('empty');
const stage = $('stage');
const phone = $('phone');
const screen = $('screen');
const where = $('where');
const caption = $('caption');
const dots = $('dots');
const live = /** @type {HTMLButtonElement} */ ($('live'));
const rawText = $('raw-text');
const allSum = $('all-sum');
const allList = $('all-list');

const state = {
  session: /** @type {string | null} */ (null),
  recordCount: -1,
  records: /** @type {unknown[]} */ ([]),
  // The step the viewer picked, or null to follow the newest one.
  pinned: /** @type {number | null} */ (null),
  signatures: { top: '', phone: '', dots: '' },
  all: /** @type {Map<string, HTMLPreElement>} */ (new Map()),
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

// A private value as a coloured tag naming its kind; the placeholder itself is its title.
function tagChip(part) {
  const n = part.tag.slice(part.tag.lastIndexOf('_') + 1, -1);
  return el('span', { class: 'tag', title: part.tag }, part.kind, el('small', {}, n));
}

function partNodes(parts) {
  return parts.map((p) => ('tag' in p ? tagChip(p) : p.text));
}

function renderTop(twin) {
  const signature = JSON.stringify([twin.task, twin.off, twin.status, twin.kept]);
  if (signature === state.signatures.top) return;
  state.signatures.top = signature;
  top.hidden = false;
  top.classList.toggle('off', twin.off);
  taskBox.replaceChildren(...partNodes(twin.task));
  const s = twin.status;
  statusBox.className = `pill ${s.kind}`;
  statusBox.textContent = s.kind === 'running' ? `Running · step ${s.step}` : s.kind === 'done' ? 'Done' : 'Stopped';
  if (twin.off) keptBox.replaceChildren(el('strong', {}, 'House Rules off:'), ' raw values were sent');
  else keptBox.replaceChildren(el('strong', {}, String(twin.kept)), ` private value${twin.kept === 1 ? '' : 's'} stayed on the phone`);
}

function itemNode(item) {
  const cls = ['it', `k-${item.kind}`];
  if (item.hint) cls.push('hint');
  if (item.dim) cls.push('dim');
  if (item.on) cls.push('on');
  if (item.target) cls.push('target');
  const node = el('div', { class: cls.join(' ') }, item.kind === 'switch' ? el('span', { class: 'knob' }) : el('span', { class: 'words' }, partNodes(item.parts)));
  node.style.left = `${item.x}%`;
  node.style.top = `${item.y}%`;
  node.style.width = `${item.w}%`;
  node.style.height = `${item.h}%`;
  node.style.setProperty('--h', String(item.h));
  return node;
}

function renderPhone(step, index, total) {
  const signature = JSON.stringify([step.id, step.items, step.caption, step.off, index, total]);
  if (signature === state.signatures.phone) return;
  state.signatures.phone = signature;
  phone.style.setProperty('--aspect', String(step.aspect));
  phone.classList.toggle('off', step.off);
  // Drawn in two passes so the ring of the element the agent acts on is never covered by what is painted after it.
  screen.replaceChildren(...step.items.filter((i) => !i.target).map(itemNode), ...step.items.filter((i) => i.target).map(itemNode));
  where.textContent = `Step ${index + 1} of ${total} · ${step.app}`;
  caption.className = `caption ${step.caption.tone}`;
  caption.replaceChildren(...partNodes(step.caption.parts));
  rawText.textContent = step.full;
}

function renderDots(twin, shown) {
  const signature = JSON.stringify([twin.steps.map((s) => s.caption.tone), shown, state.pinned === null]);
  if (signature === state.signatures.dots) return;
  state.signatures.dots = signature;
  dots.replaceChildren(
    ...twin.steps.map((step, i) => {
      const text = step.caption.parts.map((p) => ('tag' in p ? p.tag : p.text)).join('');
      const button = el('button', { type: 'button', class: `dot ${step.caption.tone}`, 'aria-label': `Step ${i + 1}: ${text}`, title: `Step ${i + 1}: ${text}`, 'aria-current': i === shown ? 'step' : undefined });
      button.addEventListener('click', () => show(i === twin.steps.length - 1 ? null : i));
      return el('li', {}, button);
    }),
  );
  live.classList.toggle('active', state.pinned === null);
  live.setAttribute('aria-pressed', String(state.pinned === null));
}

function renderAll(twin) {
  allSum.textContent = `Every request the cloud received (${twin.steps.length})`;
  twin.steps.forEach((step, i) => {
    let pre = state.all.get(step.id);
    if (!pre) {
      pre = el('pre', {});
      allList.append(el('details', { class: 'one' }, el('summary', {}, `Request ${i + 1} · ${step.app}`), pre));
      state.all.set(step.id, pre);
    }
    if (pre.textContent !== step.full) pre.textContent = step.full;
  });
}

function render() {
  const twin = twinSession(state.records, Date.now());
  empty.hidden = twin.kind === 'ok';
  stage.hidden = twin.kind !== 'ok';
  if (twin.kind !== 'ok') {
    top.hidden = true;
    return;
  }
  const total = twin.steps.length;
  if (state.pinned !== null && state.pinned >= total) state.pinned = null;
  const shown = state.pinned ?? total - 1;
  renderTop(twin);
  renderPhone(twin.steps[shown], shown, total);
  renderDots(twin, shown);
  renderAll(twin);
}

function show(index) {
  state.pinned = index;
  render();
}

function resetSession(id) {
  state.session = id;
  state.recordCount = -1;
  state.records = [];
  state.pinned = null;
  state.signatures = { top: '', phone: '', dots: '' };
  state.all.clear();
  allList.replaceChildren();
}

function setDown(down) {
  empty.classList.toggle('down', down);
  empty.textContent = down ? "Can't reach the gateway. Retrying…" : "Waiting for the agent's first request";
  if (down) empty.hidden = false;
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
    if ((newest?.id ?? null) !== state.session) resetSession(newest?.id ?? null);
    const count = newest?.records ?? 0;
    if (count !== state.recordCount) {
      state.records = newest ? (await getJson(`/api/sessions/${encodeURIComponent(newest.id)}`)).records : [];
      state.recordCount = count;
    }
    setDown(false);
    render();
  } catch {
    setDown(true);
  }
  setTimeout(poll, POLL_MS);
}

live.addEventListener('click', () => show(null));

void poll();

// House Rules panel: a live twin of the phone's screen as the cloud received it, for the newest session.
// Recorded text comes from app screens and is untrusted, so it is only ever inserted as text nodes, never as HTML.
import { twinSession } from './steps.js';

const POLL_MS = 1000;
const REJECTED = '_rejected';

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const top = $('top');
const taskBox = $('task');
const detailsBox = $('details');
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
  return el('span', { class: 'tag', title: part.tag }, part.label ?? part.kind, el('small', {}, n));
}

function partNodes(parts) {
  return parts.map((p) => ('tag' in p ? tagChip(p) : p.text));
}

function renderTop(twin) {
  const signature = JSON.stringify([twin.task, twin.off, twin.status, twin.kept, twin.details]);
  if (signature === state.signatures.top) return;
  state.signatures.top = signature;
  top.hidden = false;
  top.classList.toggle('off', twin.off);
  taskBox.replaceChildren(...partNodes(twin.task));
  detailsBox.hidden = twin.details.length === 0;
  const n = twin.details.length;
  detailsBox.replaceChildren(
    el('span', { class: 'lead' }, `${n} saved detail${n === 1 ? '' : 's'} went to the cloud only as tags:`),
    ...twin.details.map((d) => el('span', { class: 'pair' }, el('span', { class: 'label' }, d.label), el('code', {}, d.tag))),
  );
  const s = twin.status;
  statusBox.className = `pill ${s.kind}`;
  statusBox.textContent = s.kind === 'running' ? `Running · step ${s.step}` : s.kind === 'done' ? 'Done' : 'Stopped';
  if (twin.off) keptBox.replaceChildren(el('strong', {}, 'House Rules off:'), ' raw values were sent');
  else keptBox.replaceChildren(el('strong', {}, String(twin.kept)), ` value${twin.kept === 1 ? '' : 's'} kept on the phone`);
}

// Text at least this large (percent of the screen height) is a title, which phones draw bold.
const TITLE_FONT = 3;

// Icons for icon buttons, drawn on a 24-unit grid with strokes in the text colour.
const GLYPH_PATHS = {
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  plus: 'M12 5v14M5 12h14',
  star: 'M12 3.5l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.8l6-.7z',
  search: 'M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM15 15l5 5',
  call: 'M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A17 17 0 0 1 4.5 5.5a2 2 0 0 1 2-2z',
  message: 'M4 5h16v11H9l-5 4z',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  delete: 'M9 6h11v12H9l-6-6zM12 9.5l5 5M17 9.5l-5 5',
};

function glyphNode(glyph) {
  if (glyph.startsWith('letter:')) return el('span', { class: 'letter' }, glyph.slice(7));
  if (glyph.startsWith('text:')) return el('span', { class: 'icon-text' }, glyph.slice(5));
  const path = GLYPH_PATHS[glyph];
  if (!path) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const d = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  d.setAttribute('d', path);
  svg.append(d);
  return svg;
}

function itemContent(item) {
  if (item.kind === 'switch') return el('span', { class: 'knob' });
  if (item.kind === 'icon') return glyphNode(item.glyph);
  if (item.kind === 'bar' || item.kind === 'scrim' || item.kind === 'sheet') return null;
  return el('span', { class: 'words' }, partNodes(item.parts));
}

function itemNode(item) {
  const cls = ['it', `k-${item.kind}`];
  if (item.hint) cls.push('hint');
  if (item.dim) cls.push('dim');
  if (item.on) cls.push('on');
  if (item.selected) cls.push('selected');
  if (item.oneLine) cls.push('one');
  if (item.primary) cls.push('primary');
  if (item.kind === 'text' && item.font >= TITLE_FONT) cls.push('title');
  if (item.target) cls.push('target');
  if (item.kind === 'icon' && item.glyph.startsWith('letter:')) cls.push('app');
  const node = el('div', { class: cls.join(' ') }, itemContent(item));
  node.style.left = `${item.x}%`;
  node.style.top = `${item.y}%`;
  node.style.width = `${item.w}%`;
  node.style.height = `${item.h}%`;
  node.style.setProperty('--h', String(item.h));
  if (item.font > 0) node.style.setProperty('--fs', String(item.font));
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

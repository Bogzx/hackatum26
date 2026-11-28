// @ts-check
// Reading a recorded screen and a model reply for the panel. No DOM here, so the gateway's tests import it.

/**
 * A screen node as the phone sends it (core/src/wire.ts). Recorded bodies are untrusted, so every field is
 * checked before use.
 * @typedef {{ id?: unknown, parent?: unknown, role?: unknown, text?: unknown, hint?: unknown, bounds?: unknown, flags?: unknown }} WireNode
 */

/** @param {unknown} value */
function str(value) {
  return typeof value === 'string' ? value : '';
}

/** @param {WireNode} node @param {string} name */
export function hasFlag(node, name) {
  return Array.isArray(node.flags) && node.flags.includes(name);
}

/** @param {WireNode} node */
function topLeft(node) {
  const b = node.bounds;
  return Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) ? [b[1], b[0]] : [Infinity, Infinity];
}

/**
 * Texts of the nodes under `id`, in reading order: top to bottom, then left to right.
 * @param {WireNode[]} nodes
 * @param {unknown} id
 */
function textsUnder(nodes, id) {
  return textNodesUnder(nodes, id).map((n) => str(n.text));
}

/**
 * The nodes with text below `id`, in reading order.
 * @param {WireNode[]} nodes
 * @param {unknown} id
 * @returns {WireNode[]}
 */
function textNodesUnder(nodes, id) {
  const found = [];
  const queue = [id];
  const seen = new Set(queue);
  while (queue.length > 0) {
    const parent = queue.shift();
    for (const child of nodes) {
      if (child.parent !== parent || seen.has(child.id)) continue;
      if (str(child.text)) found.push(child);
      seen.add(child.id);
      queue.push(child.id);
    }
  }
  const order = found.map((n) => ({ n, at: topLeft(n) }));
  order.sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]);
  return order.map((o) => o.n);
}

/**
 * Whether `label` sits under `icon`, as an app tile's name does; a title beside an icon in a bar does not. Without
 * bounds to compare, it counts as under.
 * @param {WireNode} icon
 * @param {WireNode} label
 */
function under(icon, label) {
  const i = icon.bounds;
  const l = label.bounds;
  if (!Array.isArray(i) || i.length !== 4 || !Array.isArray(l) || l.length !== 4) return true;
  return l[1] >= i[3] - 2;
}

const HANDLES = /<[A-Z]+_\d+>/g;
const A_HANDLE = /<[A-Z]+_\d+>/;
const LABEL_CHARS = 60;

/**
 * Whether a text is nothing but placeholders ("<TEXT_7>", "<TEXT_1> <TEXT_11>"), so a reader learns nothing.
 * @param {string} text
 */
function onlyHandles(text) {
  return A_HANDLE.test(text) && text.replace(HANDLES, '').replace(/[\s,.:;·-]/g, '') === '';
}

/**
 * A long text cut at a word boundary to LABEL_CHARS characters, with an ellipsis.
 * @param {string} text
 */
function clip(text) {
  const chars = [...text];
  if (chars.length <= LABEL_CHARS) return text;
  const cut = chars.slice(0, LABEL_CHARS - 1).join('');
  const space = cut.lastIndexOf(' ');
  return `${(space > LABEL_CHARS / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/**
 * The first readable text in the nearest ancestor (up to three levels) that holds one, or ''.
 * @param {WireNode[]} nodes
 * @param {WireNode} node
 */
function readableNear(nodes, node) {
  let current = node;
  for (let level = 0; level < 3; level++) {
    const parent = nodes.find((/** @type {WireNode} */ n) => n.id === current.parent);
    if (!parent) return '';
    const found = textsUnder(nodes, parent.id).find((t) => !onlyHandles(t) && [...t].length > 1);
    if (found) return found;
    current = parent;
  }
  return '';
}

/**
 * What a person would call a node: its text, its hint, the first readable text inside it (past a one-letter mark
 * such as an avatar's initial, and past texts that are only placeholders, cut short), or, for an icon with no text
 * of its own (a home-screen app), the one label its parent holds. A node whose own text is only placeholders is
 * named with the readable text beside it ("<TEXT_7> next to “Hi! Could you…”").
 * @param {WireNode[]} nodes
 * @param {WireNode} node
 */
export function nodeLabel(nodes, node) {
  const own = str(node.text);
  if (own && !onlyHandles(own)) return own;
  if (own) {
    // A placeholder alone (masked initials, a masked name) says nothing: name it by the readable text beside it.
    const context = readableNear(nodes, node);
    return context ? `${own} next to “${clip(context)}”` : own;
  }
  if (str(node.hint)) return str(node.hint);
  const texts = textsUnder(nodes, node.id);
  const readable = texts.find((t) => !onlyHandles(t) && [...t].length > 1);
  if (readable) return clip(readable);
  const inside = texts.find((t) => [...t].length > 1) ?? texts[0];
  if (inside) return inside;
  const parent = nodes.find((n) => n.id === node.parent);
  if (parent) {
    const beside = [...(str(parent.text) ? [parent] : []), ...textNodesUnder(nodes, parent.id)];
    const only = beside.length === 1 ? beside[0] : undefined;
    if (only && (only === parent || under(node, only))) return str(only.text);
  }
  return str(node.role);
}

/**
 * The words drawn in a node's box. An empty field reports its placeholder as its text too, so a field whose
 * text equals its hint is drawn as a placeholder, not as typed text. Only a field shows its hint: on an icon
 * button the hint is a description (often the words of its developer key) that the phone never draws.
 * @param {WireNode} node
 * @returns {{ kind: 'text' | 'hint', value: string } | { kind: 'none' }}
 */
export function shownText(node) {
  const text = str(node.text);
  const hint = str(node.hint);
  const field = hasFlag(node, 'editable');
  if (text && !(field && text === hint)) return { kind: 'text', value: text };
  if (hint && field) return { kind: 'hint', value: hint };
  return { kind: 'none' };
}

/** @param {WireNode} node @returns {number[] | undefined} */
export function boxOf(node) {
  const b = node.bounds;
  return Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[2] > b[0] && b[3] > b[1] ? b : undefined;
}

/**
 * The phone's screen in device units: the box around the root nodes, so a page that is sliding in or a list that
 * runs past the edge doesn't stretch it. Falls back to every node when no root sent bounds.
 * @param {WireNode[][]} screens one node list per step
 * @returns {{ x1: number, y1: number, x2: number, y2: number } | undefined}
 */
export function screenBounds(screens) {
  const all = screens.flat().filter((n) => boxOf(n));
  const roots = all.filter((n) => n.parent === -1);
  const boxes = (roots.length > 0 ? roots : all).map((n) => /** @type {number[]} */ (n.bounds));
  if (boxes.length === 0) return undefined;
  const at = (/** @type {number} */ i) => boxes.map((b) => /** @type {number} */ (b[i]));
  return { x1: Math.min(...at(0)), y1: Math.min(...at(1)), x2: Math.max(...at(2)), y2: Math.max(...at(3)) };
}

/**
 * On or off for a switch, checkbox or radio button; undefined for anything else. The phone reports `checked`
 * only while it is on.
 * @param {WireNode} node
 * @returns {'on' | 'off' | undefined}
 */
export function switchState(node) {
  if (hasFlag(node, 'checked')) return 'on';
  return node.role === 'Toggle' || hasFlag(node, 'checkable') ? 'off' : undefined;
}

// Roles that paint an opaque surface over whatever came before them: a pushed page, a popup menu, a sheet, a dialog.
const COVERS = new Set(['NavDestination', 'Menu', 'SheetPage', 'Dialog']);
// An image narrower than this has no room for its description.
const ICON_WIDTH = 40;
const ICON_LABEL = 4;

/**
 * The nodes in paint order (a parent before its children, siblings as sent), each with its ancestors' ids.
 * @param {WireNode[]} nodes
 */
function paintOrder(nodes) {
  const ids = new Set(nodes.map((n) => n.id));
  const children = new Map();
  for (const node of nodes) {
    const parent = node.parent !== node.id && ids.has(node.parent) ? node.parent : undefined;
    children.set(parent, [...(children.get(parent) ?? []), node]);
  }
  /** @type {Array<{ node: WireNode, above: Set<unknown> }>} */
  const order = [];
  const seen = new Set();
  const walk = (/** @type {unknown} */ parent, /** @type {Set<unknown>} */ above) => {
    for (const node of children.get(parent) ?? []) {
      if (seen.has(node)) continue;
      seen.add(node);
      order.push({ node, above });
      if (node.id !== undefined) walk(node.id, new Set([...above, node.id]));
    }
  };
  walk(undefined, new Set());
  for (const node of nodes) if (!seen.has(node)) order.push({ node, above: new Set() });
  return order;
}

/** @param {number[]} a @param {number[]} b */
function overlaps(a, b) {
  const [ax1 = 0, ay1 = 0, ax2 = 0, ay2 = 0] = a;
  const [bx1 = 0, by1 = 0, bx2 = 0, by2 = 0] = b;
  return ax1 < bx2 && bx1 < ax2 && ay1 < by2 && by1 < ay2;
}

/** @param {number[]} a @param {number[]} b */
function intersect(a, b) {
  const [ax1 = 0, ay1 = 0, ax2 = 0, ay2 = 0] = a;
  const [bx1 = 0, by1 = 0, bx2 = 0, by2 = 0] = b;
  return [Math.max(ax1, bx1), Math.max(ay1, by1), Math.min(ax2, bx2), Math.min(ay2, by2)];
}

/**
 * Splits a recorded screen into what the wireframe draws and the words it lists beside it, so that every word the
 * cloud received stays on the page without two texts on one spot:
 * - a node under a later page or menu, or centred off the screen or outside the list that scrolls it, is
 *   listed, not drawn, and a box that runs past that list is cut at its edge;
 * - an icon's description that can't fit the icon is listed;
 * - a container whose text only repeats what its children show (a title bar, a menu item) draws no text.
 * The action's target is always outlined, without its words if it is one of those.
 * @param {WireNode[]} nodes
 * @param {{ x1: number, y1: number, x2: number, y2: number }} screen
 * @param {number | undefined} target
 */
export function layoutScreen(nodes, screen, target) {
  const order = paintOrder(nodes);
  const covers = order.map((o, at) => ({ at, id: o.node.id, above: o.above, box: boxOf(o.node), role: str(o.node.role) }))
    .filter((c) => c.box && COVERS.has(c.role));
  const byId = new Map(order.map((o) => [o.node.id, o.node]));
  /** @type {Array<{ node: WireNode, box: number[], above: Set<unknown>, words: ReturnType<typeof shownText> }>} */
  const placed = [];
  /** @type {string[]} */
  const listed = [];
  order.forEach(({ node, above }, at) => {
    const box = boxOf(node);
    const words = shownText(node);
    const list = () => {
      if (words.kind !== 'none') listed.push(words.value);
    };
    if (!box) return list();
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = box;
    let clip = [screen.x1, screen.y1, screen.x2, screen.y2];
    for (const id of above) {
      const list = byId.get(id);
      const edge = list && hasFlag(list, 'scrollable') ? boxOf(list) : undefined;
      if (edge) clip = intersect(clip, edge);
    }
    const [left = 0, top = 0, right = 0, bottom = 0] = clip;
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const outside = cx < left || cx > right || cy < top || cy > bottom;
    const covered = covers.some((c) => c.at > at && !c.above.has(node.id) && overlaps(box, /** @type {number[]} */ (c.box)));
    const hidden = outside || covered;
    if (hidden) list();
    if (hidden && node.id !== target) return;
    const icon = !hidden && node.role === 'Image' && x2 - x1 < ICON_WIDTH && words.kind !== 'none' && words.value.length > ICON_LABEL;
    if (icon) list();
    placed.push({ node, box: hidden ? box : intersect(box, clip), above, words: hidden || icon ? { kind: 'none' } : words });
  });
  const drawn = [];
  for (const { node, box, words } of placed) {
    let shown = words;
    // A photo whose text the phone read holds those lines as its own nodes: its label goes beside the phone, and
    // its frame stays drawn around the lines.
    let photo = false;
    if (words.kind === 'text') {
      const inside = new Set(
        placed.filter((p) => p.above.has(node.id) && p.words.kind !== 'none').map((p) => (p.words.kind === 'none' ? '' : p.words.value)),
      );
      if (inside.has(words.value) || words.value.split(/\s*,\s*/).every((part) => inside.has(part))) shown = { kind: 'none' };
      else if (node.role === 'Image' && inside.size > 0) {
        listed.push(words.value);
        shown = { kind: 'none' };
        photo = true;
      }
    }
    const state = switchState(node);
    const selected = hasFlag(node, 'selected');
    const control = hasFlag(node, 'editable') || hasFlag(node, 'clickable');
    if (shown.kind === 'none' && !control && !state && !selected && !photo && node.id !== target) continue;
    drawn.push({ node, box, words: shown, state, selected });
  }
  return { drawn, listed: [...new Set(listed)] };
}

// The OS home screen: Oniro's sceneboard, and the launcher bundle core's simulated phone reports. Neither is in the
// phone's app list, so without this a caption would show the bundle name.
const HOME_SCREENS = ['com.ohos.sceneboard', 'com.ohos.launcher'];

/**
 * The name to show for an app in a step: "Home screen" for the OS launcher, else the label the phone sent for it in
 * the request's app list, else its bundle name.
 * @param {unknown} body a request body from the phone
 * @param {unknown} app a bundle name
 */
export function appName(body, app) {
  const bundle = str(app);
  if (HOME_SCREENS.includes(bundle)) return 'Home screen';
  const apps = /** @type {{ apps?: unknown }} */ (body ?? {}).apps;
  const entry = Array.isArray(apps) ? apps.find((a) => a && a.app === bundle) : undefined;
  return str(entry?.label) || bundle;
}

/**
 * Whether a history entry is a step the owner approved on the phone: core reports an approved type as outcome ok
 * with the note "approved: the user approved typing <handles> into a <kind> field | <thought>".
 * @param {any} entry one entry of a request's history
 */
export function approvedOnPhone(entry) {
  return entry?.outcome === 'ok' && str(entry.note).startsWith('approved: ');
}

/**
 * A segment of masked text: plain words, or one placeholder split out so the panel can draw it as a tag.
 * @typedef {{ text: string } | { tag: string }} Segment
 * @typedef {{ kind: 'field', label: string, value: Segment[] } | { kind: 'paragraph', value: Segment[] }} Item
 * @typedef {{ x: number, y: number, w: number, h: number, tag: string | null }} Box
 * @typedef {{ kind: 'image', aspect: number, summary: string, off: boolean, boxes: Box[] }
 *   | { kind: 'text', title: string | null, summary: string, off: boolean, items: Item[] }} Card
 * @typedef {{ k: string, v: string, rule?: boolean }} Row
 * @typedef {{ title: string, detail: string, badge: { text: string, tone: 'ok' | 'bad' | 'neutral' }, rows: Row[], code?: string }} Log
 * @typedef {{ id: string, kind: 'image' | 'text', off: boolean, card: Card, logs: Log[], full: string }} Block
 * @typedef {{ tag: string, type: string, source: string }} VaultRow
 */

/**
 * How the phone recognises each kind of value (core/src/rules and core/src/masker.ts). Every rule is fixed code on
 * the phone; none of them is a model.
 */
const RULES = {
  IBAN: 'country code, check digits, length, mod-97 checksum',
  CARD: '13 to 19 digits, Luhn checksum',
  EMAIL: 'name@domain pattern',
  PHONE: 'phone number pattern',
  URL: 'web address pattern',
  DATE: 'date pattern',
  AMOUNT: 'money amount pattern',
  NUM: 'run of digits',
  TEXT: 'words outside the common-word lists',
  NAME: 'words outside the common-word lists, in a name field',
  ADDRESS: 'street name with a house number',
  DETAIL: "one of the owner's saved details",
};
const OTHER_RULE = 'fixed rule on the phone';
const OFF_SUMMARY = 'House Rules OFF · raw values sent';
const EXCERPT_LINES = 4;

/** The placeholders in a text, in order, repeats kept. @param {string} text */
export function tagsIn(text) {
  return text.match(HANDLES) ?? [];
}

/** The type a placeholder names: `<IBAN_2>` is an IBAN. @param {string} tag */
export function typeOfTag(tag) {
  return tag.slice(1, tag.lastIndexOf('_'));
}

/**
 * Masked text split into plain words and placeholders.
 * @param {string} text
 * @returns {Segment[]}
 */
export function segments(text) {
  /** @type {Segment[]} */
  const out = [];
  let last = 0;
  for (const match of text.matchAll(HANDLES)) {
    const at = match.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at) });
    out.push({ tag: match[0] });
    last = at + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** @param {number} bytes */
function byteSize(bytes) {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} kB`;
}

/** @param {number} n @param {string} word */
function count(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** @param {number} value */
function percent(value) {
  return Math.round(Math.min(100, Math.max(0, value)) * 100) / 100;
}

/**
 * The plan requests of a session with the reply each got, in order. A request the gateway rejected is no plan
 * request and is left out.
 * @param {unknown[]} records
 */
export function planRequests(records) {
  /** @type {Array<{ id: string, step: number, body: any, received: string, action: any }>} */
  const out = [];
  for (const [index, record] of records.entries()) {
    const r = /** @type {{ kind?: unknown, seq?: unknown, step?: unknown, received?: unknown, response?: any }} */ (record ?? {});
    if (r.kind === 'request') {
      let body;
      try {
        body = JSON.parse(str(r.received));
      } catch {
        body = undefined;
      }
      if (body === null || typeof body !== 'object') continue;
      const id = `request-${typeof r.seq === 'number' ? r.seq : index}`;
      out.push({ id, step: typeof r.step === 'number' ? r.step : -1, body, received: str(r.received), action: undefined });
    } else if (r.kind === 'response' && out.length > 0) {
      const reply = r.response;
      const last = /** @type {NonNullable<typeof out[0]>} */ (out.at(-1));
      if (reply?.kind === 'action' && reply.action && typeof reply.action === 'object') last.action = reply.action;
    }
  }
  return out;
}

/** @param {any} body @returns {WireNode[]} */
export function screenNodes(body) {
  const nodes = body?.screen?.nodes;
  return Array.isArray(nodes) ? nodes.filter((n) => n !== null && typeof n === 'object') : [];
}

/** @param {any} body @returns {any[]} */
export function handlesOf(body) {
  return Array.isArray(body?.handles) ? body.handles.filter((/** @type {any} */ h) => h && typeof h.handle === 'string') : [];
}

// A photo smaller than this share of the screen (an icon or an illustration the phone also read) leaves the
// request a text screen.
const PHOTO_SHARE = 0.25;

/**
 * The photo whose text the phone read, when one fills a large part of the screen: core adds each line the phone
 * read in an Image as a Text node right under it.
 * @param {WireNode[]} nodes
 */
function readPhoto(nodes) {
  const screen = screenBounds([nodes]);
  if (!screen) return undefined;
  const area = (screen.x2 - screen.x1) * (screen.y2 - screen.y1);
  let best;
  for (const node of nodes) {
    const b = boxOf(node);
    if (node.role !== 'Image' || !b) continue;
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = b;
    if ((x2 - x1) * (y2 - y1) < area * PHOTO_SHARE) continue;
    const lines = textNodesUnder(nodes, node.id).filter((n) => n.parent === node.id && n.role === 'Text');
    if (lines.length > 0 && (!best || lines.length > best.lines.length)) best = { node, lines };
  }
  return best;
}

/**
 * What a field is called: its hint (an empty field's placeholder), else what a person would call it.
 * @param {WireNode[]} nodes @param {WireNode} node
 */
export function fieldLabel(nodes, node) {
  return str(node.hint) || nodeLabel(nodes, node);
}

/**
 * A text screen as a form: each field with its label and each other text the phone would draw, in reading order.
 * Texts hidden under another page or off the screen are left out, and so is a text that only labels a field.
 * @param {WireNode[]} nodes
 * @returns {Item[]}
 */
function screenItems(nodes) {
  const screen = screenBounds([nodes]);
  if (!screen) return [];
  const { drawn } = layoutScreen(nodes, screen, undefined);
  const fields = drawn.filter((d) => hasFlag(d.node, 'editable'));
  const labels = new Set(fields.map((d) => fieldLabel(nodes, d.node)));
  const ordered = [...drawn].sort((a, b) => (a.box[1] ?? 0) - (b.box[1] ?? 0) || (a.box[0] ?? 0) - (b.box[0] ?? 0));
  /** @type {Item[]} */
  const items = [];
  for (const { node, words } of ordered) {
    if (hasFlag(node, 'editable')) {
      items.push({ kind: 'field', label: fieldLabel(nodes, node), value: words.kind === 'text' ? segments(words.value) : [] });
    } else if (words.kind === 'text' && words.value.trim() && !labels.has(words.value)) {
      items.push({ kind: 'paragraph', value: segments(words.value) });
    }
  }
  return items;
}

/** The text of an item's value. @param {Segment[]} value */
function joined(value) {
  return value.map((s) => ('tag' in s ? s.tag : s.text)).join('');
}

/**
 * A short excerpt of what the request carried: the lines that hold a placeholder, or the first lines when none do.
 * @param {string[]} lines
 */
function excerpt(lines) {
  const tagged = lines.filter((l) => A_HANDLE.test(l));
  return (tagged.length > 0 ? tagged : lines).slice(0, EXCERPT_LINES).map(clip).join('\n');
}

/**
 * The text before the planner's thought in a history note: core writes "<what happened> | <thought>".
 * @param {string} note
 */
function beforeThought(note) {
  const at = note.indexOf(' | ');
  return at < 0 ? note : note.slice(0, at);
}

/**
 * The log of a `type` action whose text holds a placeholder, from the outcome the next request reports; none
 * while that request hasn't arrived or for any other outcome.
 * @param {{ step: number, body: any, action: any }} request
 * @param {any} next the next plan request's body
 * @param {Map<string, string>} types tag -> type
 * @returns {Log | undefined}
 */
function restoreLog(request, next, types) {
  const action = request.action;
  if (action?.type !== 'type' || !next) return undefined;
  const tags = [...new Set(tagsIn(str(action.text)))];
  if (tags.length === 0) return undefined;
  const history = Array.isArray(next.history) ? next.history : [];
  const entry = history.find((/** @type {any} */ e) => e && e.step === request.step);
  if (entry?.outcome !== 'ok' && entry?.outcome !== 'refused') return undefined;
  const nodes = screenNodes(request.body);
  const target = nodes.find((n) => n.id === action.target);
  const field = target ? fieldLabel(nodes, target) : `node #${String(action.target)}`;
  const rows = [
    { k: tags.length === 1 ? 'Tag' : 'Tags', v: tags.map((t) => `${t} · type ${types.get(t) ?? typeOfTag(t)}`).join(', ') },
    { k: 'Field', v: field },
  ];
  const detail = `Agent asked: put ${str(action.text)} in ${field}`;
  if (entry.outcome === 'refused') {
    const [code = '', reason = ''] = beforeThought(str(entry.note)).split(/: (.*)/s);
    return {
      title: 'Refused by House Rules on the phone',
      detail,
      badge: { text: 'refused', tone: 'bad' },
      rows: [...rows, { k: 'Decision', v: `${reason || code}. Nothing typed.`, rule: code !== 'denied' }],
    };
  }
  const decision = approvedOnPhone(entry)
    ? 'the owner approved it on the phone; the real value was typed on the device'
    : 'the value fits this field; the real value was typed on the device';
  return { title: 'Typed a real value back', detail, badge: { text: 'typed', tone: 'ok' }, rows: [...rows, { k: 'Decision', v: decision, rule: true }] };
}

/**
 * One block per recorded plan request of a session, in order: what the cloud received (a photo's read lines or
 * the screen as a form) and the fixed steps the phone took for it. Never holds the planner's thought.
 * @param {unknown[]} records a session's records as `/api/sessions/<id>` returns them
 * @returns {Block[]}
 */
export function requestBlocks(records) {
  const requests = planRequests(records);
  /** @type {Set<string>} */
  const stored = new Set();
  return requests.map((request, index) => {
    const nodes = screenNodes(request.body);
    const handles = handlesOf(request.body);
    const types = new Map(handles.map((h) => [str(h.handle), str(h.type) || typeOfTag(str(h.handle))]));
    const photo = readPhoto(nodes);
    const off = request.body.blindfold === 'off';
    /** @type {Log[]} */
    const logs = [];
    /** @type {Card} */
    let card;
    /** @type {string[]} */
    let lines;
    if (photo) {
      const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = /** @type {number[]} */ (boxOf(photo.node));
      const w = x2 - x1;
      const h = y2 - y1;
      lines = photo.lines.map((n) => str(n.text));
      const boxes = photo.lines.flatMap((n) => {
        const b = boxOf(n);
        if (!b) return [];
        const [bx1 = 0, by1 = 0, bx2 = 0, by2 = 0] = b;
        const x = percent(((bx1 - x1) / w) * 100);
        const y = percent(((by1 - y1) / h) * 100);
        const right = percent(((bx2 - x1) / w) * 100);
        const bottom = percent(((by2 - y1) / h) * 100);
        return [{ x, y, w: percent(right - x), h: percent(bottom - y), tag: tagsIn(str(n.text))[0] ?? null }];
      });
      const tags = new Set(lines.flatMap(tagsIn));
      card = { kind: 'image', aspect: w / h, summary: off ? OFF_SUMMARY : `0 pixels · ${count(tags.size, 'tag')}`, off, boxes };
      logs.push({
        title: 'Read the photo on the device',
        detail: 'Text recognition on the phone',
        badge: { text: count(lines.length, 'line'), tone: 'neutral' },
        rows: [
          { k: 'Lines read', v: String(lines.length) },
          { k: 'Image', v: `${Math.round(w)} × ${Math.round(h)} on screen, no pixels sent` },
        ],
      });
    } else {
      const items = screenItems(nodes);
      lines = items.map((item) => (item.kind === 'field' ? `${item.label}: ${joined(item.value)}` : joined(item.value)));
      const tags = new Set(lines.flatMap(tagsIn));
      card = {
        kind: 'text',
        title: appName(request.body, request.body?.screen?.app) || null,
        summary: off ? OFF_SUMMARY : `${count(tags.size, 'tag')} · labels kept`,
        off,
        items,
      };
      const texts = nodes.map((n) => `${str(n.text)} ${str(n.hint)}`).filter((t) => t.trim());
      const masked = texts.filter((t) => A_HANDLE.test(t)).length;
      logs.push({
        title: 'Read the screen text',
        detail: 'From the screen layout, on the phone',
        badge: { text: count(nodes.length, 'node'), tone: 'neutral' },
        rows: [
          { k: 'Kept', v: `${count(texts.length - masked, 'text')} with no tag` },
          { k: 'Masked', v: `${count(masked, 'text')} with a tag in place of a value` },
        ],
      });
    }

    const seen = [...new Set(nodes.flatMap((n) => [...tagsIn(str(n.text)), ...tagsIn(str(n.hint))]))];
    if (seen.length > 0) {
      const byType = new Map();
      for (const tag of seen) {
        const type = types.get(tag) ?? typeOfTag(tag);
        byType.set(type, (byType.get(type) ?? 0) + 1);
      }
      logs.push({
        title: 'Recognised the values',
        detail: 'Fixed rules: formats and checksums',
        badge: { text: count(seen.length, 'value'), tone: 'ok' },
        rows: [...byType].map(([type, n]) => ({ k: type, v: `${RULES[/** @type {keyof typeof RULES} */ (type)] ?? OTHER_RULE}${n > 1 ? `, ×${n}` : ''}`, rule: true })),
      });
    }

    const fresh = handles.filter((h) => !stored.has(str(h.handle)));
    for (const h of fresh) stored.add(str(h.handle));
    if (fresh.length > 0) {
      logs.push({
        title: 'Stored in the vault',
        detail: 'Each real value stays on the phone under its tag',
        badge: { text: count(fresh.length, 'key'), tone: 'ok' },
        rows: fresh.map((h) => ({ k: str(h.handle), v: str(h.type) || typeOfTag(str(h.handle)) })),
      });
    }

    const size = byteSize(new TextEncoder().encode(request.received).length);
    const code = excerpt(lines);
    logs.push({
      title: off ? 'Sent the raw request' : 'Sent the masked request',
      detail: off ? 'House Rules OFF: real values, no tags' : 'Tags in place of values',
      badge: { text: size, tone: off ? 'bad' : 'ok' },
      rows: [{ k: 'Size', v: size }],
      ...(code ? { code } : {}),
    });

    const restore = restoreLog(request, requests[index + 1]?.body, types);
    if (restore) logs.push(restore);
    return { id: request.id, kind: card.kind, off, card, logs, full: JSON.stringify(request.body, null, 2) };
  });
}

/**
 * The task as the cloud received it in the session's first request, split into words and tags, and whether
 * Blindfold was off for any request of the session.
 * @param {unknown[]} records a session's records as `/api/sessions/<id>` returns them
 * @returns {{ kind: 'ok', task: Segment[], off: boolean } | { kind: 'none' }}
 */
export function sessionTask(records) {
  const requests = planRequests(records);
  const first = requests[0];
  if (!first) return { kind: 'none' };
  return { kind: 'ok', task: segments(str(first.body.task)), off: requests.some((r) => r.body.blindfold === 'off') };
}

/**
 * Every tag of a session once, in the order the phone first sent it, with its type and where its value was
 * read: from a photo, the screen text or the task.
 * @param {unknown[]} records a session's records as `/api/sessions/<id>` returns them
 * @returns {VaultRow[]}
 */
export function vaultRows(records) {
  /** @type {Map<string, VaultRow>} */
  const rows = new Map();
  for (const { body } of planRequests(records)) {
    const nodes = screenNodes(body);
    const photo = readPhoto(nodes);
    const inPhoto = new Set((photo?.lines ?? []).flatMap((n) => tagsIn(str(n.text))));
    const onScreen = new Set(nodes.flatMap((n) => [...tagsIn(str(n.text)), ...tagsIn(str(n.hint))]));
    const inTask = new Set(tagsIn(str(body.task)));
    for (const h of handlesOf(body)) {
      const tag = str(h.handle);
      if (rows.has(tag)) continue;
      const source = h.source === 'image' || inPhoto.has(tag) ? 'photo' : onScreen.has(tag) ? 'screen text' : inTask.has(tag) ? 'task' : 'screen text';
      rows.set(tag, { tag, type: str(h.type) || typeOfTag(tag), source });
    }
  }
  return [...rows.values()];
}


/**
 * Words and private values of a text: a tag carries the kind of value it stands for (PHONE, IBAN ...).
 * @typedef {{ text: string } | { tag: string, kind: string }} Part
 * @typedef {'field' | 'button' | 'switch' | 'text' | 'icon' | 'box' | 'bar' | 'scrim' | 'sheet'} ItemKind
 * @typedef {{ kind: ItemKind, x: number, y: number, w: number, h: number, parts: Part[], hint: boolean,
 *   on: boolean, target: boolean, dim: boolean, selected: boolean, glyph: string, font: number,
 *   oneLine: boolean, primary: boolean }} TwinItem
 * @typedef {{ parts: Part[], tone: 'ok' | 'bad' | 'neutral' }} Caption
 * @typedef {{ id: string, app: string, aspect: number, off: boolean, items: TwinItem[], caption: Caption,
 *   full: string }} TwinStep
 * @typedef {{ kind: 'running', step: number } | { kind: 'done' } | { kind: 'stopped' }} Status
 * @typedef {{ kind: 'ok', task: Part[], off: boolean, status: Status, kept: number, steps: TwinStep[] }
 *   | { kind: 'none' }} Twin
 */

/** @param {string} text @returns {Part[]} */
function parts(text) {
  return segments(text).map((s) => ('tag' in s ? { tag: s.tag, kind: typeOfTag(s.tag) } : s));
}

/** @param {number} value */
function pct(value) {
  return Math.round(Math.min(100, Math.max(0, value)) * 100) / 100;
}

// A session that has sent nothing for this long and never said done is no longer running.
export const STALE_MS = 90_000;
// A drawn text this narrow (share of the screen width) holding one character is an index letter or an avatar
// initial: it is dimmed so the screen's real content stands out.
const NOISE_WIDTH = 8;
// A clickable with no words narrower than this share of the screen width is an icon button.
const TWIN_ICON_WIDTH = 18;
// Roles that open over the page with a dimmed layer under them.
const SHEETS = new Set(['SheetPage', 'Dialog']);
// A button at least this wide and this far down (percent of the screen) can be the screen's main action.
const PRIMARY_WIDTH = 80;
const PRIMARY_TOP = 50;
// Text sizes in percent of the screen height: the largest a title gets, the smallest anything gets, and the share of
// its box a line of text fills (a text's box fits its lines; a button or field is taller than its one line).
const MAX_FONT = 4.6;
const MIN_FONT = 1.2;
const TEXT_FILL = 0.8;
const CONTROL_FILL = 0.42;
const LINE = 1.25;
// The average width of a character as a share of the font size, and how far past its box a one-line text may
// run before it is taken to wrap (character widths vary; the panel draws one-line text without clipping it).
const CHAR_WIDTH = 0.52;
const ONE_LINE_SLACK = 1.4;

/**
 * The icon an icon button shows, from the words of its key or description: the agent's screen reader gets no
 * picture, so this is a stand-in drawn by the panel. Checked in order; the first rule whose word appears wins.
 * @type {Array<[RegExp, string]>}
 */
const GLYPHS = [
  [/\b(back|navigation|return)\b/, 'back'],
  [/\b(cancel|close)\b/, 'close'],
  [/\b(save|done|confirm|ok|check)\b/, 'check'],
  [/\b(edit|rename)\b/, 'edit'],
  [/\b(more|menu|overflow)\b/, 'more'],
  [/\b(add|new|create|plus|guide)\b/, 'plus'],
  [/\b(favou?rite|star)\b/, 'star'],
  [/\bsearch\b/, 'search'],
  [/\b(call|dial|phone)\b/, 'call'],
  [/\b(message|mms|sms|chat)\b/, 'message'],
  [/\bcamera\b/, 'camera'],
  [/\bdelete\b/, 'delete'],
];

/**
 * The glyph for an icon button, or for an app's icon its initial; '' when nothing fits.
 * @param {WireNode[]} nodes @param {WireNode} node
 */
function glyphOf(nodes, node) {
  const hint = str(node.hint).toLowerCase();
  if (hint.startsWith('app icon')) {
    // Named like a home-screen icon with no description: by the app label beside it.
    const label = nodeLabel(nodes, { ...node, hint: '' });
    return label && label !== str(node.role) ? `letter:${[...label][0]?.toUpperCase() ?? ''}` : '';
  }
  for (const [words, glyph] of GLYPHS) if (words.test(hint)) return glyph;
  return hint && hint.split(' ').length <= 2 ? `text:${str(node.hint)}` : '';
}

/**
 * The largest font, in percent of the screen height, at which a text fills its box without running out of it.
 * @param {string} text what the box shows, with each tag counted as the chip it becomes
 * @param {number} w @param {number} h the box in percent of the screen height
 * @param {number} fill the share of the box height one line may take
 */
function fontFor(text, w, h, fill) {
  const chars = Math.max(1, [...text].length);
  let size = Math.min(MAX_FONT, h * fill);
  // The phone measures a text's box around its words, so a line that about fits keeps the size of its box.
  if (chars * CHAR_WIDTH * size <= w * ONE_LINE_SLACK) return Math.round(Math.max(MIN_FONT, size) * 100) / 100;
  while (size > MIN_FONT) {
    const lines = Math.max(1, Math.floor(h / (size * LINE)));
    if (chars * CHAR_WIDTH * size <= w * lines) break;
    size *= 0.92;
  }
  return Math.round(Math.max(MIN_FONT, size) * 100) / 100;
}

/**
 * The drawn items of one screen at their real bounds, in percent of the phone's screen, in paint order: a tab bar
 * under its tabs, and a dim layer between the page and a sheet or dialog open over it.
 * @param {WireNode[]} nodes
 * @param {unknown} target the node the agent acts on
 * @returns {{ items: TwinItem[], aspect: number }}
 */
function twinItems(nodes, target) {
  const screen = screenBounds([nodes]);
  if (!screen) return { items: [], aspect: 0.5 };
  const width = screen.x2 - screen.x1;
  const height = screen.y2 - screen.y1;
  const place = (/** @type {number[]} */ box) => {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = box;
    const x = pct(((x1 - screen.x1) / width) * 100);
    const y = pct(((y1 - screen.y1) / height) * 100);
    return { x, y, w: pct(pct(((x2 - screen.x1) / width) * 100) - x), h: pct(pct(((y2 - screen.y1) / height) * 100) - y) };
  };
  const blank = { parts: [], hint: false, on: false, target: false, dim: false, selected: false, glyph: '', font: 0, oneLine: false, primary: false };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const inSheet = (/** @type {WireNode} */ node) => {
    for (let /** @type {WireNode | undefined} */ n = node, depth = 0; n && depth < 64; n = byId.get(n.parent), depth++) if (SHEETS.has(str(n.role))) return true;
    return false;
  };
  const { drawn } = layoutScreen(nodes, screen, typeof target === 'number' ? target : undefined);
  /** @type {TwinItem[]} */
  const items = [];
  for (const node of nodes) {
    const box = boxOf(node);
    if (box && node.role === 'TabBar') items.push({ kind: 'bar', ...place(box), ...blank });
  }
  let scrim = false;
  for (const { node, box, words, state, selected } of drawn) {
    const { x, y, w, h } = place(box);
    if (w <= 0 || h <= 0) continue;
    if (!scrim && inSheet(node)) {
      items.push({ kind: 'scrim', x: 0, y: 0, w: 100, h: 100, ...blank });
      for (const sheet of nodes) {
        const at = boxOf(sheet);
        if (at && SHEETS.has(str(sheet.role))) items.push({ kind: 'sheet', ...place(at), ...blank });
      }
      scrim = true;
    }
    const text = words.kind === 'none' ? '' : words.value;
    /** @type {ItemKind} */
    let kind;
    if (state) kind = 'switch';
    else if (hasFlag(node, 'editable')) kind = 'field';
    else if (text && hasFlag(node, 'clickable') && node.role === 'Button') kind = 'button';
    else if (text) kind = 'text';
    else if ((hasFlag(node, 'clickable') || str(node.hint).startsWith('app icon')) && w < TWIN_ICON_WIDTH) kind = 'icon';
    else kind = 'box';
    const isTarget = node.id === target;
    // A box with nothing in it is drawn only when it is what the agent acts on.
    if (kind === 'box' && !isTarget) continue;
    const shown = parts(text);
    const chars = shown.map((p) => ('tag' in p ? `${p.kind} 1 ` : p.text)).join('');
    // Widths in percent of the screen height, so the font fits the box on any screen shape.
    const wide = (w * width) / height;
    const font = text ? fontFor(chars, wide, h, kind === 'text' && !hasFlag(node, 'clickable') ? TEXT_FILL : CONTROL_FILL) : 0;
    items.push({
      kind,
      x,
      y,
      w,
      h,
      parts: shown,
      hint: words.kind === 'hint',
      on: state === 'on',
      target: isTarget,
      dim: kind === 'text' && [...text.trim()].length <= 1 && w < NOISE_WIDTH,
      selected,
      glyph: kind === 'icon' ? glyphOf(nodes, node) : '',
      font,
      oneLine: kind === 'text' && h < font * LINE * 1.8,
      primary: false,
    });
  }
  // The screen's main action: its lowest full-width button in the lower half, which phones draw in their accent.
  const actions = items.filter((i) => i.kind === 'button' && i.w >= PRIMARY_WIDTH && i.y >= PRIMARY_TOP);
  const main = actions.reduce((low, i) => (!low || i.y > low.y ? i : low), /** @type {TwinItem | undefined} */ (undefined));
  if (main) main.primary = true;
  return { items, aspect: width / height };
}

/**
 * The history entry the next request reports for a step, if that request has arrived.
 * @param {any} next the next plan request's body
 * @param {number} step
 */
function outcomeOf(next, step) {
  const history = Array.isArray(next?.history) ? next.history : [];
  return history.find((/** @type {any} */ e) => e && e.step === step);
}

/** @param {string} text */
function plain(text) {
  return /** @type {Part} */ ({ text });
}

/**
 * One line, in plain words, of what the agent did on a screen, and how the phone answered.
 * @param {{ step: number, body: any, action: any }} request
 * @param {any} next the next plan request's body, or undefined while it hasn't arrived
 * @returns {Caption}
 */
export function captionOf(request, next) {
  const action = request.action;
  const nodes = screenNodes(request.body);
  const node = nodes.find((n) => n.id === action?.target);
  let label = node ? nodeLabel(nodes, node) : '';
  // An icon's description of three or more lower-case words is its developer key ("contact list contacts title
  // guide"), not words the phone shows.
  // Such a button is named by the text drawn inside its bounds, when there is one.
  if (node && label === str(node.hint) && !hasFlag(node, 'editable') && /^[a-z]+( [a-z]+){2,}$/.test(label)) {
    const box = boxOf(node);
    const inside = box && nodes.find((n) => {
      const b = boxOf(n);
      if (n === node || !b || !str(n.text)) return false;
      const cx = ((b[0] ?? 0) + (b[2] ?? 0)) / 2;
      const cy = ((b[1] ?? 0) + (b[3] ?? 0)) / 2;
      return cx > (box[0] ?? 0) && cx < (box[2] ?? 0) && cy > (box[1] ?? 0) && cy < (box[3] ?? 0);
    });
    label = inside ? str(inside.text) : 'an unlabelled button';
  }
  /** @type {Part[]} */
  let line;
  /** @type {Caption['tone']} */
  let tone = 'neutral';
  switch (action?.type) {
    case 'tap':
      line = [plain('Tapped '), ...parts(label || 'the screen')];
      break;
    case 'long_press':
      line = [plain('Pressed and held '), ...parts(label || 'the screen')];
      break;
    case 'type':
      line = [plain('Typed '), ...parts(str(action.text)), plain(' into '), ...parts(node ? fieldLabel(nodes, node) : 'a field')];
      break;
    case 'scroll':
      line = [plain(`Scrolled ${str(action.direction) || 'the screen'}`)];
      break;
    case 'back':
      line = [plain('Went back')];
      break;
    case 'home':
      line = [plain('Went to the home screen')];
      break;
    case 'open_app':
      line = [plain(`Opened ${appName(request.body, action.app)}`)];
      break;
    case 'wait':
      line = [plain('Waited for the screen to settle')];
      break;
    case 'done':
      line = [plain('Done: '), ...parts(str(action.summary))];
      tone = 'ok';
      break;
    case 'fail':
      line = [plain('Stopped: '), ...parts(str(action.reason))];
      tone = 'bad';
      break;
    default:
      return { parts: [plain('Waiting for the cloud to answer')], tone };
  }
  const entry = outcomeOf(next, request.step);
  if (entry?.outcome === 'refused') {
    // Core writes "<code>: <reason> | <thought>"; only the phone's reason is shown, never the planner's thought.
    const note = str(entry.note);
    const cut = note.indexOf(' | ');
    const [code = '', reason = ''] = (cut < 0 ? note : note.slice(0, cut)).split(/: (.*)/s);
    const asked = action?.type === 'type' ? [plain('The agent asked to type '), ...parts(str(action.text)), plain(' into '), ...parts(node ? fieldLabel(nodes, node) : 'a field')] : line;
    return { parts: [plain('Refused by House Rules. '), ...asked, plain(`: ${reason || code || 'not allowed'}. Nothing was typed.`)], tone: 'bad' };
  }
  if (approvedOnPhone(entry)) line.push(plain(', approved by the owner on the phone'));
  else if (entry && entry.outcome !== 'ok') line.push(plain(' (it did not work on the phone)'));
  return { parts: line, tone };
}

/**
 * Where the session stands: running at its newest step, done when the agent said so, stopped when it failed, the
 * gateway answered with an error, or nothing arrived for STALE_MS.
 * @param {unknown[]} records
 * @param {number} now ms since the epoch
 * @returns {Status}
 */
function statusOf(records, now) {
  const requests = planRequests(records);
  const last = requests.at(-1);
  if (last?.action?.type === 'done') return { kind: 'done' };
  if (last?.action?.type === 'fail') return { kind: 'stopped' };
  const final = /** @type {any} */ (records.at(-1));
  if (final?.kind === 'response' && final.response?.kind !== 'action') return { kind: 'stopped' };
  const at = Date.parse(str(final?.at));
  if (Number.isFinite(at) && now - at > STALE_MS) return { kind: 'stopped' };
  return { kind: 'running', step: requests.length };
}

/**
 * The session's twin: the task as the cloud received it, its status, how many private values stayed on the phone,
 * and every request's screen with what the agent did there.
 * @param {unknown[]} records a session's records as `/api/sessions/<id>` returns them
 * @param {number} now ms since the epoch
 * @returns {Twin}
 */
export function twinSession(records, now) {
  const requests = planRequests(records);
  const first = requests[0];
  if (!first) return { kind: 'none' };
  const kept = new Set();
  for (const { body } of requests) {
    for (const h of handlesOf(body)) kept.add(str(h.handle));
    for (const n of screenNodes(body)) for (const tag of [...tagsIn(str(n.text)), ...tagsIn(str(n.hint))]) kept.add(tag);
    for (const tag of tagsIn(str(body.task))) kept.add(tag);
  }
  const steps = requests.map((request, index) => {
    const nodes = screenNodes(request.body);
    const { items, aspect } = twinItems(nodes, request.action?.target);
    return {
      id: request.id,
      app: appName(request.body, request.body?.screen?.app),
      aspect,
      off: request.body.blindfold === 'off',
      items,
      caption: captionOf(request, requests[index + 1]?.body),
      full: JSON.stringify(request.body, null, 2),
    };
  });
  const off = steps.some((s) => s.off);
  return { kind: 'ok', task: parts(str(first.body.task)), off, status: statusOf(records, now), kept: off ? 0 : kept.size, steps };
}

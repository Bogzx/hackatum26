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
function boxOf(node) {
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

// Roles that paint an opaque surface over whatever came before them: a pushed page and a popup menu.
const COVERS = new Set(['NavDestination', 'Menu']);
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
 * @typedef {{ kind: 'pending' } | { kind: 'tap', target: string } | { kind: 'type', text: string, target: string }
 *   | { kind: 'open_app', app: string } | { kind: 'scroll', direction: string } | { kind: 'done', text: string }
 *   | { kind: 'fail', text: string } | { kind: 'other', type: string }} Did
 * @typedef {{ kind: 'field' | 'chip' | 'text' | 'box', x: number, y: number, w: number, h: number, target: boolean,
 *   tag?: string, chars?: number }} SketchItem
 * @typedef {{ aspect: number, items: SketchItem[] }} Sketch
 * @typedef {{ id: string, kind: 'image' | 'text', off: boolean, card: Card, logs: Log[], full: string, did: Did,
 *   sketch: Sketch }} Block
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
function tagsIn(text) {
  return text.match(HANDLES) ?? [];
}

/** The type a placeholder names: `<IBAN_2>` is an IBAN. @param {string} tag */
function typeOfTag(tag) {
  return tag.slice(1, tag.lastIndexOf('_'));
}

/**
 * Masked text split into plain words and placeholders.
 * @param {string} text
 * @returns {Segment[]}
 */
function segments(text) {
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
function planRequests(records) {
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
function screenNodes(body) {
  const nodes = body?.screen?.nodes;
  return Array.isArray(nodes) ? nodes.filter((n) => n !== null && typeof n === 'object') : [];
}

/** @param {any} body @returns {any[]} */
function handlesOf(body) {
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
function fieldLabel(nodes, node) {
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
    const sketch = photo ? { aspect: 0.5, items: [] } : sketchOf(nodes, request.action?.target);
    return { id: request.id, kind: card.kind, off, card, logs, full: JSON.stringify(request.body, null, 2), did: didOf(request), sketch };
  });
}

/**
 * What the agent did with a request's reply: the action and the field, element or app it acted on, or `pending`
 * while the cloud hasn't answered.
 * @param {{ body: any, action: any }} request
 * @returns {Did}
 */
function didOf(request) {
  const action = request.action;
  if (!action) return { kind: 'pending' };
  const nodes = screenNodes(request.body);
  const target = nodes.find((n) => n.id === action.target);
  switch (action.type) {
    case 'tap':
      return { kind: 'tap', target: target ? clip(nodeLabel(nodes, target)) : '' };
    case 'type':
      return { kind: 'type', text: str(action.text), target: target ? clip(fieldLabel(nodes, target)) : '' };
    case 'open_app':
      return { kind: 'open_app', app: appName(request.body, str(action.app)) };
    case 'scroll':
      return { kind: 'scroll', direction: str(action.direction) || 'down' };
    case 'done':
      return { kind: 'done', text: str(action.summary) };
    case 'fail':
      return { kind: 'fail', text: str(action.reason) };
    default:
      return { kind: 'other', type: str(action.type) };
  }
}

/**
 * A request's screen as an abstract sketch, in percent of the screen: a grey bar for each readable text, a box for
 * each field, a chip for each placeholder where the phone showed it, and a ring on the element the agent acted on.
 * One-character texts (a list's A-Z index, the clock's colon) and empty containers are left out.
 * @param {WireNode[]} nodes
 * @param {number | undefined} target
 * @returns {Sketch}
 */
function sketchOf(nodes, target) {
  const screen = screenBounds([nodes]);
  if (!screen) return { aspect: 0.5, items: [] };
  const w = screen.x2 - screen.x1;
  const h = screen.y2 - screen.y1;
  /** @type {SketchItem[]} */
  const items = [];
  for (const { node, box, words } of layoutScreen(nodes, screen, target).drawn) {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = box;
    const place = { x: percent(((x1 - screen.x1) / w) * 100), y: percent(((y1 - screen.y1) / h) * 100) };
    const size = { w: percent(((x2 - x1) / w) * 100), h: percent(((y2 - y1) / h) * 100) };
    const isTarget = node.id !== undefined && node.id === target;
    const text = words.kind === 'text' ? words.value : '';
    const tag = tagsIn(text)[0];
    if (hasFlag(node, 'editable')) items.push({ kind: 'field', ...place, ...size, target: isTarget, ...(tag ? { tag } : {}) });
    else if (tag) items.push({ kind: 'chip', ...place, ...size, target: isTarget, tag });
    else if ([...text.trim()].length > 1) items.push({ kind: 'text', ...place, ...size, target: isTarget, chars: [...text.trim()].length });
    else if (isTarget) items.push({ kind: 'box', ...place, ...size, target: true });
  }
  return { aspect: w / h, items };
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

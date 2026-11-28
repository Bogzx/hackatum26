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

// The emulator's screen width in vp, the unit the wireframe's sizes are written in.
const REFERENCE_WIDTH = 360;

/**
 * Device units per vp of a screen: 1 on the emulator, which reports vp, and about 3.6 on the Mate, whose UiTest lookup
 * reports physical pixels. Every size the wireframe draws (fonts, padding, the icon rule) is multiplied by it.
 * @param {{ x1: number, x2: number }} screen
 */
export function screenUnit(screen) {
  return Math.max(1, (screen.x2 - screen.x1) / REFERENCE_WIDTH);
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
// An image narrower than this (in vp) has no room for its description.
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
  const unit = screenUnit(screen);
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
    const icon = !hidden && node.role === 'Image' && x2 - x1 < ICON_WIDTH * unit && words.kind !== 'none' && words.value.length > ICON_LABEL;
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

/**
 * What a session was about, read from its first request: the task as the cloud received it and when it arrived.
 * @param {unknown[]} records a session's records as `/api/sessions/<id>` returns them
 * @returns {{ kind: 'ok', task: string, at: string } | { kind: 'unknown' }}
 */
export function sessionStart(records) {
  for (const record of records) {
    const { kind, at, received } = /** @type {{ kind?: unknown, at?: unknown, received?: unknown }} */ (record ?? {});
    if (kind !== 'request') continue;
    try {
      const task = str(JSON.parse(str(received))?.task);
      if (task) return { kind: 'ok', task, at: str(at) };
    } catch {
      continue;
    }
  }
  return { kind: 'unknown' };
}

const NAME_LENGTH = 40;

/**
 * A session as a line of text names it: its task, cut short, and when it started, which tells two runs of one
 * task apart. The id stands in while the task isn't known.
 * @param {string} id
 * @param {{ task: string } | undefined} start
 * @param {string} startedAt the start time as the panel shows it
 */
export function sessionName(id, start, startedAt) {
  if (!start) return id;
  const chars = [...start.task];
  const task = chars.length > NAME_LENGTH ? `${chars.slice(0, NAME_LENGTH).join('').trimEnd()}…` : start.task;
  return `“${task}” at ${startedAt}`;
}

const NAMED_SESSIONS = 2;

/**
 * Where a search matched, short enough for the header: two sessions by name, Blindfold-off ones first because
 * they hold raw text, and a count of the rest (the session list shows every session's matches).
 * @param {Array<{ name: string, off: boolean }>} sessions
 */
export function matchedIn(sessions) {
  const ordered = [...sessions.filter((s) => s.off), ...sessions.filter((s) => !s.off)];
  const named = ordered.slice(0, NAMED_SESSIONS).map((s) => (s.off ? `${s.name}, Blindfold off` : s.name));
  const rest = ordered.length - named.length;
  if (rest > 0) named.push(`${rest} more ${rest === 1 ? 'session' : 'sessions'}`);
  return named.join('; ');
}

const NOTES_START = /^\s*notes\s*:\s*/i;
const LABEL = /^([A-Za-z][\w '-]{0,39}?)\s*=\s*/;
const NEXT_PAIR = /^\s*[,;]\s*(?=[A-Za-z][\w '-]{0,39}?\s*=)/;
// A value runs to the next "label=" after a comma or semicolon, or to the end of the sentence.
const VALUE_END = /[,;]\s*[A-Za-z][\w '-]{0,39}?\s*=|\.(?=\s|$)|[;\n]|\s\|\s/;

/**
 * Splits the planner's labelled notes ("notes: payee=<TEXT_8>, iban=<IBAN_1>. Open the bank.") from the rest
 * of its thought. A thought that doesn't start with notes in that form comes back whole.
 * @param {string} thought
 * @returns {{ kind: 'notes', notes: Array<{ label: string, value: string }>, rest: string } | { kind: 'plain', text: string }}
 */
export function splitNotes(thought) {
  const start = NOTES_START.exec(thought);
  if (!start) return { kind: 'plain', text: thought };
  let at = start[0].length;
  const notes = [];
  for (;;) {
    const label = LABEL.exec(thought.slice(at));
    if (!label) break;
    const tail = thought.slice(at + label[0].length);
    const end = VALUE_END.exec(tail)?.index ?? tail.length;
    const value = tail.slice(0, end).trim();
    if (!value) break;
    notes.push({ label: (label[1] ?? '').trim(), value });
    at += label[0].length + end;
    const next = NEXT_PAIR.exec(thought.slice(at));
    if (!next) break;
    at += next[0].length;
  }
  if (notes.length === 0) return { kind: 'plain', text: thought };
  return { kind: 'notes', notes, rest: thought.slice(at).replace(/^[\s.,;|]+/, '') };
}

/**
 * The pair the compare view opens on: the newest session that has a run of the same task with Blindfold set the
 * other way, and the newest such run.
 * @param {Array<{ id: string, blindfoldOff: boolean }>} sessions newest first
 * @param {Map<string, { task: string }>} starts session id → its task
 * @returns {{ kind: 'ok', on: string, off: string, task: string } | { kind: 'none' }}
 */
export function comparePair(sessions, starts) {
  for (const session of sessions) {
    const task = starts.get(session.id)?.task;
    if (!task) continue;
    const other = sessions.find((s) => s.blindfoldOff !== session.blindfoldOff && starts.get(s.id)?.task === task);
    if (!other) continue;
    const [on, off] = session.blindfoldOff ? [other.id, session.id] : [session.id, other.id];
    return { kind: 'ok', on, off, task };
  }
  return { kind: 'none' };
}

/**
 * Each request's screen and the action the planner answered with, read from a session's records.
 * @param {unknown[]} records
 */
function runOf(records) {
  /** @type {Array<{ step: number, app: string, roles: Map<string, number>, action: { type?: unknown, target?: unknown, app?: unknown } }>} */
  const run = [];
  for (const record of records) {
    const r = /** @type {{ kind?: unknown, step?: unknown, received?: unknown, response?: { action?: unknown } }} */ (record ?? {});
    if (r.kind === 'request' && typeof r.step === 'number') {
      let screen;
      try {
        screen = JSON.parse(str(r.received))?.screen;
      } catch {
        screen = undefined;
      }
      const roles = new Map();
      for (const node of Array.isArray(screen?.nodes) ? screen.nodes : []) {
        const role = str(node?.role);
        roles.set(role, (roles.get(role) ?? 0) + 1);
      }
      run.push({ step: r.step, app: str(screen?.app), roles, action: {} });
    } else if (r.kind === 'response' && run.length > 0) {
      const action = r.response?.action;
      if (action && typeof action === 'object') /** @type {NonNullable<typeof run[0]>} */ (run.at(-1)).action = action;
    }
  }
  return run;
}

/** @param {Map<string, number>} a @param {Map<string, number>} b */
function sameShape(a, b) {
  let shared = 0;
  let total = 0;
  for (const role of new Set([...a.keys(), ...b.keys()])) {
    shared += Math.min(a.get(role) ?? 0, b.get(role) ?? 0);
    total += Math.max(a.get(role) ?? 0, b.get(role) ?? 0);
  }
  return total === 0 ? 0 : shared / total;
}

/**
 * How alike two steps are: nothing unless they show the same app, more for the same kind of screen (its mix of
 * node roles) and for the same action on the same target.
 * @param {ReturnType<typeof runOf>[0]} a @param {ReturnType<typeof runOf>[0]} b
 */
function likeness(a, b) {
  if (a.app !== b.app || a.app === '') return 0;
  const sameAction = a.action.type === b.action.type && a.action.target === b.action.target && a.action.app === b.action.app;
  return 1 + sameShape(a.roles, b.roles) + (sameAction ? 1 : 0);
}

/**
 * Lines up two runs of one task, step by step, in order: the two runs can take different detours, so steps are
 * paired by the app, screen and action they show, not by number. Steps with no partner are left out.
 * @param {unknown[]} onRecords records of the Blindfold-on session
 * @param {unknown[]} offRecords records of the Blindfold-off session
 * @returns {Array<{ on: number, off: number }>} step numbers, in order
 */
export function alignSteps(onRecords, offRecords) {
  const a = runOf(onRecords);
  const b = runOf(offRecords);
  const width = b.length + 1;
  // best[i * width + j]: the highest total likeness of pairs found in a[i..] and b[j..].
  const best = new Array((a.length + 1) * width).fill(0);
  const total = (/** @type {number} */ i, /** @type {number} */ j) => best[i * width + j] ?? 0;
  const like = a.map((x) => b.map((y) => likeness(x, y)));
  const score = (/** @type {number} */ i, /** @type {number} */ j) => like[i]?.[j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      const paired = score(i, j) > 0 ? score(i, j) + total(i + 1, j + 1) : 0;
      best[i * width + j] = Math.max(total(i + 1, j), total(i, j + 1), paired);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (score(i, j) > 0 && total(i, j) === score(i, j) + total(i + 1, j + 1)) {
      pairs.push({ on: a[i]?.step ?? 0, off: b[j]?.step ?? 0 });
      i++;
      j++;
    } else if (total(i, j) === total(i + 1, j)) i++;
    else j++;
  }
  return pairs;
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
 * The kinds of placeholder a session used (`<NAME_1>` is a NAME) and how many handles of each, in the order the
 * phone first used them. Read from the handles list of the session's latest request, which holds every handle so far.
 * @param {unknown[]} records a session's records as `/api/sessions/<id>` returns them
 * @returns {{ type: string, count: number }[]}
 */
export function handleTypes(records) {
  const counts = new Map();
  for (const h of latestHandles(records)) {
    const type = str(h?.type);
    if (type !== '') counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return [...counts].map(([type, count]) => ({ type, count }));
}

// What on the phone can mask a value (core's HandleSource), in the order the panel's key lists them.
const SOURCES = ['owner', 'model', 'image', 'rule', 'name-run'];

/**
 * What on the phone masked each handle of a session (the owner's saved details, the on-device model, a photo, a
 * rule or a name run) and how many handles each masked. Read from the handles list of the session's latest
 * request; a phone that sends no sources gives an empty map and no counts.
 * @param {unknown[]} records a session's records as `/api/sessions/<id>` returns them
 * @returns {{ byHandle: Map<string, string>, counts: { source: string, count: number }[] }}
 */
export function handleSources(records) {
  const byHandle = new Map();
  for (const h of latestHandles(records)) {
    const source = str(h?.source);
    if (SOURCES.includes(source)) byHandle.set(str(h?.handle), source);
  }
  const counts = SOURCES.map((source) => ({ source, count: [...byHandle.values()].filter((s) => s === source).length }));
  return { byHandle, counts: counts.filter((c) => c.count > 0) };
}

/** The handles list of a session's latest readable request, which holds every handle so far. @param {unknown[]} records */
function latestHandles(records) {
  let handles = [];
  for (const record of records) {
    const { kind, received } = /** @type {{ kind?: unknown, received?: unknown }} */ (record ?? {});
    if (kind !== 'request') continue;
    try {
      const list = JSON.parse(str(received))?.handles;
      if (Array.isArray(list)) handles = list;
    } catch {
      // an unreadable request keeps the list from the one before
    }
  }
  return handles;
}

/**
 * How many steps the phone refused in a session (the sink policy or the user blocked the action). The outcome of a
 * step comes back in the history of the phone's later requests.
 * @param {unknown[]} records a session's records as `/api/sessions/<id>` returns them
 */
export function refusedSteps(records) {
  return historySteps(records, (entry) => entry?.outcome === 'refused').length;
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
 * The steps of a session the owner approved on the phone, in order.
 * @param {unknown[]} records a session's records as `/api/sessions/<id>` returns them
 * @returns {number[]}
 */
export function approvedSteps(records) {
  return historySteps(records, approvedOnPhone);
}

/**
 * The step numbers of the history entries that pass `test`, from every request of a session, in order.
 * @param {unknown[]} records @param {(entry: any) => boolean} test
 * @returns {number[]}
 */
function historySteps(records, test) {
  const steps = new Set();
  for (const record of records) {
    const { kind, received } = /** @type {{ kind?: unknown, received?: unknown }} */ (record ?? {});
    if (kind !== 'request') continue;
    let history;
    try {
      history = JSON.parse(str(received))?.history;
    } catch {
      continue;
    }
    for (const entry of Array.isArray(history) ? history : []) {
      if (test(entry) && typeof entry.step === 'number') steps.add(entry.step);
    }
  }
  return [...steps].sort((a, b) => a - b);
}

/**
 * The phone's note on a step's outcome without the model's thought it repeats at the end ("denied: ... | <thought>"),
 * since the thought is shown under it anyway.
 * @param {string} note
 * @param {string} thought
 */
export function outcomeNote(note, thought) {
  const at = note.lastIndexOf(' | ');
  if (at < 0 || !thought.trim()) return note;
  return note.slice(at + 3).trim() === thought.trim() ? note.slice(0, at) : note;
}

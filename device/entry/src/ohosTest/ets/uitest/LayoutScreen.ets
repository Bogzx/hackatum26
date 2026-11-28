import { NO_PARENT, ObserveError, RawNode, RawScreen } from 'blindfold_core';

// Turns a `uitest dumpLayout` tree (read by UiTest's system server, so it sees every app) into the RawScreen the
// accessibility reader produces: the front app's window only, nodes numbered breadth-first, the same flags.
// Pure: the dump text and the active window come in, nothing is read here.

// The same cap as the accessibility reader: keeps a PlanRequest well under the gateway's size limit.
const MAX_NODES = 400;
const INPUT_ROLES: string[] = ['TextInput', 'TextArea', 'Search', 'SearchField', 'TextField', 'RichEditor'];
// A password field's text comes out of the dump as these characters, never as the value (seen: '***').
const HIDDEN_CHARS = '*•●';
export const OWN_WINDOW = "the agent's own window is in front";

export interface DumpNode {
  attributes: Record<string, string>;
  children?: DumpNode[];
}

export class LayoutRead {
  kind: 'ok' = 'ok';
  screen: RawScreen;
  keys: string[]; // per node id: a key that is the same in every read while the component lives
  keyboardShown: boolean; // the input method's window is listed: it covers the lower part of the app
  // What the source's probe returns while the screen stays as read ('' when the source has no probe).
  fingerprint: string = '';

  constructor(screen: RawScreen, keys: string[], keyboardShown: boolean) {
    this.screen = screen;
    this.keys = keys;
    this.keyboardShown = keyboardShown;
  }
}

export type LayoutResult = LayoutRead | ObserveError;

function failure(code: 'no_window' | 'failed', message: string): ObserveError {
  const e: ObserveError = { kind: 'error', code: code, message: message };
  return e;
}

// "[x1,y1][x2,y2]" -> [x1, y1, x2, y2], or [] when the text is not that.
export function parseBounds(text: string | undefined): number[] {
  if (text === undefined) {
    return [];
  }
  const m = text.match(/^\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]$/);
  if (m === null) {
    return [];
  }
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
}

function isTrue(a: Record<string, string>, key: string): boolean {
  return a[key] === 'true';
}

export function isHidden(text: string): boolean {
  if (text.length === 0) {
    return false;
  }
  for (let i = 0; i < text.length; i++) {
    if (HIDDEN_CHARS.indexOf(text.charAt(i)) < 0) {
      return false;
    }
  }
  return true;
}

// The dump's root lists one child per window, front first: the front app's is its first window (the launcher
// comes before the status bar, both the system's sceneboard; the app before the keyboard).
function frontWindow(windows: DumpNode[], app: string): DumpNode | undefined {
  for (const w of windows) {
    if (w.attributes['bundleName'] === app) {
      return w;
    }
  }
  return undefined;
}

function nodeOf(n: DumpNode, id: number, parent: number): RawNode {
  const a = n.attributes;
  const role = a['type'] ?? '';
  const editable = INPUT_ROLES.indexOf(role) >= 0;
  const text = a['text'] ?? '';
  const flags: string[] = [];
  if (isTrue(a, 'clickable')) {
    flags.push('clickable');
  }
  if (editable) {
    flags.push('editable');
  }
  if (isTrue(a, 'checkable')) {
    flags.push('checkable');
  }
  if (isTrue(a, 'checked')) {
    flags.push('checked');
  }
  // A text field reports itself scrollable (its text scrolls inside it); it is not a list to scroll.
  if (isTrue(a, 'scrollable') && !editable) {
    flags.push('scrollable');
  }
  if (isTrue(a, 'focused')) {
    flags.push('focused');
  }
  if (isTrue(a, 'selected')) {
    flags.push('selected');
  }
  // The dump has no password attribute; a password field shows only hidden characters. An empty one is not
  // recognised here and is classified by its hint and label, where an unknown field asks the owner (sink policy).
  if (editable && isHidden(text)) {
    flags.push('password');
  }
  // As the accessibility reader: a field's text is its value; other nodes fall back to their description.
  const description = a['description'] ?? '';
  const node: RawNode = {
    id: id,
    role: role,
    text: text !== '' || editable ? text : description,
    hint: a['hint'] ?? '',
    bounds: parseBounds(a['bounds']),
    flags: flags,
    parent: parent,
  };
  return node;
}

class Pending {
  node: DumpNode;
  parent: number;

  constructor(node: DumpNode, parent: number) {
    this.node = node;
    this.parent = parent;
  }
}

// `app`: the bundle of the window UiTest reports as active; `keyboard`: the input method's bundle ('' unknown).
export function layoutScreen(dumpText: string, app: string, ownBundle: string, keyboard: string): LayoutResult {
  let root: DumpNode;
  try {
    root = JSON.parse(dumpText) as DumpNode;
  } catch (e) {
    return failure('failed', 'the layout dump is not JSON');
  }
  const windows = root.children ?? [];
  if (app === ownBundle) {
    // The agent never reads or acts on its own window: it holds the Blindfold switch and the step log.
    return failure('no_window', OWN_WINDOW);
  }
  const win = frontWindow(windows, app);
  if (win === undefined) {
    return failure('no_window', `no window of ${app} in the layout`);
  }
  let keyboardShown = false;
  for (const w of windows) {
    keyboardShown = keyboardShown || (keyboard !== '' && w.attributes['bundleName'] === keyboard);
  }
  const nodes: RawNode[] = [];
  const keys: string[] = []; // the dump's accessibilityId
  const queue: Pending[] = [new Pending(win, NO_PARENT)];
  let head = 0;
  while (head < queue.length && nodes.length < MAX_NODES) {
    const item = queue[head];
    head++;
    if (item.parent !== NO_PARENT && item.node.attributes['visible'] === 'false') {
      continue;
    }
    const node = nodeOf(item.node, nodes.length, item.parent);
    nodes.push(node);
    keys.push(item.node.attributes['accessibilityId'] ?? '');
    for (const c of item.node.children ?? []) {
      queue.push(new Pending(c, node.id));
    }
  }
  const screen: RawScreen = { kind: 'ok', app: app, nodes: nodes };
  return new LayoutRead(screen, keys, keyboardShown);
}

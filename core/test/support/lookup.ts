// Turns a full-screen `oniro-app dump layout` JSON (every window, cut on the emulator) into the RawScreen vision's
// per-type UiTest reader produces on the phone (device/entry/src/ohosTest/ets/uitest/DriverLookupSource.ets,
// lookupScreen): only Text, Button, TextInput, TextArea and SearchField components, flat under one root (the
// window), in reading order, Buttons clickable, fields editable (and focused), no containers, images or ids.
// `statusBar`: the Mate's active window spans the screen and its lookups are not scoped to the app, so the status
// bar's texts (clock, battery) come along; on the emulator they don't.
// `buttonKeys`: the reader also reads the id (inspector key) of each Button without text, and names it with core's
// withKeyHints, as the accessibility reader does. One more ~45 ms property read per icon button on the Mate.
import { withKeyHints } from '../../src/keyhints';
import { defaultWords } from '../../src/masker';
import { RawNode, RawScreen } from '../../src/result';
import { Dump } from './dump';

interface FullNode {
  b?: number[];
  type?: string;
  text?: string;
  hint?: string;
  id?: string;
  bundle?: string;
  focus?: boolean;
  children?: FullNode[];
}

export interface LookupOptions {
  statusBar: boolean;
  buttonKeys: boolean;
}

export interface LookupScreen {
  screen: RawScreen;
  ids: Map<string, number>; // dump element id -> node id, for tests to find a node (the reader has no ids)
}

const TEXT_TYPES = ['Text', 'Button'];
const INPUT_TYPES = ['TextInput', 'TextArea', 'SearchField'];
const HIDDEN_CHARS = '*•●';

function isHidden(text: string): boolean {
  return text.length > 0 && [...text].every((c) => HIDDEN_CHARS.includes(c));
}

export function loadLookup(dump: Dump, options: LookupOptions): LookupScreen {
  const w = dump.display.width;
  const h = dump.display.height;
  const px = (b: number[] | undefined): number[] =>
    b === undefined ? [] : [Math.round(b[0] * w), Math.round(b[1] * h), Math.round(b[2] * w), Math.round(b[3] * h)];
  const tree = dump.tree as unknown as FullNode;
  const windows = tree.bundle !== undefined ? [tree] : (tree.children ?? []);
  const front = windows.find((n) => n.focus === true) ?? windows[0];
  const app = front.bundle ?? '';
  const window = options.statusBar ? [0, 0, w, h] : px(front.b);
  const inside = (b: number[]): boolean => b.length === 4 && b[2] > b[0] && b[3] > b[1] && b[0] >= window[0] &&
    b[1] >= window[1] && b[2] <= window[2] && b[3] <= window[3];
  const found: { n: FullNode; bounds: number[] }[] = [];
  const walk = (n: FullNode): void => {
    const bounds = px(n.b);
    if ([...TEXT_TYPES, ...INPUT_TYPES].includes(n.type ?? '') && inside(bounds)) found.push({ n, bounds });
    for (const c of n.children ?? []) walk(c);
  };
  for (const win of options.statusBar ? windows : [front]) walk(win);
  found.sort((a, b) => (a.bounds[1] !== b.bounds[1] ? a.bounds[1] - b.bounds[1] : a.bounds[0] - b.bounds[0]));
  const nodes: RawNode[] = [{ id: 0, role: 'root', text: '', hint: '', bounds: window.slice(), flags: [], parent: -1 }];
  const ids = new Map<string, number>();
  const keys = new Map<number, string>();
  for (const { n, bounds } of found) {
    if (options.buttonKeys && n.type === 'Button' && (n.text ?? '') === '' && n.id) keys.set(nodes.length, n.id);
    const editable = INPUT_TYPES.includes(n.type ?? '');
    const flags: string[] = [];
    if (n.type === 'Button') flags.push('clickable');
    if (editable) {
      flags.push('editable');
      if (n.focus === true) flags.push('focused');
      if (isHidden(n.text ?? '')) flags.push('password');
    }
    if (n.id) ids.set(n.id, nodes.length);
    nodes.push({
      id: nodes.length,
      role: n.type ?? '',
      text: n.text ?? '',
      hint: editable ? (n.hint ?? '') : '',
      bounds,
      flags,
      parent: 0,
    });
  }
  return { screen: { kind: 'ok', app, nodes: withKeyHints(nodes, keys, defaultWords()) }, ids };
}

// An element's pixel bounds in a full dump, by its id or, for an element without one, its type and text ([] when
// there is none): where a tap lands on it.
export function boundsOf(dump: Dump, element: string | { type: string; text: string }): number[] {
  const w = dump.display.width;
  const h = dump.display.height;
  const is = (n: FullNode): boolean =>
    typeof element === 'string' ? n.id === element : n.type === element.type && n.text === element.text;
  const find = (n: FullNode): number[] => {
    if (is(n) && n.b !== undefined) {
      return [Math.round(n.b[0] * w), Math.round(n.b[1] * h), Math.round(n.b[2] * w), Math.round(n.b[3] * h)];
    }
    for (const c of n.children ?? []) {
      const b = find(c);
      if (b.length > 0) return b;
    }
    return [];
  };
  return find(dump.tree as unknown as FullNode);
}

// A raw `uitest dumpLayout` JSON as the Mate gives it (`attributes` with string values, `children`; bounds as
// "[l,t][r,b]" pixels), in the dump shape above: bounds as fractions of the screen, the window's bundle and focus.
interface UitestNode {
  attributes?: Record<string, string>;
  children?: UitestNode[];
}

export function fromUitest(raw: unknown): Dump {
  const root = raw as UitestNode;
  const px = (s: string | undefined): number[] => (s ?? '').match(/-?\d+/g)?.map(Number) ?? [];
  const screen = px(root.attributes?.bounds);
  const [w, h] = [screen[2], screen[3]];
  const convert = (n: UitestNode, top: boolean): FullNode => {
    const a = n.attributes ?? {};
    const b = px(a.bounds);
    const out: FullNode = {};
    if (!top && b.length === 4) out.b = [b[0] / w, b[1] / h, b[2] / w, b[3] / h];
    if (a.type) out.type = a.type;
    if (a.text) out.text = a.text;
    if (a.hint) out.hint = a.hint;
    if (a.id) out.id = a.id;
    if (a.bundleName) out.bundle = a.bundleName;
    if (a.focused === 'true') out.focus = true;
    const kids = (n.children ?? []).map((c) => convert(c, false));
    if (kids.length > 0) out.children = kids;
    return out;
  };
  return { display: { width: w, height: h }, tree: convert(root, true) as unknown as Dump['tree'] };
}

// Turns an `oniro-app dump layout` JSON (test/fixtures, cut from the fixture apps and stock Settings on the
// emulator) into the RawScreen the device's ScreenReader produces: depth-first ids, pixel bounds, contract flags.
import { withKeyHints } from '../../src/keyhints';
import { defaultWords } from '../../src/masker';
import { RawNode, RawScreen } from '../../src/result';

interface DumpNode {
  b?: number[];
  type?: string;
  text?: string;
  hint?: string;
  id?: string;
  bundle?: string;
  click?: boolean;
  longClick?: boolean;
  scroll?: boolean;
  check?: boolean;
  checked?: boolean;
  sel?: boolean;
  children?: DumpNode[];
}

export interface Dump {
  display: { width: number; height: number };
  tree: DumpNode;
}

export interface LoadedScreen {
  screen: RawScreen;
  ids: Map<string, number>; // fixture element id -> node id
}

const INPUTS = ['TextInput', 'TextArea', 'Search'];

// keyHints: icon-only controls get the words of their element id as their hint, as the device's reader gives them
// (core/src/keyhints.ts). Off only for the eval's frozen sets, which were built before that.
export interface LoadOptions {
  keyHints: boolean;
}

export function loadDump(dump: Dump, options: LoadOptions = { keyHints: true }): LoadedScreen {
  const nodes: RawNode[] = [];
  const ids = new Map<string, number>();
  const keys = new Map<number, string>(); // node id -> the element's inspector key, as the device reads it
  const w = dump.display.width;
  const h = dump.display.height;
  const walk = (n: DumpNode, parent: number): void => {
    const id = nodes.length;
    const flags: string[] = [];
    if (n.click) flags.push('clickable');
    if (n.scroll && !INPUTS.includes(n.type ?? '')) flags.push('scrollable');
    if (INPUTS.includes(n.type ?? '')) flags.push('editable');
    // The states the device's screen reader also reports (checkable, checked, selected).
    if (n.check) flags.push('checkable');
    if (n.checked) flags.push('checked');
    if (n.sel) flags.push('selected');
    const b = n.b ?? [0, 0, 0, 0];
    nodes.push({
      id,
      role: n.type ?? '',
      text: n.text ?? '',
      hint: n.hint ?? '',
      bounds: [Math.round(b[0] * w), Math.round(b[1] * h), Math.round(b[2] * w), Math.round(b[3] * h)],
      flags,
      parent,
    });
    if (n.id) {
      ids.set(n.id, id);
      keys.set(id, n.id);
    }
    for (const c of n.children ?? []) walk(c, id);
  };
  walk(dump.tree, -1);
  return { screen: { kind: 'ok', app: dump.tree.bundle ?? '', nodes: options.keyHints ? withKeyHints(nodes, keys, defaultWords()) : nodes }, ids };
}

// A copy of a screen with one more text node appended under the root (e.g. a new chat message).
export function withMessage(loaded: LoadedScreen, text: string, below: string): LoadedScreen {
  const anchor = loaded.screen.nodes[loaded.ids.get(below) ?? 0];
  const id = loaded.screen.nodes.length;
  const node: RawNode = {
    id,
    role: 'Text',
    text,
    hint: '',
    bounds: [anchor.bounds[0], anchor.bounds[3] + 4, anchor.bounds[2], anchor.bounds[3] + 40],
    flags: [],
    parent: anchor.parent,
  };
  const ids = new Map(loaded.ids);
  ids.set('injected', id);
  return { screen: { ...loaded.screen, nodes: [...loaded.screen.nodes, node] }, ids };
}

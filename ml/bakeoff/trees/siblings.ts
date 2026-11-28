// Variation across sibling rows: is the candidate's word the same in the same slot of every row ("Outgoing",
// "Missed": a category label) or does that slot differ row to row (identifier-like)? It describes variation, not
// position, so it holds on a layout never seen. Computed from the tree; on a flat screen (a lookup reader gives no
// tree) from geometry. Words are compared in the encoder's masked view: a hidden word by its shape.

import { RawNode, RawScreen } from '../../../core/src/result';
import { Tok } from '../../model/js/src/encode';

const SAME_COLUMN = 8; // px: x1 and height of two nodes in the same slot of a flat list
const MAX_PEERS = 40;

export interface Peers {
  source: number; // 0 none, 1 same slot under sibling rows, 2 same column and height
  level: number; // how many steps above the node the repeating row is
  nodes: RawNode[];
}

export interface Tree {
  byId: Map<number, RawNode>;
  kids: Map<string, RawNode[]>; // parent id and role -> those children, in node order
  texts: RawNode[];
}

export function tree(raw: RawScreen): Tree {
  const t: Tree = { byId: new Map(), kids: new Map(), texts: [] };
  for (const n of raw.nodes) {
    t.byId.set(n.id, n);
    const k = n.parent + '/' + n.role;
    const list = t.kids.get(k) ?? [];
    list.push(n);
    t.kids.set(k, list);
    if (n.text.trim().length > 0 && n.flags.indexOf('password') < 0) {
      t.texts.push(n);
    }
  }
  return t;
}

// The nodes in n's slot of the sibling rows: the lowest ancestor (a "row", one step or more up) with same-role
// siblings that hold a text node under the same path of (role, ordinal among same-role children).
export function peersOf(n: RawNode, t: Tree): Peers {
  const path: { role: string; at: number }[] = [];
  let row: RawNode = n;
  for (let level = 1; level <= t.byId.size; level++) {
    const parent = t.byId.get(row.parent);
    if (parent === undefined) {
      break;
    }
    const same = t.kids.get(row.parent + '/' + row.role) as RawNode[];
    path.unshift({ role: row.role, at: same.indexOf(row) });
    row = parent;
    if (t.byId.get(row.parent) === undefined) {
      break; // rows need a parent of their own
    }
    const rows = (t.kids.get(row.parent + '/' + row.role) as RawNode[]).filter((r) => r.id !== row.id);
    const found: RawNode[] = [];
    for (const r of rows) {
      let at: RawNode | undefined = r;
      for (const step of path) {
        at = at === undefined ? undefined : (t.kids.get(at.id + '/' + step.role) ?? [])[step.at];
      }
      if (at !== undefined && at.text.trim().length > 0 && at.flags.indexOf('password') < 0) {
        found.push(at);
      }
    }
    if (found.length > 0) {
      return { source: 1, level: level, nodes: found.slice(0, MAX_PEERS) };
    }
  }
  const b = n.bounds;
  if (b.length < 4) {
    return { source: 0, level: 0, nodes: [] };
  }
  const column = t.texts.filter((o) => o.id !== n.id && o.role === n.role && o.bounds.length >= 4 &&
    Math.abs(o.bounds[0] - b[0]) <= SAME_COLUMN &&
    Math.abs(o.bounds[3] - o.bounds[1] - (b[3] - b[1])) <= SAME_COLUMN && o.bounds[1] !== b[1]);
  return { source: column.length > 0 ? 2 : 0, level: 0, nodes: column.slice(0, MAX_PEERS) };
}

export const SIBLING_NAMES = ['sib_source', 'sib_level', 'sib_peers', 'sib_has_word', 'sib_has_word_share',
  'sib_at_pos', 'sib_at_pos_share', 'sib_text_same', 'sib_distinct_share', 'sib_pos_distinct_share',
  'sib_pos_present_share', 'sib_pos_masked_share', 'sib_pos_span_share', 'sib_pos_word_share', 'sib_tokens_diff'];

const share = (a: number, b: number): number => (b > 0 ? Math.round((1000 * a) / b) : -1);

const keyOf = (x: Tok): string => x.kind + ':' + x.value;

// SIBLING_NAMES' values for the candidate at token index ci of node n; own is n's tokens, toksOf any node's.
export function siblingValues(n: RawNode, own: Tok[], ci: number, p: Peers, toksOf: (id: number) => Tok[]): number[] {
  const cand = own[ci];
  const fromEnd = own.length - 1 - ci;
  let hasWord = 0;
  let atPos = 0;
  let textSame = 0;
  let present = 0;
  let masked = 0;
  let span = 0;
  let kept = 0;
  let diff = 0;
  const texts = new Set<string>([n.text]);
  const atKeys = new Set<string>([keyOf(cand)]);
  for (const o of p.nodes) {
    const t = toksOf(o.id);
    texts.add(o.text);
    textSame += o.text === n.text ? 1 : 0;
    diff += Math.abs(t.length - own.length);
    const same = (x: Tok): boolean => x.kind === 'w' && x.value === cand.value;
    hasWord += t.some(same) ? 1 : 0;
    // the same slot of the text: counted from the start, else from the end ("... Missed")
    const a = t[ci];
    const b = t[t.length - 1 - fromEnd];
    atPos += (a !== undefined && same(a)) || (b !== undefined && same(b)) ? 1 : 0;
    if (a !== undefined) {
      present++;
      atKeys.add(keyOf(a));
      masked += a.kind === 'u' ? 1 : 0;
      span += a.kind === 'y' ? 1 : 0;
      kept += a.kind === 'w' ? 1 : 0;
    }
  }
  const k = p.nodes.length;
  return [p.source, p.level, k, hasWord, share(hasWord, k), atPos, share(atPos, k), textSame,
    k > 0 ? share(texts.size, k + 1) : -1, present > 0 ? share(atKeys.size, present + 1) : -1, share(present, k),
    share(masked, present), share(span, present), share(kept, present), k > 0 ? Math.round((10 * diff) / k) : -1];
}

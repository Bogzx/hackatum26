// The candidates of a raw screen: every allow-listed word outside rule spans in a node's text, with the context
// pii-encode-v2 reads. The reference for core's candidate extraction (ml/model/ENCODING.md, "Candidates").

import { classifyField, fieldLabel, isInputNode } from '../../../../core/src/fieldkind';
import { CommonWords } from '../../../../core/src/masker';
import { RawNode, RawScreen } from '../../../../core/src/result';
import { PiiCandidateV2, tokenize } from './encode';

const NEIGHBOURS_EACH_SIDE = 2;

export function screenCandidates(raw: RawScreen, words: CommonWords): PiiCandidateV2[] {
  const byId = new Map<number, RawNode>();
  for (const n of raw.nodes) {
    byId.set(n.id, n);
  }
  const texts: RawNode[] = raw.nodes.filter((n: RawNode) => n.text.trim().length > 0);
  const out: PiiCandidateV2[] = [];
  let id = 0;
  for (const n of raw.nodes) {
    if (n.text.trim().length === 0 || n.flags.indexOf('password') >= 0) {
      continue;
    }
    const parent = byId.get(n.parent);
    const input = isInputNode(n);
    const label = input ? fieldLabel(n, raw) : '';
    const kind = input ? classifyField(n, raw) : '';
    const neighbours = neighboursOf(n, texts, byId);
    for (const t of tokenize(n.text, words)) {
      if (t.kind !== 'w') {
        continue;
      }
      out.push({
        id: id,
        text: n.text.substring(t.start, t.end),
        nodeText: n.text,
        start: t.start,
        role: n.role,
        label: label,
        neighbours: neighbours,
        flags: n.flags.slice(),
        parentRole: parent === undefined ? '' : parent.role,
        parentFlags: parent === undefined ? [] : parent.flags.slice(),
        fieldKind: kind,
      });
      id++;
    }
  }
  return out;
}

// The texts of the two text nodes before and the two after, in tree order, leaving out the node's ancestors and
// descendants (a container's text repeats its children's).
function neighboursOf(n: RawNode, texts: RawNode[], byId: Map<number, RawNode>): string[] {
  const others: RawNode[] = texts.filter((o: RawNode) =>
    o.id === n.id || (!isAncestor(o.id, n, byId) && !isAncestor(n.id, o, byId)));
  const at = others.findIndex((o: RawNode) => o.id === n.id);
  const out: string[] = [];
  const lo = Math.max(0, at - NEIGHBOURS_EACH_SIDE);
  const hi = Math.min(others.length, at + NEIGHBOURS_EACH_SIDE + 1);
  for (let i = lo; i < hi; i++) {
    if (i !== at) {
      out.push(others[i].text);
    }
  }
  return out;
}

function isAncestor(ancestor: number, node: RawNode, byId: Map<number, RawNode>): boolean {
  let p = node.parent;
  for (let hops = 0; hops < byId.size && p >= 0; hops++) {
    if (p === ancestor) {
      return true;
    }
    const next = byId.get(p);
    p = next === undefined ? -1 : next.parent;
  }
  return false;
}

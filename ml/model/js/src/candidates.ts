// The candidates of a raw screen: every allow-listed word outside rule spans in a node's text, with the context
// pii-encode-v2 reads. The reference for core's candidate extraction (ml/model/ENCODING.md, "Candidates").

import { classifyField, fieldLabel, isInputNode } from '../../../../core/src/fieldkind';
import { CommonWords } from '../../../../core/src/masker';
import { candidateSet, CandidateSet, controlLabels } from '../../../../core/src/pii-encode';
import { PiiCandidate } from '../../../../core/src/ports';
import { RawNode, RawScreen } from '../../../../core/src/result';
import { findSpans } from '../../../../core/src/rules/index';
import { PiiCandidateV2, ScreenGist, tokenize } from './encode';

const NEIGHBOURS_EACH_SIDE = 2;
// Rule types for the screen gist, most telling first; the encoder keeps the first two present.
export const GIST_ORDER: string[] = ['IBAN', 'CARD', 'AMOUNT', 'PHONE', 'EMAIL', 'DATE', 'URL', 'NUM'];

// The screen's title and the rule types on it. Title: the topmost text node (by bounds y1, then x1; tree order
// when any node has no bounds) that is not clickable, editable or a button and has no clickable ancestor.
export function screenGist(raw: RawScreen): ScreenGist {
  const byId = new Map<number, RawNode>();
  for (const n of raw.nodes) {
    byId.set(n.id, n);
  }
  const titles: RawNode[] = raw.nodes.filter((n: RawNode) => n.text.trim().length > 0 &&
    n.flags.indexOf('clickable') < 0 && n.flags.indexOf('editable') < 0 && n.flags.indexOf('password') < 0 &&
    n.role.toLowerCase() !== 'button' && !clickableAncestor(n, byId));
  const positioned = raw.nodes.every((n: RawNode) => n.bounds.length >= 4);
  let title = '';
  let best: RawNode | undefined = undefined;
  for (const n of titles) {
    if (best === undefined) {
      best = n;
    } else if (positioned && (n.bounds[1] < best.bounds[1] ||
      (n.bounds[1] === best.bounds[1] && n.bounds[0] < best.bounds[0]))) {
      best = n;
    }
  }
  if (best !== undefined) {
    title = best.text;
  }
  const present = new Set<string>();
  for (const n of raw.nodes) {
    if (n.flags.indexOf('password') < 0) {
      for (const s of findSpans(n.text)) {
        present.add(s.type);
      }
    }
  }
  return { title: title, types: GIST_ORDER.filter((t: string) => present.has(t)) };
}

function clickableAncestor(n: RawNode, byId: Map<number, RawNode>): boolean {
  let p = n.parent;
  for (let hops = 0; hops < byId.size && p >= 0; hops++) {
    const node = byId.get(p);
    if (node === undefined) {
      return false;
    }
    if (node.flags.indexOf('clickable') >= 0) {
      return true;
    }
    p = node.parent;
  }
  return false;
}

export interface NodeCandidate {
  node: number; // the RawNode id the word is in
  candidate: PiiCandidateV2;
}

export function screenCandidates(raw: RawScreen, words: CommonWords): PiiCandidateV2[] {
  return nodeCandidates(raw, words).map((x: NodeCandidate) => x.candidate);
}

export interface AskedCandidate {
  node: number; // the RawNode id the word is in
  candidate: PiiCandidate;
}

// The candidates the phone asks the detector about, taken the way core's agent takes them (personalWords): core's
// candidateSet, at most MAX_CANDIDATES per screen counted before control labels are dropped, then no control label.
// Training, dev and the gate's prediction files all use these, so the model sees exactly the phone's population.
export function askedCandidates(raw: RawScreen, words: CommonWords): AskedCandidate[] {
  const set: CandidateSet = candidateSet(raw, words);
  const labels = controlLabels(raw);
  const out: AskedCandidate[] = [];
  for (let i = 0; i < set.candidates.length; i++) {
    if (!labels.has(set.nodes[i])) {
      out.push({ node: set.nodes[i], candidate: set.candidates[i] });
    }
  }
  return out;
}

export function nodeCandidates(raw: RawScreen, words: CommonWords): NodeCandidate[] {
  const byId = new Map<number, RawNode>();
  for (const n of raw.nodes) {
    byId.set(n.id, n);
  }
  const texts: RawNode[] = raw.nodes.filter((n: RawNode) => n.text.trim().length > 0);
  const out: NodeCandidate[] = [];
  const gist = screenGist(raw);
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
      out.push({ node: n.id, candidate: {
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
        gist: gist,
      } });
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

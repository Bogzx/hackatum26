// R0, the bar for the model: five hand-written context rules over the words the floor lets through (SYNTHESIS
// §3). Each rule only adds words to mask. Rules, as fixed before any scoring:
// 1. a Capitalised allow-listed word next to a Capitalised floor-masked word (only run joiners between) joins it;
// 2. every word of an input whose field kind is `name`;
// 3. a run of Capitalised words right after a cue word or title, or right before/after an amount or IBAN, in a
//    node that is not a control (no `clickable` flag, role not button);
// 4. Capitalised words of a node whose slot siblings (same position and role in the other children of the
//    grandparent, e.g. the title of every contact row) hold a Capitalised masked word in >= 50% of cases;
// 5. a Capitalised word on the given-name/surname list (Faker's locale lists) that is not first in its node or
//    after a sentence end.

import { classifyField, isInputNode } from '../../../../core/src/fieldkind';
import { CommonWords } from '../../../../core/src/masker';
import { RawNode, RawScreen } from '../../../../core/src/result';
import { tokenize, Tok } from './encode';

const JOINERS = " -'’ ";
const CUES: string[] = ['to', 'from', 'dear', 'mr', 'mrs', 'an', 'für', 'herr', 'frau', 'dla', 'pan', 'pani'];
const SENTENCE_END = '.!?';

export type RuleHits = Map<number, number[][]>; // node id -> [start, end) UTF-16 ranges

function isCap(text: string, t: Tok): boolean {
  const ch = text.charAt(t.start);
  return ch !== ch.toLowerCase();
}

function maskedCap(t: Tok): boolean {
  return t.kind === 'u' && t.value.charAt(0) === 'X';
}

function joined(text: string, a: Tok, b: Tok): boolean {
  for (let i = a.end; i < b.start; i++) {
    if (JOINERS.indexOf(text.charAt(i)) < 0) {
      return false;
    }
  }
  return true;
}

function isControl(n: RawNode): boolean {
  return n.flags.indexOf('clickable') >= 0 || n.role.toLowerCase() === 'button';
}

function sentenceInitial(text: string, toks: Tok[], i: number): boolean {
  if (i === 0) {
    return true;
  }
  let k = toks[i].start - 1;
  while (k >= 0 && text.charAt(k).trim().length === 0) {
    k--;
  }
  return k < 0 || SENTENCE_END.indexOf(text.charAt(k)) >= 0;
}

function nodeHits(n: RawNode, toks: Tok[], kind: string, names: Set<string>, slotMasked: boolean): boolean[] {
  const text = n.text;
  const hit: boolean[] = toks.map(() => false);
  const cand = (i: number): boolean => toks[i].kind === 'w' && isCap(text, toks[i]);
  // rule 2
  if (kind === 'name') {
    for (let i = 0; i < toks.length; i++) {
      hit[i] = toks[i].kind === 'w';
    }
  }
  // rule 1
  for (let i = 0; i < toks.length; i++) {
    const prev = i > 0 && joined(text, toks[i - 1], toks[i]) && maskedCap(toks[i - 1]);
    const next = i + 1 < toks.length && joined(text, toks[i], toks[i + 1]) && maskedCap(toks[i + 1]);
    if (cand(i) && (prev || next)) {
      hit[i] = true;
    }
  }
  // rule 3
  if (!isControl(n)) {
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      const cue = t.kind === 'w' && CUES.indexOf(t.value) >= 0;
      const money = t.kind === 'y' && (t.value === 'AMOUNT' || t.value === 'IBAN');
      if (cue || money) {
        for (let j = i + 1; j < toks.length && cand(j) && joined(text, toks[j - 1], toks[j]); j++) {
          hit[j] = true;
        }
      }
      if (money) {
        for (let j = i - 1; j >= 0 && cand(j) && joined(text, toks[j], toks[j + 1]); j--) {
          hit[j] = true;
        }
      }
    }
  }
  // rule 4
  if (slotMasked) {
    for (let i = 0; i < toks.length; i++) {
      if (cand(i)) {
        hit[i] = true;
      }
    }
  }
  // rule 5
  for (let i = 0; i < toks.length; i++) {
    if (cand(i) && names.has(toks[i].value) && !sentenceInitial(text, toks, i)) {
      hit[i] = true;
    }
  }
  return hit;
}

// For each node, whether >= 50% of its slot siblings with text hold a Capitalised masked word (rule 4).
function slotMaskedNodes(raw: RawScreen, toks: Map<number, Tok[]>): Set<number> {
  const children = new Map<number, RawNode[]>();
  for (const n of raw.nodes) {
    const list = children.get(n.parent);
    if (list === undefined) {
      children.set(n.parent, [n]);
    } else {
      list.push(n);
    }
  }
  const parentOf = new Map<number, number>();
  for (const n of raw.nodes) {
    parentOf.set(n.id, n.parent);
  }
  const out = new Set<number>();
  for (const n of raw.nodes) {
    const p = n.parent;
    const g = parentOf.get(p);
    if (p < 0 || g === undefined || g < 0) {
      continue;
    }
    const idx = (children.get(p) ?? []).indexOf(n);
    let withText = 0;
    let masked = 0;
    for (const uncle of children.get(g) ?? []) {
      if (uncle.id === p) {
        continue;
      }
      const s = (children.get(uncle.id) ?? [])[idx];
      if (s === undefined || s.role !== n.role || s.text.trim().length === 0) {
        continue;
      }
      withText++;
      if ((toks.get(s.id) ?? []).some((t: Tok) => maskedCap(t))) {
        masked++;
      }
    }
    if (withText > 0 && masked * 2 >= withText) {
      out.add(n.id);
    }
  }
  return out;
}

export function r0Screen(raw: RawScreen, words: CommonWords, names: Set<string>): RuleHits {
  const toks = new Map<number, Tok[]>();
  for (const n of raw.nodes) {
    toks.set(n.id, n.flags.indexOf('password') >= 0 ? [] : tokenize(n.text, words));
  }
  const slots = slotMaskedNodes(raw, toks);
  const out: RuleHits = new Map<number, number[][]>();
  for (const n of raw.nodes) {
    const t = toks.get(n.id) ?? [];
    const kind = isInputNode(n) ? classifyField(n, raw) : '';
    const hit = nodeHits(n, t, kind, names, slots.has(n.id));
    const ranges: number[][] = [];
    for (let i = 0; i < t.length; i++) {
      if (hit[i]) {
        ranges.push([t[i].start, t[i].end]);
      }
    }
    out.set(n.id, ranges);
  }
  return out;
}

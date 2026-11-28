// The B8 measurement on realdev (labelled) and train-real (unlabelled): for every word on a scored node, does it
// come back on other screens of the same app, and what would a "recurs => harmless" rule do to leaks and to the
// harmless words hidden at the floor's budget.
import { CommonWords, defaultWords } from '../../../core/src/masker';
import { candidateSet, controlLabels } from '../../../core/src/pii-encode';
import type { RawScreen } from '../../../core/src/result';
import { floorHidden } from '../testset/floor';
import { runFloor, type TestSet } from '../testset/load';
import { atBudget, type Hidden, type Operating, type Score, scoreNodes, type System, utf16Offsets, words } from '../testset/score';
import type { Prediction, TestNode } from '../testset/types';
import { indexScreen, normText, occurrences, type Occurrence, recurrence, type Rule, RULES, rng, sample, type ScreenIndex, wordKey } from './recur';

// What the floor does with a word: a candidate it sends to the detector, a word it hides itself, or neither
// (a control label, or past the candidate cap).
export type WordKind = 'cand' | 'floor' | 'other';

export interface WordRec {
  node: string; // "<screen>:<node>"
  screen: string;
  app: string;
  start: number; // UTF-16, end exclusive
  end: number;
  word: string; // as on the screen
  key: string;
  occ: Occurrence;
  kind: WordKind;
  letters: boolean; // letters only (no digit), the only words the memory may un-hide
  value: string; // the gold value it is part of, '' for a harmless word
  type: string;
}

export interface Pools {
  other: Map<string, ScreenIndex[]>; // same app, another dump (realdev or train-real)
  variant: Map<string, ScreenIndex[]>; // the same dump with other values (realdev variants)
  distinct: Map<string, ScreenIndex[]>; // `other` without the screens that look like the target (sameScreen)
}

const SAME_SCREEN = 0.5;

// Two screens are the same screen seen again when their sets of texts overlap by half or more (Jaccard), the
// threshold the sets were deduplicated with. A memory that counts a revisit lets a contact's name on a detail page
// vouch for itself.
export function sameScreen(a: RawScreen, b: RawScreen): boolean {
  const t = (r: RawScreen): Set<string> => new Set(r.nodes.map((n) => normText(n.text)).filter((x) => x !== ''));
  const x = t(a);
  const y = t(b);
  const both = [...x].filter((v) => y.has(v)).length;
  return both / Math.max(1, x.size + y.size - both) >= SAME_SCREEN;
}

export interface Screenish {
  screen: string;
  from: string;
  raw: RawScreen;
}

// Every word of every scored node, with what the floor does with it and its gold label.
export function wordRecords(set: TestSet, floor: Hidden, list: CommonWords = defaultWords()): WordRec[] {
  const out: WordRec[] = [];
  for (const s of set.screens) {
    const cs = candidateSet(s.raw, list);
    const labels = controlLabels(s.raw);
    const occ = occurrences(s.raw);
    for (const n of set.nodes.filter((x) => x.screen === s.screen)) {
      const cands = cs.candidates.filter((_, i) => cs.nodes[i] === n.node && !labels.has(n.node));
      const h = floor(n);
      const o = occ.get(n.node);
      if (o === undefined) continue;
      for (const [a, b] of words(n.text)) {
        const gold = n.spans.find((g) => a < g.end && b > g.start);
        const cand = cands.some((c) => a < c.start + c.text.length && b > c.start);
        const hid = h.slice(a, b).some((x) => x);
        out.push({
          node: n.id,
          screen: s.screen,
          app: n.app,
          start: a,
          end: b,
          word: n.text.slice(a, b),
          key: wordKey(n.text, a, b),
          occ: o,
          kind: cand ? 'cand' : hid ? 'floor' : 'other',
          letters: /^\p{L}+$/u.test(n.text.slice(a, b)),
          value: gold?.value ?? '',
          type: gold?.type ?? '',
        });
      }
    }
  }
  return out;
}

// History pools for each realdev screen: the same app's screens from other dumps (realdev and train-real), and
// separately the other variants of its own dump.
export function pools(dev: Screenish[], train: Screenish[]): Pools {
  const idx = new Map<string, ScreenIndex>();
  for (const s of [...dev, ...train]) idx.set(`${s.screen}@${s.from}`, indexScreen(s.raw));
  const other = new Map<string, ScreenIndex[]>();
  const variant = new Map<string, ScreenIndex[]>();
  const distinct = new Map<string, ScreenIndex[]>();
  for (const s of dev) {
    const o: ScreenIndex[] = [];
    const v: ScreenIndex[] = [];
    const d: ScreenIndex[] = [];
    const others = [...dev.filter((p) => p.screen !== s.screen), ...train].filter((p) => p.raw.app === s.raw.app);
    for (const p of others) {
      const i = idx.get(`${p.screen}@${p.from}`) as ScreenIndex;
      if (dev.includes(p) && p.from === s.from) {
        v.push(i);
        continue;
      }
      o.push(i);
      if (!sameScreen(s.raw, p.raw)) d.push(i);
    }
    other.set(s.screen, o);
    variant.set(s.screen, v);
    distinct.set(s.screen, d);
  }
  return { other, variant, distinct };
}

// Per word: on how many history screens it recurs under each rule.
export type Recur = Record<Rule, number>[];

export function recurAll(recs: WordRec[], history: Map<string, ScreenIndex[]>): Recur {
  return recs.map((r) => recurrence(r.key, r.occ, history.get(r.screen) ?? []));
}

// One history per screen: k screens drawn from its pool (all of it if it has k or fewer).
export function drawHistory(pool: Map<string, ScreenIndex[]>, k: number, seed: number): Map<string, ScreenIndex[]> {
  const next = rng(seed);
  const out = new Map<string, ScreenIndex[]>();
  for (const [screen, p] of [...pool.entries()].sort(([a], [b]) => a.localeCompare(b))) out.set(screen, sample(p, k, next));
  return out;
}

export interface Rates {
  harmless: number; // candidate words that are harmless
  harmlessRecur: number;
  private: number; // candidate words inside a private value
  privateRecur: number;
  floorHarmless: number; // letter-only words the floor hides that are harmless
  floorHarmlessRecur: number;
  floorPrivate: number;
  floorPrivateRecur: number;
}

export function rates(recs: WordRec[], recur: Recur, rule: Rule): Rates {
  const r: Rates = { harmless: 0, harmlessRecur: 0, private: 0, privateRecur: 0, floorHarmless: 0, floorHarmlessRecur: 0, floorPrivate: 0, floorPrivateRecur: 0 };
  recs.forEach((w, i) => {
    const hit = recur[i][rule] > 0;
    const priv = w.value !== '';
    if (w.kind === 'cand') {
      if (priv) {
        r.private++;
        if (hit) r.privateRecur++;
      } else {
        r.harmless++;
        if (hit) r.harmlessRecur++;
      }
    } else if (w.kind === 'floor' && w.letters) {
      if (priv) {
        r.floorPrivate++;
        if (hit) r.floorPrivateRecur++;
      } else {
        r.floorHarmless++;
        if (hit) r.floorHarmlessRecur++;
      }
    }
  });
  return r;
}

type Marks = Map<string, [number, number][]>;

function marks(recs: WordRec[], keep: (w: WordRec, i: number) => boolean): Marks {
  const out: Marks = new Map();
  recs.forEach((w, i) => {
    if (!keep(w, i)) return;
    const l = out.get(w.node) ?? [];
    l.push([w.start, w.end]);
    out.set(w.node, l);
  });
  return out;
}

function withMarks(base: Hidden, m: Marks, to: boolean): Hidden {
  return (n: TestNode) => {
    const h = base(n).slice();
    for (const [a, b] of m.get(n.id) ?? []) for (let k = a; k < b; k++) h[k] = to;
    return h;
  };
}

// A detector's spans, minus those that touch a word the memory calls chrome.
function vetoPredictions(preds: Map<string, Prediction>, nodes: Map<string, TestNode>, veto: Marks): Map<string, Prediction> {
  const out = new Map<string, Prediction>();
  for (const [id, p] of preds) {
    const n = nodes.get(id);
    const v = veto.get(id) ?? [];
    if (n === undefined || v.length === 0) {
      out.set(id, p);
      continue;
    }
    const off = utf16Offsets(n.text);
    const at = (cp: number): number => off[Math.max(0, Math.min(cp, off.length - 1))];
    out.set(id, { id, spans: p.spans.filter((s) => !v.some(([a, b]) => at(s.start) < b && at(s.end) > a)) });
  }
  return out;
}

export interface Systems {
  hideAll: Score; // floor + every candidate hidden
  hideAllVeto: Score; // floor + every candidate hidden unless it recurs
  unhide: Score; // floor, minus the letter-only words it hides that recur
  model?: Operating; // floor + detector at the floor's budget
  modelVeto?: Operating; // floor + detector minus recurring candidates, at the floor's budget
  modelVetoUnhide?: Operating; // the same on top of the un-hiding floor, at the floor's budget
}

export function systems(
  set: TestSet,
  floor: Hidden,
  recs: WordRec[],
  recur: Recur,
  rule: Rule,
  budget: number,
  model?: Map<string, Prediction>,
): Systems {
  const hit = (i: number): boolean => recur[i][rule] > 0;
  const allCands = marks(recs, (w) => w.kind === 'cand');
  const newCands = marks(recs, (w, i) => w.kind === 'cand' && !hit(i));
  const veto = marks(recs, (w, i) => w.kind === 'cand' && hit(i));
  const unhideMarks = marks(recs, (w, i) => w.kind === 'floor' && w.letters && hit(i));
  const unhidden = withMarks(floor, unhideMarks, false);
  const out: Systems = {
    hideAll: scoreNodes(set.nodes, withMarks(floor, allCands, true)),
    hideAllVeto: scoreNodes(set.nodes, withMarks(floor, newCands, true)),
    unhide: scoreNodes(set.nodes, unhidden),
  };
  if (model !== undefined) {
    const byId = new Map(set.nodes.map((n) => [n.id, n]));
    const plain: System = { name: 'model', withFloor: true, predictions: model };
    const vetoed: System = { name: 'model-veto', withFloor: true, predictions: vetoPredictions(model, byId, veto) };
    out.model = atBudget(set.nodes, plain, floor, budget);
    out.modelVeto = atBudget(set.nodes, vetoed, floor, budget);
    out.modelVetoUnhide = atBudget(set.nodes, vetoed, unhidden, budget);
  }
  return out;
}

export interface RawWord {
  node: number;
  start: number;
  end: number;
  word: string;
  key: string;
  occ: Occurrence;
  kind: WordKind;
}

// Every word of a whole screen with what the floor does with it (no labels: for the unedited dumps).
export function rawWords(raw: RawScreen, list: CommonWords = defaultWords()): RawWord[] {
  const cs = candidateSet(raw, list);
  const labels = controlLabels(raw);
  const occ = occurrences(raw);
  const hidden = floorHidden(raw);
  const out: RawWord[] = [];
  for (const n of raw.nodes) {
    const o = occ.get(n.id);
    const h = hidden.get(n.id);
    if (o === undefined) continue;
    const cands = labels.has(n.id) ? [] : cs.candidates.filter((_, i) => cs.nodes[i] === n.id);
    for (const [a, b] of words(n.text)) {
      const cand = cands.some((c) => a < c.start + c.text.length && b > c.start);
      const hid = h !== undefined && h.kind === 'ok' && h.hidden.slice(a, b).some((x) => x);
      out.push({ node: n.id, start: a, end: b, word: n.text.slice(a, b), key: wordKey(n.text, a, b), occ: o, kind: cand ? 'cand' : hid ? 'floor' : 'other' });
    }
  }
  return out;
}

export function floorOf(set: TestSet): Hidden {
  const f = runFloor(set);
  if (f.kind !== 'ok') throw new Error(`floor misaligned on ${f.ids.join(', ')}`);
  return f.hidden;
}

export { RULES };

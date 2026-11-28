// Scores a masking system on the test set: private values leaked and harmless words hidden. A value leaks when
// any of its letters or digits stays visible; a harmless word (a run of letters or digits outside every private
// value) counts as hidden when any of its characters is hidden.
import { clockFree } from './clock';
import { isWordChar } from './markup';
import { GOLD_TYPES, type GoldType, type Prediction, type TestNode } from './types';

export interface Leak {
  id: string;
  value: string;
  type: string;
  clockOnly: boolean; // only a clock time of a DATE value shows (clock.ts); its date part, if any, is hidden
}

export interface Tally {
  of: number;
  leaked: number;
}

export interface Score {
  values: number;
  leaked: number;
  leaks: Leak[];
  nodesPersonal: number;
  nodesLeaked: number;
  harmless: number;
  harmlessHidden: number;
  byType: Record<string, Tally>;
  wordNames: Tally; // the common-word-name slice
  // Values once each DATE value's clock times are cut out (clock.ts): a value that was a clock time only drops out,
  // and a date-time leaks only when its date shows. Harmless words are counted as above.
  clockFree: Tally;
}

// A subset of gold types reported next to all values (`--types`). `free-text` names the types no pattern rule
// finds, the only fair subset for a detector of free text (79 of the 179 values).
export const FREE_TEXT: GoldType[] = ['NAME', 'ORG', 'ID', 'ADDRESS', 'SECRET', 'SENSITIVE'];

export interface Subset {
  label: string;
  types: GoldType[];
}

export type SubsetResult = { kind: 'ok'; subset: Subset } | { kind: 'invalid'; reason: string };

// `free-text`, or a comma-separated list of gold types ("NAME,ORG").
export function parseSubset(arg: string): SubsetResult {
  if (arg === 'free-text') return { kind: 'ok', subset: { label: 'free-text', types: FREE_TEXT } };
  const types = arg.split(',').map((t) => t.trim());
  const bad = types.filter((t) => !(GOLD_TYPES as readonly string[]).includes(t));
  if (types.length === 0 || bad.length > 0) {
    return { kind: 'invalid', reason: `--types: unknown type ${bad.join(', ') || '(none)'}; use free-text or ${GOLD_TYPES.join(',')}` };
  }
  return { kind: 'ok', subset: { label: types.join(','), types: types as GoldType[] } };
}

// Values of the subset's types and how many leaked.
export function subsetTally(s: Score, subset: Subset): Tally {
  const t: Tally = { of: 0, leaked: 0 };
  for (const type of subset.types) {
    t.of += s.byType[type]?.of ?? 0;
    t.leaked += s.byType[type]?.leaked ?? 0;
  }
  return t;
}

// Hidden UTF-16 positions per node id.
export type Hidden = (node: TestNode) => boolean[];

export function words(text: string): [number, number][] {
  const out: [number, number][] = [];
  let i = 0;
  while (i < text.length) {
    if (!isWordChar(text.charAt(i))) {
      i++;
      continue;
    }
    let j = i;
    while (j < text.length && isWordChar(text.charAt(j))) j++;
    out.push([i, j]);
    i = j;
  }
  return out;
}

export function scoreNodes(nodes: TestNode[], hidden: Hidden): Score {
  const s: Score = {
    values: 0,
    leaked: 0,
    leaks: [],
    nodesPersonal: 0,
    nodesLeaked: 0,
    harmless: 0,
    harmlessHidden: 0,
    byType: {},
    wordNames: { of: 0, leaked: 0 },
    clockFree: { of: 0, leaked: 0 },
  };
  const shows = (n: TestNode, h: boolean[], a: number, b: number): boolean => {
    for (let k = a; k < b; k++) if (isWordChar(n.text.charAt(k)) && !h[k]) return true;
    return false;
  };
  for (const n of nodes) {
    const h = hidden(n);
    let nodeLeaked = false;
    for (const g of n.spans) {
      const leaked = shows(n, h, g.start, g.end);
      const parts = g.type === 'DATE' ? clockFree(n.text, g.start, g.end) : [[g.start, g.end]];
      const dateShows = parts.some(([a, b]) => shows(n, h, a, b));
      if (parts.length > 0) {
        s.clockFree.of++;
        if (dateShows) s.clockFree.leaked++;
      }
      const t = (s.byType[g.type] ??= { of: 0, leaked: 0 });
      t.of++;
      s.values++;
      if (g.wordName) s.wordNames.of++;
      if (leaked) {
        t.leaked++;
        s.leaked++;
        if (g.wordName) s.wordNames.leaked++;
        s.leaks.push({ id: n.id, value: g.value, type: g.type, clockOnly: !dateShows });
        nodeLeaked = true;
      }
    }
    if (n.spans.length > 0) s.nodesPersonal++;
    if (nodeLeaked) s.nodesLeaked++;
    for (const [a, b] of words(n.text)) {
      if (n.spans.some((g) => a < g.end && b > g.start)) continue;
      s.harmless++;
      let any = false;
      for (let k = a; k < b; k++) if (h[k]) any = true;
      if (any) s.harmlessHidden++;
    }
  }
  return s;
}

// Code-point offsets (the prediction files') to UTF-16 offsets (the node text's).
export function utf16Offsets(text: string): number[] {
  const out: number[] = [];
  let u = 0;
  for (const ch of text) {
    out.push(u);
    u += ch.length;
  }
  out.push(u);
  return out;
}

export interface System {
  name: string;
  withFloor: boolean; // product mode: the floor's hiding plus the model's
  predictions: Map<string, Prediction>;
}

// What a system hides at threshold t: its spans scoring at least t, plus the floor's when it runs on the floor.
export function systemHidden(system: System | undefined, floor: Hidden, t: number): Hidden {
  return (n) => {
    const h = system === undefined || system.withFloor ? floor(n).slice() : new Array<boolean>(n.text.length).fill(false);
    const p = system?.predictions.get(n.id);
    if (p === undefined) return h;
    const off = utf16Offsets(n.text);
    for (const sp of p.spans) {
      if (sp.score < t) continue;
      const a = off[Math.max(0, Math.min(sp.start, off.length - 1))];
      const b = off[Math.max(0, Math.min(sp.end, off.length - 1))];
      for (let k = a; k < b; k++) h[k] = true;
    }
    return h;
  };
}

// A matched over-masking point, or none: even the system's least hiding (none of its own spans; on the floor, the
// floor alone) is over the budget. `score` is then that least hiding, for reference.
export type Operating =
  | { kind: 'ok'; threshold: number; score: Score } // threshold Infinity: the system hides nothing of its own
  | { kind: 'over_budget'; score: Score };

// A threshold as the scorers print it: full precision, so passing it back as --threshold gives the same point.
export function thresholdText(t: number): string {
  return t === Infinity ? 'none' : String(t);
}

// Every threshold where the system's hiding changes, strictest first (Infinity: none of its spans).
export function thresholds(system: System): number[] {
  const set = new Set<number>();
  for (const p of system.predictions.values()) for (const sp of p.spans) set.add(sp.score);
  return [Infinity, ...[...set].sort((a, b) => b - a)];
}

// Matched over-masking: the lowest threshold (the most hiding) at which the system hides at most `budget`
// harmless words. Hiding only grows as the threshold falls, so this is where it catches the most values within
// the budget.
export function atBudget(nodes: TestNode[], system: System, floor: Hidden, budget: number): Operating {
  let best: Operating | undefined = undefined;
  for (const t of thresholds(system)) {
    const score = scoreNodes(nodes, systemHidden(system, floor, t));
    if (score.harmlessHidden > budget) break;
    best = { kind: 'ok', threshold: t, score };
  }
  return best ?? { kind: 'over_budget', score: scoreNodes(nodes, systemHidden(system, floor, Infinity)) };
}

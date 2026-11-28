// Scores a masking system on the test set: private values leaked and harmless words hidden. A value leaks when
// any of its letters or digits stays visible; a harmless word (a run of letters or digits outside every private
// value) counts as hidden when any of its characters is hidden.
import { isWordChar } from './markup';
import type { Prediction, TestNode } from './types';

export interface Leak {
  id: string;
  value: string;
  type: string;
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
  };
  for (const n of nodes) {
    const h = hidden(n);
    let nodeLeaked = false;
    for (const g of n.spans) {
      let leaked = false;
      for (let k = g.start; k < g.end; k++) {
        if (isWordChar(n.text.charAt(k)) && !h[k]) leaked = true;
      }
      const t = (s.byType[g.type] ??= { of: 0, leaked: 0 });
      t.of++;
      s.values++;
      if (g.wordName) s.wordNames.of++;
      if (leaked) {
        t.leaked++;
        s.leaked++;
        if (g.wordName) s.wordNames.leaked++;
        s.leaks.push({ id: n.id, value: g.value, type: g.type });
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

export interface Operating {
  threshold: number; // Infinity: the system hides nothing of its own
  score: Score;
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
    best = { threshold: t, score };
  }
  return best ?? { threshold: Infinity, score: scoreNodes(nodes, systemHidden(system, floor, Infinity)) };
}

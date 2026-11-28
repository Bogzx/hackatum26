// Scoring on the pairs set. Each member gets an instance score: the lowest, over S's letters and digits, of the
// highest score of a span that covers the character (0 when none does; 1 where the floor hides it, in floor +
// model mode). Pairwise accuracy is the share of pairs whose private member scores higher than the harmless
// one, a tie counting 0.5, so a system that sees only the node text scores exactly 50% on `node` pairs.
// Accuracy at a threshold counts a pair right when the private member's S is fully hidden and the harmless
// member's S not at all. Both come with a 95% bootstrap interval over pairs.
import { isWordChar } from '../testset/markup';
import { type Hidden, type System, systemHidden, utf16Offsets } from '../testset/score';
import type { PairNode, PairType } from './build';
import { type Range, RANGES } from './slots';

// The instance score of S in the node (above). `floorHidden` is the floor's hiding in floor + model mode.
export function instanceScore(n: PairNode, system: System | undefined, floorHidden: boolean[] | undefined): number {
  const best = new Array<number>(n.text.length).fill(0);
  if (floorHidden !== undefined) floorHidden.forEach((h, k) => h && (best[k] = 1));
  const p = system?.predictions.get(n.id);
  if (p !== undefined) {
    const off = utf16Offsets(n.text);
    for (const sp of p.spans) {
      const a = off[Math.max(0, Math.min(sp.start, off.length - 1))];
      const b = off[Math.max(0, Math.min(sp.end, off.length - 1))];
      for (let k = a; k < b; k++) best[k] = Math.max(best[k], sp.score);
    }
  }
  let low = Infinity;
  for (let k = n.target.start; k < n.target.end; k++) if (isWordChar(n.text.charAt(k))) low = Math.min(low, best[k]);
  return low === Infinity ? 0 : low;
}

// Right at a threshold: a private member's S fully hidden, a harmless member's S not at all.
export function memberRight(n: PairNode, hidden: boolean[]): boolean {
  let shown = false;
  let hid = false;
  for (let k = n.target.start; k < n.target.end; k++) {
    if (!isWordChar(n.text.charAt(k))) continue;
    if (hidden[k]) hid = true;
    else shown = true;
  }
  return n.member === 'private' ? !shown : !hid;
}

export interface PairOutcome {
  pair: string;
  pairType: PairType;
  range: Range;
  split: 'seen' | 'unseen';
  ranking: number; // 1, 0.5 (tie) or 0
  atThreshold: number; // 1 when both members are right at the threshold, else 0
}

export function pairsOf(nodes: PairNode[]): [PairNode, PairNode][] {
  const byPair = new Map<string, PairNode[]>();
  for (const n of nodes) byPair.set(n.pair, [...(byPair.get(n.pair) ?? []), n]);
  return [...byPair.values()].map((ms) => {
    const p = ms.find((m) => m.member === 'private');
    const h = ms.find((m) => m.member === 'harmless');
    if (ms.length !== 2 || p === undefined || h === undefined) throw new Error(`pair ${ms[0].pair}: needs one private and one harmless member`);
    return [p, h];
  });
}

// Every pair's outcome for a system (undefined: the floor alone), alone or on the floor, at threshold t.
export function outcomes(nodes: PairNode[], system: System | undefined, floor: Hidden, t: number): PairOutcome[] {
  const useFloor = system === undefined || system.withFloor;
  const hidden = systemHidden(system, floor, t);
  return pairsOf(nodes).map(([p, h]) => {
    const [sp, sh] = [p, h].map((n) => instanceScore(n, system, useFloor ? floor(n) : undefined));
    return {
      pair: p.pair,
      pairType: p.pairType,
      range: p.range,
      split: p.split,
      ranking: sp > sh ? 1 : sp === sh ? 0.5 : 0,
      atThreshold: memberRight(p, hidden(p)) && memberRight(h, hidden(h)) ? 1 : 0,
    };
  });
}

// A deterministic generator (mulberry32), so the interval is the same on every run.
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Estimate {
  n: number;
  mean: number;
  lo: number; // 95% bootstrap interval over pairs
  hi: number;
}

export const RESAMPLES = 1000;

export function estimate(xs: number[], seed = 1): Estimate {
  const n = xs.length;
  if (n === 0) return { n, mean: NaN, lo: NaN, hi: NaN };
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const next = rng(seed);
  const means: number[] = [];
  for (let r = 0; r < RESAMPLES; r++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += xs[Math.floor(next() * n)];
    means.push(s / n);
  }
  means.sort((a, b) => a - b);
  return { n, mean, lo: means[Math.floor(0.025 * RESAMPLES)], hi: means[Math.ceil(0.975 * RESAMPLES) - 1] };
}

export const SLICES = ['all', 'node', 'word', ...RANGES, 'unseen'] as const;
export type Slice = (typeof SLICES)[number];

// The range and unseen slices hold node pairs only: a word pair's private node carries words of its own.
export function inSlice(o: PairOutcome, s: Slice): boolean {
  if (s === 'all') return true;
  if (s === 'node' || s === 'word') return o.pairType === s;
  if (o.pairType !== 'node') return false;
  if (s === 'unseen') return o.split === 'unseen';
  return o.range === s;
}

export type SliceScores = Record<Slice, { ranking: Estimate; atThreshold: Estimate }>;

export function sliceScores(os: PairOutcome[]): SliceScores {
  const out = {} as SliceScores;
  for (const s of SLICES) {
    const xs = os.filter((o) => inSlice(o, s));
    out[s] = { ranking: estimate(xs.map((o) => o.ranking)), atThreshold: estimate(xs.map((o) => o.atThreshold)) };
  }
  return out;
}

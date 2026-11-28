// B8: does a word come back on other screens of the same app in the same role? App chrome (tab bars, titles,
// row labels) does; a person's name or a message mostly doesn't. Everything here is a pure function of RawScreens,
// so the measurement (main.ts) and a possible per-session memory on the phone compute the same thing.
import type { RawNode, RawScreen } from '../../../core/src/result';
import { words } from '../testset/score';

// How strictly a later occurrence has to match the word on the target screen, loosest first.
//   word:   the word anywhere on the screen
//   role:   in a node of the same role
//   parent: same role and same parent role
//   text:   the whole node text is the same (case and spacing ignored), same role
//   pos:    as text, in the same position bucket (5 bands down, 3 across)
//   nb:     as text, with at least one same neighbouring text (two before and two after, tree order)
export const RULES = ['word', 'role', 'parent', 'text', 'pos', 'nb'] as const;
export type Rule = (typeof RULES)[number];

export interface Occurrence {
  text: string; // the node's whole text, normalised
  role: string;
  parentRole: string;
  bucket: string;
  neighbours: string[];
}

// Word (lower case) -> every node on the screen that holds it.
export type ScreenIndex = Map<string, Occurrence[]>;

export function normText(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function wordKey(text: string, start: number, end: number): string {
  return text.slice(start, end).toLowerCase();
}

const NEIGHBOURS = 2;

function bucketOf(n: RawNode, width: number, height: number): string {
  if (n.bounds.length < 4 || width <= 0 || height <= 0) return 'none';
  const xc = (n.bounds[0] + n.bounds[2]) / 2;
  const yc = (n.bounds[1] + n.bounds[3]) / 2;
  const y = Math.min(4, Math.max(0, Math.floor((5 * yc) / height)));
  const x = Math.min(2, Math.max(0, Math.floor((3 * xc) / width)));
  return `${y}.${x}`;
}

// The occurrence record of every node with text, by node id.
export function occurrences(raw: RawScreen): Map<number, Occurrence> {
  const byId = new Map<number, RawNode>();
  for (const n of raw.nodes) byId.set(n.id, n);
  let width = 0;
  let height = 0;
  for (const n of raw.nodes) {
    if (n.bounds.length >= 4) {
      width = Math.max(width, n.bounds[2]);
      height = Math.max(height, n.bounds[3]);
    }
  }
  const texts = raw.nodes.filter((n) => n.text.trim() !== '');
  const out = new Map<number, Occurrence>();
  texts.forEach((n, i) => {
    const near = [...texts.slice(Math.max(0, i - NEIGHBOURS), i), ...texts.slice(i + 1, i + 1 + NEIGHBOURS)];
    out.set(n.id, {
      text: normText(n.text),
      role: n.role,
      parentRole: byId.get(n.parent)?.role ?? '',
      bucket: bucketOf(n, width, height),
      neighbours: near.map((m) => normText(m.text)),
    });
  });
  return out;
}

export function indexScreen(raw: RawScreen): ScreenIndex {
  const occ = occurrences(raw);
  const index: ScreenIndex = new Map();
  for (const n of raw.nodes) {
    const o = occ.get(n.id);
    if (o === undefined) continue;
    for (const [a, b] of words(n.text)) {
      const k = wordKey(n.text, a, b);
      const list = index.get(k) ?? [];
      list.push(o);
      index.set(k, list);
    }
  }
  return index;
}

function matches(rule: Rule, t: Occurrence, h: Occurrence): boolean {
  if (rule === 'word') return true;
  if (t.role !== h.role) return false;
  if (rule === 'role') return true;
  if (rule === 'parent') return t.parentRole === h.parentRole;
  if (t.text !== h.text) return false;
  if (rule === 'text') return true;
  if (rule === 'pos') return t.bucket === h.bucket;
  return t.neighbours.some((x) => h.neighbours.includes(x));
}

// On how many of the history screens the word comes back, under each rule.
export function recurrence(word: string, t: Occurrence, history: ScreenIndex[]): Record<Rule, number> {
  const out = { word: 0, role: 0, parent: 0, text: 0, pos: 0, nb: 0 } as Record<Rule, number>;
  for (const h of history) {
    const occ = h.get(word) ?? [];
    for (const r of RULES) if (occ.some((o) => matches(r, t, o))) out[r]++;
  }
  return out;
}

// A deterministic generator for the history draws (mulberry32).
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// k items of the pool without replacement (all of it when it has k or fewer).
export function sample<T>(pool: T[], k: number, next: () => number): T[] {
  if (pool.length <= k) return pool.slice();
  const copy = pool.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, k);
}

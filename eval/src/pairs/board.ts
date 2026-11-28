// The pairs set's leaderboard: the floor, then each system alone and as floor + model, with pairwise accuracy
// and accuracy at the system's own threshold, overall and per kind, range and the unseen split.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parsePredictions } from '../testset/load';
import type { Hidden } from '../testset/score';
import type { Prediction } from '../testset/types';
import type { PairNode } from './build';
import { type Estimate, outcomes, SLICES, type SliceScores, sliceScores } from './score';

export interface PairEntry {
  name: string;
  size: string; // from <name>.meta.json, '?' when absent
  threshold: number; // the system's own dev-chosen threshold
  thresholdFrom: 'flag' | 'meta' | 'default';
  predictions: Map<string, Prediction>;
}

export interface PairRow {
  system: string;
  size: string;
  mode: 'rules only' | 'alone' | 'floor + model';
  threshold: string;
  scores: SliceScores;
}

export type EntryResult = { kind: 'ok'; entry: PairEntry } | { kind: 'invalid'; reason: string };

// One prediction file, with an optional <file minus .jsonl>.meta.json {"size": "...", "threshold": t}.
export function loadEntry(name: string, file: string, nodes: PairNode[], flagThreshold?: number): EntryResult {
  const parsed = parsePredictions(readFileSync(file, 'utf8'), nodes);
  if (parsed.kind !== 'ok') return { kind: 'invalid', reason: `${basename(file)}: ${parsed.reason}` };
  let size = '?';
  let metaThreshold: number | undefined = undefined;
  const metaFile = file.replace(/\.jsonl$/, '') + '.meta.json';
  if (existsSync(metaFile)) {
    let meta: { size?: unknown; threshold?: unknown };
    try {
      meta = JSON.parse(readFileSync(metaFile, 'utf8')) as typeof meta;
    } catch {
      return { kind: 'invalid', reason: `${basename(metaFile)}: not JSON` };
    }
    if (typeof meta.size === 'string') size = meta.size;
    if (typeof meta.threshold === 'number') metaThreshold = meta.threshold;
  }
  const threshold = flagThreshold ?? metaThreshold ?? 0.5;
  const thresholdFrom = flagThreshold !== undefined ? 'flag' : metaThreshold !== undefined ? 'meta' : 'default';
  return { kind: 'ok', entry: { name, size, threshold, thresholdFrom, predictions: parsed.predictions } };
}

export function entryFiles(dir: string): [string, string][] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl'))
    .sort()
    .map((f) => [f.slice(0, -'.jsonl'.length), join(dir, f)]);
}

export function pairsBoard(nodes: PairNode[], floor: Hidden, entries: PairEntry[]): PairRow[] {
  const rows: PairRow[] = [
    { system: 'floor (today)', size: 'rules', mode: 'rules only', threshold: '-', scores: sliceScores(outcomes(nodes, undefined, floor, Infinity)) },
  ];
  for (const e of entries) {
    for (const withFloor of [false, true]) {
      const os = outcomes(nodes, { name: e.name, withFloor, predictions: e.predictions }, floor, e.threshold);
      const t = `${e.threshold}${e.thresholdFrom === 'default' ? ' (default)' : ''}`;
      rows.push({ system: e.name, size: e.size, mode: withFloor ? 'floor + model' : 'alone', threshold: t, scores: sliceScores(os) });
    }
  }
  return rows;
}

const cell = (e: Estimate): string =>
  Number.isNaN(e.mean) ? '-' : `${(100 * e.mean).toFixed(1)} [${(100 * e.lo).toFixed(1)}, ${(100 * e.hi).toFixed(1)}]`;

export function pairsMarkdown(rows: PairRow[]): string {
  const n = rows[0].scores;
  const cols = SLICES.map((s) => `${s} (${n[s].ranking.n})`);
  const table = (metric: 'ranking' | 'atThreshold'): string[] => {
    const head = ['System', 'Size', 'Mode', 'Threshold', ...cols];
    return [
      `| ${head.join(' | ')} |`,
      `|${head.map(() => '---').join('|')}|`,
      ...rows.map((r) => `| ${[r.system, r.size, r.mode, r.threshold, ...SLICES.map((s) => cell(r.scores[s][metric]))].join(' | ')} |`),
    ];
  };
  return [
    'Pairwise accuracy, % (private member scores higher than harmless; tie = 0.5), 95% bootstrap interval over pairs. A text-only system scores 50.0 on node pairs by construction. L/R/S and unseen: node pairs only.',
    '',
    ...table('ranking'),
    '',
    "Accuracy at the system's threshold, % (both members right: the private S fully hidden, the harmless S not at all).",
    '',
    ...table('atThreshold'),
    '',
  ].join('\n');
}

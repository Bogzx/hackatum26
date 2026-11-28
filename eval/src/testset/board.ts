// The leaderboard of the report: the floor, then every system alone and on top of the floor (the product), at a
// fixed threshold and at matched over-masking, as one markdown table.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parsePredictions } from './load';
import {
  atBudget,
  type Hidden,
  type Score,
  scoreNodes,
  type Subset,
  subsetTally,
  type System,
  systemHidden,
  thresholdText,
} from './score';
import type { Prediction, TestNode } from './types';

export interface Entry {
  name: string;
  size: string; // as the system's meta file states it ("1.2 MB", "350M params"), '?' when it has none
  predictions: Map<string, Prediction>;
}

export interface BoardRow {
  system: string;
  size: string;
  mode: 'rules only' | 'alone' | 'floor + model';
  point: string; // "t = 0.5", "matched, t = 0.8731", "matched, none" (no span of its own), "over budget (least hiding)"
  threshold: number; // the exact threshold behind `point`; Infinity: none of its own spans; NaN: the floor, over budget
  score: Score;
}

export type EntriesResult = { kind: 'ok'; entries: Entry[] } | { kind: 'invalid'; reason: string };

// A directory of prediction files: <name>.jsonl, each with an optional <name>.meta.json {"size": "..."}.
export function loadEntries(dir: string, nodes: TestNode[]): EntriesResult {
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl'))
    .sort();
  if (files.length === 0) return { kind: 'invalid', reason: `${dir} holds no .jsonl prediction file` };
  const entries: Entry[] = [];
  for (const f of files) {
    const name = f.slice(0, -'.jsonl'.length);
    const parsed = parsePredictions(readFileSync(join(dir, f), 'utf8'), nodes);
    if (parsed.kind !== 'ok') return { kind: 'invalid', reason: `${f}: ${parsed.reason}` };
    let size = '?';
    const metaFile = join(dir, `${name}.meta.json`);
    if (existsSync(metaFile)) {
      let meta: unknown;
      try {
        meta = JSON.parse(readFileSync(metaFile, 'utf8'));
      } catch {
        return { kind: 'invalid', reason: `${name}.meta.json: not JSON` };
      }
      const s = (meta as { size?: unknown }).size;
      if (typeof s !== 'string') return { kind: 'invalid', reason: `${name}.meta.json: needs a "size" string` };
      size = s;
    }
    entries.push({ name, size, predictions: parsed.predictions });
  }
  return { kind: 'ok', entries };
}

export function leaderboard(
  nodes: TestNode[],
  floor: Hidden,
  entries: Entry[],
  threshold: number,
  budget: number,
): BoardRow[] {
  const rows: BoardRow[] = [
    { system: 'floor (today)', size: 'rules', mode: 'rules only', point: '-', threshold: NaN, score: scoreNodes(nodes, floor) },
  ];
  for (const e of entries) {
    for (const withFloor of [false, true]) {
      const system: System = { name: e.name, withFloor, predictions: e.predictions };
      const mode = withFloor ? 'floor + model' : 'alone';
      const fixed = scoreNodes(nodes, systemHidden(system, floor, threshold));
      rows.push({ system: e.name, size: e.size, mode, point: `t = ${threshold}`, threshold, score: fixed });
      const op = atBudget(nodes, system, floor, budget);
      if (op.kind === 'ok') {
        const t = op.threshold === Infinity ? 'none' : `t = ${thresholdText(op.threshold)}`;
        rows.push({ system: e.name, size: e.size, mode, point: `matched, ${t}`, threshold: op.threshold, score: op.score });
      } else {
        rows.push({ system: e.name, size: e.size, mode, point: 'over budget (least hiding)', threshold: NaN, score: op.score });
      }
    }
  }
  return rows;
}

export interface ThresholdsFile {
  budget: number; // matched over-masking: at most this many harmless words hidden
  rows: { system: string; mode: 'alone' | 'floor + model'; point: 'fixed' | 'matched' | 'over_budget'; threshold: number | null }[];
}

// Every system row's threshold at full precision, to reuse on another set. null: none of the system's own spans
// (it hides only what the floor hides), or no point within the budget (point "over_budget").
export function boardThresholds(rows: BoardRow[], budget: number): ThresholdsFile {
  const out: ThresholdsFile['rows'] = [];
  for (const r of rows) {
    if (r.mode === 'rules only') continue;
    const point = r.point.startsWith('matched') ? 'matched' : r.point.startsWith('over budget') ? 'over_budget' : 'fixed';
    out.push({ system: r.system, mode: r.mode, point, threshold: Number.isFinite(r.threshold) ? r.threshold : null });
  }
  return { budget, rows: out };
}

const ratio = (a: number, b: number): string => `${a}/${b} (${b === 0 ? '-' : ((100 * a) / b).toFixed(1) + '%'})`;

// Values leaked, then the same once clock times are cut out of DATE values (score.ts clockFree), then a subset's.
export function boardMarkdown(rows: BoardRow[], threshold: number, budget: number, subset?: Subset): string {
  const head = [
    'System',
    'Size',
    'Mode',
    'Operating point',
    'Values leaked',
    'Values leaked (excl. clock times)',
    ...(subset === undefined ? [] : [`Values leaked (${subset.label})`]),
    'Common-word names leaked',
    'Harmless words hidden',
  ];
  const lines = [
    `Fixed threshold ${threshold}; matched over-masking: at most ${budget} harmless words hidden.`,
    '',
    `| ${head.join(' | ')} |`,
    `|${head.map(() => '---').join('|')}|`,
  ];
  for (const r of rows) {
    const s = r.score;
    const sub = subset === undefined ? [] : [subsetTally(s, subset)].map((t) => ratio(t.leaked, t.of));
    const leaks = [ratio(s.leaked, s.values), ratio(s.clockFree.leaked, s.clockFree.of), ...sub, ratio(s.wordNames.leaked, s.wordNames.of)];
    const cells = [r.system, r.size, r.mode, r.point, ...leaks, ratio(s.harmlessHidden, s.harmless)];
    lines.push(`| ${cells.join(' | ')} |`);
  }
  return lines.join('\n') + '\n';
}

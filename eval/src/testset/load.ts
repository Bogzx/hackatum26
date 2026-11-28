// Reads the frozen test set and prediction files, and runs the floor over its screens.
import { existsSync, readFileSync } from 'node:fs';
import { defaultWords } from '../../../core/src/masker';
import { frozenCandidates } from '../../../scripts/ml/frozen_candidates';
import { join } from 'node:path';
import { TESTSET_DIR } from './build';
import { floorHidden } from './floor';
import type { Hidden } from './score';
import type { Prediction, TestNode, TestScreen } from './types';

function jsonl<T>(text: string): T[] {
  return text
    .split('\n')
    .filter((l) => l.trim() !== '')
    .map((l) => JSON.parse(l) as T);
}

export interface TestSet {
  nodes: TestNode[];
  screens: TestScreen[];
}

export function loadTestSet(dir: string = TESTSET_DIR): TestSet {
  const nodes = jsonl<{ kind: string }>(readFileSync(join(dir, 'nodes.jsonl'), 'utf8')).filter(
    (x): x is TestNode => x.kind === 'node',
  );
  const screens = jsonl<TestScreen>(readFileSync(join(dir, 'screens.jsonl'), 'utf8'));
  return { nodes, screens };
}

export type FloorResult = { kind: 'ok'; hidden: Hidden } | { kind: 'misaligned'; ids: string[] };

// What today's masker hides on every test node, from a run over each whole screen (field kinds and passwords
// depend on the screen).
export function runFloor(set: TestSet): FloorResult {
  const byId = new Map<string, boolean[]>();
  const bad: string[] = [];
  for (const s of set.screens) {
    const aligned = floorHidden(s.raw);
    for (const n of set.nodes.filter((x) => x.screen === s.screen)) {
      const a = aligned.get(n.node);
      if (a === undefined || a.kind !== 'ok') bad.push(n.id);
      else byId.set(n.id, a.hidden);
    }
  }
  if (bad.length > 0) return { kind: 'misaligned', ids: bad };
  return { kind: 'ok', hidden: (n) => byId.get(n.id) ?? new Array<boolean>(n.text.length).fill(false) };
}

export type PredictionsResult = { kind: 'ok'; predictions: Map<string, Prediction> } | { kind: 'invalid'; reason: string };

// A prediction file: JSONL, one {"id", "spans": [{"start", "end", "score"}]} per node (README.md).
export function parsePredictions(text: string, nodes: TestNode[]): PredictionsResult {
  const known = new Set(nodes.map((n) => n.id));
  const out = new Map<string, Prediction>();
  const lines = text.split('\n').filter((l) => l.trim() !== '');
  for (let i = 0; i < lines.length; i++) {
    let p: Prediction;
    try {
      p = JSON.parse(lines[i]) as Prediction;
    } catch {
      return { kind: 'invalid', reason: `line ${i + 1}: not JSON` };
    }
    if (typeof p.id !== 'string' || !known.has(p.id)) return { kind: 'invalid', reason: `line ${i + 1}: unknown id ${p.id}` };
    if (!Array.isArray(p.spans)) return { kind: 'invalid', reason: `line ${i + 1}: no spans array` };
    for (const s of p.spans) {
      const ok = Number.isInteger(s.start) && Number.isInteger(s.end) && s.start < s.end && typeof s.score === 'number';
      if (!ok) return { kind: 'invalid', reason: `line ${i + 1}: a span needs integer start < end and a score` };
    }
    out.set(p.id, p);
  }
  return { kind: 'ok', predictions: out };
}

export type PredictionFileResult =
  | { kind: 'ok'; predictions: Map<string, Prediction>; meta: Record<string, unknown> }
  | { kind: 'invalid'; reason: string }
  | { kind: 'stale_candidates'; missing: number; extra: number; encodedAt: string | undefined };

// A prediction file and its optional <file minus .jsonl>.meta.json. A file encoded on the phone's candidates (its meta
// names an "encoding_core", or `check` is set) must hold exactly the candidates core makes for this set now
// (scripts/ml/frozen_candidates.ts); one encoded at another core commit is refused with the counts that differ.
export function loadPredictionFile(file: string, set: TestSet, check = false): PredictionFileResult {
  const parsed = parsePredictions(readFileSync(file, 'utf8'), set.nodes);
  if (parsed.kind !== 'ok') return parsed;
  let meta: Record<string, unknown> = {};
  const metaFile = file.replace(/\.jsonl$/, '') + '.meta.json';
  if (existsSync(metaFile)) {
    try {
      meta = JSON.parse(readFileSync(metaFile, 'utf8')) as Record<string, unknown>;
    } catch {
      return { kind: 'invalid', reason: `${metaFile}: not JSON` };
    }
  }
  const encodedAt = typeof meta.encoding_core === 'string' ? meta.encoding_core : undefined;
  if (!check && encodedAt === undefined) return { kind: 'ok', predictions: parsed.predictions, meta };
  const key = (id: string, start: number, end: number): string => `${id}:${start}:${end}`;
  const ids = new Set(set.nodes.map((n) => n.id));
  const current = new Set(frozenCandidates(set.screens, ids, defaultWords()).lines.map((c) => key(c.id, c.start, c.end)));
  const given = new Set<string>();
  for (const p of parsed.predictions.values()) for (const sp of p.spans) given.add(key(p.id, sp.start, sp.end));
  const missing = [...current].filter((k) => !given.has(k)).length;
  const extra = [...given].filter((k) => !current.has(k)).length;
  if (missing > 0 || extra > 0) return { kind: 'stale_candidates', missing, extra, encodedAt };
  return { kind: 'ok', predictions: parsed.predictions, meta };
}

export function staleReason(r: { missing: number; extra: number; encodedAt: string | undefined }): string {
  const at = r.encodedAt === undefined ? '' : ` (encoded at core ${r.encodedAt})`;
  return `encoded on other candidates than this commit's${at}: ${r.missing} current candidates missing, ${r.extra} spans that are no candidate now; re-encode with scripts/ml/frozen_candidates.ts`;
}

// Reads the frozen test set and prediction files, and runs the floor over its screens.
import { readFileSync } from 'node:fs';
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

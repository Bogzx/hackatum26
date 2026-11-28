// A prediction file encoded on another core commit's candidates must be refused, not scored: its scores sit on
// spans the phone no longer sends, and the words it misses count as hidden by nothing.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CommonWords, defaultWords } from '../../core/src/masker';
import { frozenCandidates } from '../../scripts/ml/frozen_candidates';
import { REALDEV_DIR } from '../src/realdev/sets';
import { loadPredictionFile, loadTestSet, parsePredictions } from '../src/testset/load';

const set = loadTestSet(REALDEV_DIR);
const scored = new Set(set.nodes.map((n) => n.id));

// A prediction file as score_onnx.py writes it: one line per node, every candidate with a score.
function predictionFile(words: CommonWords, meta?: object): string {
  const byNode = new Map<string, { start: number; end: number; score: number }[]>();
  for (const c of frozenCandidates(set.screens, scored, words).lines) {
    const spans = byNode.get(c.id) ?? [];
    spans.push({ start: c.start, end: c.end, score: 0.9 });
    byNode.set(c.id, spans);
  }
  const dir = mkdtempSync(join(tmpdir(), 'eval-guard-'));
  const file = join(dir, 'model.jsonl');
  writeFileSync(file, [...byNode].map(([id, spans]) => JSON.stringify({ id, spans })).join('\n') + '\n');
  if (meta !== undefined) writeFileSync(join(dir, 'model.meta.json'), JSON.stringify(meta));
  return file;
}

describe('a candidate-encoded prediction file must match the current candidates', () => {
  it('refuses a file built from another candidate set, naming the counts and its encode commit', () => {
    const file = predictionFile(new CommonWords([]), { encoding_core: '0746031' });
    const r = loadPredictionFile(file, set);
    expect(r.kind).toBe('stale_candidates');
    if (r.kind !== 'stale_candidates') return;
    expect(r.missing + r.extra).toBeGreaterThan(0);
    expect(r.encodedAt).toBe('0746031');
  });

  it('checks a file without a meta file when asked to', () => {
    const file = predictionFile(new CommonWords([]));
    expect(loadPredictionFile(file, set).kind).toBe('ok');
    expect(loadPredictionFile(file, set, true).kind).toBe('stale_candidates');
  });

  it('scores a file built from the current candidates exactly as before', () => {
    const file = predictionFile(defaultWords(), { encoding_core: 'current' });
    const r = loadPredictionFile(file, set);
    expect(r.kind).toBe('ok');
    const before = parsePredictions(readFileSync(file, 'utf8'), set.nodes);
    expect(r.kind === 'ok' && before.kind === 'ok' && [...r.predictions]).toEqual(before.kind === 'ok' && [...before.predictions]);
  });
});

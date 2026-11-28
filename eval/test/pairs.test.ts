import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEntry, type PairEntry, pairsBoard, pairsMarkdown } from '../src/pairs/board';
import { buildPairs, type PairNode, PAIRS_DIR, serializePairs } from '../src/pairs/build';
import { loadPairs } from '../src/pairs/load';
import { pairsIdentifying } from '../src/pairs/overlap';
import { estimate, instanceScore, outcomes, pairsOf, sliceScores } from '../src/pairs/score';
import { runFloor } from '../src/testset/load';
import type { System } from '../src/testset/score';
import type { Prediction } from '../src/testset/types';
import { frozenWordList } from '../src/testset/wordlist';

// The sha256 of pairs/nodes.jsonl at the freeze (README.md). Changing the set after it means changing this.
const FROZEN_PAIRS_SHA256 = 'da2d13f518874b3488a89f8fabafcc893eed27fd07ad5f1c3689605da6ebf912';

const set = loadPairs();
const floorRun = runFloor(set);
if (floorRun.kind !== 'ok') throw new Error('floor misaligned');
const floor = floorRun.hidden;
const noFloor = (n: PairNode): boolean[] => new Array<boolean>(n.text.length).fill(false);

// A system that gives each node one whole-text span scored by score(node), or nothing when it returns 0.
function system(name: string, score: (n: PairNode) => number, withFloor = false): System {
  const predictions = new Map<string, Prediction>();
  for (const n of set.nodes) {
    const s = score(n);
    predictions.set(n.id, { id: n.id, spans: s > 0 ? [{ start: 0, end: [...n.text].length, score: s }] : [] });
  }
  return { name, withFloor, predictions };
}

// A deterministic score from the node text alone, as a text-only model would give.
const textOnly = (n: PairNode): number => (createHash('md5').update(n.text).digest()[0] + 1) / 257;
const oracle = (n: PairNode): number => (n.member === 'private' ? 0.9 : 0);

describe('the frozen pairs set', () => {
  it('is exactly what the builder makes, so the pairs cannot drift from their slots', () => {
    const r = buildPairs(frozenWordList(readFileSync(join(PAIRS_DIR, 'nodes.jsonl'), 'utf8')));
    if (r.kind !== 'ok') throw new Error(r.errors.join('\n'));
    const files = serializePairs(r.built);
    for (const f of ['nodes', 'screens', 'values'] as const) {
      const disk = readFileSync(join(PAIRS_DIR, f === 'values' ? 'values.txt' : `${f}.jsonl`), 'utf8');
      expect(files[f]).toBe(disk);
    }
  });

  it('has not changed since the freeze, so every system is scored on the same pairs', () => {
    const sha = createHash('sha256').update(readFileSync(join(PAIRS_DIR, 'nodes.jsonl'))).digest('hex');
    expect(sha).toBe(FROZEN_PAIRS_SHA256);
  });

  it('pairs a private and a harmless member around the same string, so text alone cannot separate node pairs', () => {
    const pairs = pairsOf(set.nodes);
    for (const [p, h] of pairs) {
      const s = p.text.slice(p.target.start, p.target.end);
      expect(h.text.slice(h.target.start, h.target.end)).toBe(s);
      if (p.pairType === 'node') expect(p.text).toBe(h.text);
      else expect(p.text).not.toBe(h.text);
      expect(p.spans.map((g) => [g.start, g.end])).toEqual([[p.target.start, p.target.end]]);
      expect(h.spans).toEqual([]);
    }
    const node = pairs.filter(([p]) => p.pairType === 'node');
    expect(node.length / pairs.length).toBeGreaterThanOrEqual(0.6);
    for (const range of ['L', 'R', 'S']) expect(node.filter(([p]) => p.range === range).length).toBeGreaterThanOrEqual(50);
    expect(node.filter(([p]) => p.split === 'unseen').length).toBeGreaterThanOrEqual(100);
  });

  it('makes the note pairs differ only in the title, so they are decided by the wider screen alone', () => {
    const screens = new Map(set.screens.map((s) => [s.screen, s]));
    const notes = pairsOf(set.nodes).filter(([p]) => p.slot === 'note-private');
    expect(notes.length).toBeGreaterThanOrEqual(100);
    for (const [p, h] of notes) {
      const [a, b] = [screens.get(p.screen), screens.get(h.screen)];
      const differ = a?.raw.nodes.filter((n, i) => n.text !== b?.raw.nodes[i].text).map((n) => n.id) ?? [];
      expect(differ).toHaveLength(1);
      expect(differ[0]).not.toBe(p.node);
    }
  });

  it("places the floor's hidden characters on every member", () => {
    expect(set.nodes.every((n) => floor(n).length === n.text.length)).toBe(true);
  });
});

describe('pairwise accuracy', () => {
  it('gives a system that reads only the node text exactly 50% on node pairs', () => {
    const s = sliceScores(outcomes(set.nodes, system('text', textOnly), floor, 0.5));
    for (const slice of ['node', 'L', 'R', 'S', 'unseen'] as const) expect(s[slice].ranking.mean).toBe(0.5);
  });

  it('gives a system that reads the slot every pair, ranked and at its threshold', () => {
    const s = sliceScores(outcomes(set.nodes, system('oracle', oracle), floor, 0.5));
    expect(s.all.ranking.mean).toBe(1);
    expect(s.all.atThreshold.mean).toBe(1);
    expect(sliceScores(outcomes(set.nodes, system('oracle', oracle), floor, 0.95)).all.atThreshold.mean).toBe(0);
  });

  it('scores a member by its least covered character, so hiding half a name is not credit', () => {
    const p = set.nodes.find((n) => n.member === 'private' && n.text === 'Lily Wood') as PairNode;
    const half: System = {
      name: 'half',
      withFloor: false,
      predictions: new Map([[p.id, { id: p.id, spans: [{ start: 0, end: 4, score: 0.9 }, { start: 0, end: 9, score: 0.2 }] }]]),
    };
    expect(instanceScore(p, half, undefined)).toBe(0.2);
    expect(instanceScore(p, half, noFloor(p).map(() => true))).toBe(1);
  });

  it('scores a word pair on the shared string only, not the private node\'s other words', () => {
    const [p] = pairsOf(set.nodes).find(([m]) => m.pairType === 'word') as [PairNode, PairNode];
    const onPrefix: System = {
      name: 'prefix',
      withFloor: false,
      predictions: new Map([[p.id, { id: p.id, spans: [{ start: 0, end: p.target.start, score: 0.9 }] }]]),
    };
    expect(instanceScore(p, onPrefix, undefined)).toBe(0);
  });

  it('gives the same bootstrap interval on every run, around the mean', () => {
    const xs = outcomes(set.nodes, system('text', textOnly), floor, 0.5).map((o) => o.ranking);
    const e = estimate(xs);
    expect(estimate(xs)).toEqual(e);
    expect(e.lo).toBeLessThanOrEqual(e.mean);
    expect(e.hi).toBeGreaterThanOrEqual(e.mean);
    expect(e.hi - e.lo).toBeGreaterThan(0);
    expect(estimate([1, 1, 1])).toEqual({ n: 3, mean: 1, lo: 1, hi: 1 });
  });
});

describe('pairs board', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pairs-'));
  const lines = [...system('oracle', oracle).predictions.values()].map((p) => JSON.stringify(p)).join('\n');
  writeFileSync(join(dir, 'oracle.jsonl'), lines);
  writeFileSync(join(dir, 'oracle.meta.json'), JSON.stringify({ size: '1 MB', threshold: 0.8 }));

  it("uses the system's own threshold from its meta file unless the flag overrides it", () => {
    const fromMeta = loadEntry('oracle', join(dir, 'oracle.jsonl'), set.nodes);
    const fromFlag = loadEntry('oracle', join(dir, 'oracle.jsonl'), set.nodes, 0.95);
    if (fromMeta.kind !== 'ok' || fromFlag.kind !== 'ok') throw new Error('not loaded');
    expect([fromMeta.entry.threshold, fromMeta.entry.size]).toEqual([0.8, '1 MB']);
    const rows = pairsBoard(set.nodes, floor, [fromMeta.entry, fromFlag.entry as PairEntry]);
    expect(rows.map((r) => [r.system, r.mode, r.threshold])).toEqual([
      ['floor (today)', 'rules only', '-'],
      ['oracle', 'alone', '0.8'],
      ['oracle', 'floor + model', '0.8'],
      ['oracle', 'alone', '0.95'],
      ['oracle', 'floor + model', '0.95'],
    ]);
    expect(rows[1].scores.all.atThreshold.mean).toBe(1);
    expect(rows[3].scores.all.atThreshold.mean).toBe(0);
    expect(pairsMarkdown(rows).split('\n').filter((l) => l.startsWith('| oracle |'))).toHaveLength(8);
  });

  it('refuses a prediction file with an id the set does not have', () => {
    writeFileSync(join(dir, 'bad.jsonl'), JSON.stringify({ id: 'nope:1', spans: [] }));
    expect(loadEntry('bad', join(dir, 'bad.jsonl'), set.nodes).kind).toBe('invalid');
  });
});

describe('pairs disjointness check', () => {
  it('looks for multi-word and unseen values, not lone English words', () => {
    const values = pairsIdentifying().map((c) => c.value);
    expect(values).toContain('Lily Wood');
    expect(values).toContain('Lumi');
    expect(values).not.toContain('Willow');
  });
});

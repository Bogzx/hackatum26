import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { boardMarkdown, boardThresholds, leaderboard, loadEntries } from '../src/testset/board';
import { loadTestSet, runFloor } from '../src/testset/load';
import { parseSubset, scoreNodes, subsetTally, systemHidden } from '../src/testset/score';

const set = loadTestSet();
const floorRun = runFloor(set);
if (floorRun.kind !== 'ok') throw new Error('floor misaligned');
const floor = floorRun.hidden;
const floorScore = scoreNodes(set.nodes, floor);

// A prediction file as a Python baseline writes it: every gold name at 0.9, every other word at 0.2.
function namesFile(nameScore = 0.9, otherScore = 0.2): string {
  return set.nodes
    .map((n) => {
      const spans = [...n.text.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => {
        const named = n.spans.some((g) => g.type === 'NAME' && m.index >= g.start && m.index < g.end);
        const start = [...n.text.slice(0, m.index)].length;
        return { start, end: start + [...m[0]].length, score: named ? nameScore : otherScore };
      });
      return JSON.stringify({ id: n.id, spans });
    })
    .join('\n');
}

function dirWith(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'board-'));
  for (const [f, text] of Object.entries(files)) writeFileSync(join(dir, f), text);
  return dir;
}

describe('leaderboard', () => {
  const loaded = loadEntries(dirWith({ 'names.jsonl': namesFile(), 'names.meta.json': '{"size": "3 MB"}' }), set.nodes);
  if (loaded.kind !== 'ok') throw new Error(loaded.reason);
  const rows = leaderboard(set.nodes, floor, loaded.entries, 0.5, floorScore.harmlessHidden);

  it('has the floor and each system alone and on the floor, at the fixed threshold and matched', () => {
    expect(rows.map((r) => [r.system, r.mode, r.point])).toEqual([
      ['floor (today)', 'rules only', '-'],
      ['names', 'alone', 't = 0.5'],
      ['names', 'alone', 'matched, t = 0.9'],
      ['names', 'floor + model', 't = 0.5'],
      ['names', 'floor + model', 'matched, t = 0.9'],
    ]);
    expect(rows[1].size).toBe('3 MB');
  });

  it('matches a system alone to the floor budget, and floor + model never leaks more than the floor', () => {
    expect(rows[2].score.harmlessHidden).toBeLessThanOrEqual(floorScore.harmlessHidden);
    expect(rows[4].score.harmlessHidden).toBe(floorScore.harmlessHidden);
    expect(rows[4].score.leaked).toBeLessThan(floorScore.leaked);
    expect(rows[4].score.wordNames.leaked).toBe(0);
  });

  it('prints one markdown row per board row with the counts of that row', () => {
    const md = boardMarkdown(rows, 0.5, floorScore.harmlessHidden).split('\n');
    const floorLine = md.find((l) => l.startsWith('| floor (today) |')) ?? '';
    expect(floorLine).toContain(`| ${floorScore.leaked}/${floorScore.values} (`);
    expect(md.filter((l) => l.startsWith('| names |'))).toHaveLength(4);
  });
});

describe('chosen thresholds (--thresholds-json)', () => {
  it('gives the exact matched threshold, so another set can be scored at the same operating point', () => {
    const files = { 'names.jsonl': namesFile(0.987654321, 0.2), 'all.jsonl': namesFile(0.7, 0.7) };
    const loaded = loadEntries(dirWith(files), set.nodes);
    if (loaded.kind !== 'ok') throw new Error(loaded.reason);
    const rows = leaderboard(set.nodes, floor, loaded.entries, 0.5, floorScore.harmlessHidden);
    const file = boardThresholds(rows, floorScore.harmlessHidden);
    const names = file.rows.find((r) => r.system === 'names' && r.mode === 'alone' && r.point === 'matched');
    expect(names?.threshold).toBe(0.987654321);
    expect(rows.find((r) => r.system === 'names' && r.point.startsWith('matched'))?.point).toBe('matched, t = 0.987654321');
    const reused = scoreNodes(set.nodes, systemHidden({ name: 'names', withFloor: false, predictions: loaded.entries.find((e) => e.name === 'names')?.predictions ?? new Map() }, floor, names?.threshold ?? NaN));
    expect(reused).toEqual(rows.find((r) => r.system === 'names' && r.mode === 'alone' && r.point.startsWith('matched'))?.score);
    const all = file.rows.find((r) => r.system === 'all' && r.mode === 'alone' && r.point === 'matched');
    expect(all?.threshold).toBeNull();
    expect(file.rows.filter((r) => r.point === 'fixed').every((r) => r.threshold === 0.5)).toBe(true);
    expect(file.rows).toHaveLength(8);
  });
});

describe('type subset (--types)', () => {
  it('reports the free-text values (79 of 179) leaked next to all values, so a free-text detector gets a fair row', () => {
    const r = parseSubset('free-text');
    if (r.kind !== 'ok') throw new Error(r.reason);
    const sub = subsetTally(floorScore, r.subset);
    expect(sub.of).toBe(79);
    const md = boardMarkdown([{ system: 'floor (today)', size: 'rules', mode: 'rules only', point: '-', threshold: NaN, score: floorScore }], 0.5, 0, r.subset).split('\n');
    expect(md.find((l) => l.startsWith('| System |'))).toContain('| Values leaked | Values leaked (excl. clock times) | Values leaked (free-text) |');
    const cells = (md.find((l) => l.startsWith('| floor (today) |')) ?? '').split(' | ');
    expect(cells[4]).toBe(`${floorScore.leaked}/${floorScore.values} (${((100 * floorScore.leaked) / floorScore.values).toFixed(1)}%)`);
    const c = floorScore.clockFree;
    expect(cells[5]).toBe(`${c.leaked}/${c.of} (${((100 * c.leaked) / c.of).toFixed(1)}%)`);
    expect(cells[6]).toBe(`${sub.leaked}/79 (${((100 * sub.leaked) / 79).toFixed(1)}%)`);
  });

  it('takes a list of gold types and refuses one it does not know', () => {
    const r = parseSubset('NAME,ORG');
    expect(r.kind === 'ok' && subsetTally(floorScore, r.subset).of).toBe(floorScore.byType.NAME.of + floorScore.byType.ORG.of);
    expect(parseSubset('NAME,PERSON').kind).toBe('invalid');
  });
});

describe('prediction directory', () => {
  it('names a system with no meta file size "?"', () => {
    const r = loadEntries(dirWith({ 'a.jsonl': '' }), set.nodes);
    expect(r.kind === 'ok' && r.entries[0].size).toBe('?');
  });

  it('refuses a directory with no prediction file, and a meta file without a size', () => {
    expect(loadEntries(dirWith({}), set.nodes).kind).toBe('invalid');
    expect(loadEntries(dirWith({ 'a.jsonl': '', 'a.meta.json': '{}' }), set.nodes).kind).toBe('invalid');
  });
});

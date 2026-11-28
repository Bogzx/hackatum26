import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { boardMarkdown, leaderboard, loadEntries } from '../src/testset/board';
import { loadTestSet, runFloor } from '../src/testset/load';
import { scoreNodes } from '../src/testset/score';

const set = loadTestSet();
const floorRun = runFloor(set);
if (floorRun.kind !== 'ok') throw new Error('floor misaligned');
const floor = floorRun.hidden;
const floorScore = scoreNodes(set.nodes, floor);

// A prediction file as a Python baseline writes it: every gold name at 0.9, every other word at 0.2.
function namesFile(): string {
  return set.nodes
    .map((n) => {
      const spans = [...n.text.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => {
        const named = n.spans.some((g) => g.type === 'NAME' && m.index >= g.start && m.index < g.end);
        const start = [...n.text.slice(0, m.index)].length;
        return { start, end: start + [...m[0]].length, score: named ? 0.9 : 0.2 };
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
      ['names', 'alone', 'matched, t = 0.900'],
      ['names', 'floor + model', 't = 0.5'],
      ['names', 'floor + model', 'matched, t = 0.900'],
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

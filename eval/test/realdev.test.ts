import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadPairs } from '../src/pairs/load';
import { buildScreens, type DumpNode, preorder, TESTSET_DIR } from '../src/testset/build';
import { loadTestSet } from '../src/testset/load';
import { identifying, overlapping } from '../src/testset/overlap';
import { SCREENS } from '../src/testset/spec';
import { TRAIN_REAL_DIR, TRAIN_REAL_SET } from '../src/realdev/sets';

// Every text on a dump, the way the sets were picked (README.md).
function texts(file: string): Set<string> {
  const dump = JSON.parse(readFileSync(file, 'utf8')) as { tree: DumpNode };
  return new Set(preorder(dump.tree).map((d) => (d.text ?? '').trim()).filter((t) => t !== ''));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  const both = [...a].filter((t) => b.has(t)).length;
  return both / Math.max(1, a.size + b.size - both);
}

const trainReal = readFileSync(join(TRAIN_REAL_DIR, 'screens.jsonl'), 'utf8');

describe('train-real', () => {
  it('is exactly what the spec builds, so its screens can be rebuilt from the dumps', () => {
    const built = buildScreens(TRAIN_REAL_SET);
    if (built.kind !== 'ok') throw new Error(built.errors.join('\n'));
    expect(built.screens.map((s) => JSON.stringify(s)).join('\n') + '\n').toBe(trainReal);
  });

  it('holds no identifying value of the frozen test set or the pairs set, so training on it cannot leak them', () => {
    expect(overlapping(trainReal, identifying(loadTestSet().nodes.flatMap((n) => n.spans)))).toEqual([]);
    expect(overlapping(trainReal, identifying(loadPairs().nodes.flatMap((n) => n.spans)))).toEqual([]);
  });

  it('shares no screen with the frozen test set (the pairs set reuses its dumps): text overlap under half', () => {
    const frozen = [...new Set(SCREENS.map((s) => s.from))].map((f) => texts(join(TESTSET_DIR, 'dumps', f)));
    for (const s of TRAIN_REAL_SET.screens) {
      const own = texts(join(TRAIN_REAL_SET.dir, 'dumps', s.from));
      expect(Math.max(...frozen.map((f) => jaccard(own, f)))).toBeLessThan(0.5);
    }
  });
});

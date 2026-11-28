import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadPairs } from '../src/pairs/load';
import { build, buildScreens, type DumpNode, preorder, serialize, TESTSET_DIR } from '../src/testset/build';
import { loadTestSet, runFloor } from '../src/testset/load';
import { identifying, overlapping } from '../src/testset/overlap';
import { SCREENS } from '../src/testset/spec';
import { mateDump } from '../src/realdev/mate';
import { REALDEV_DIR, REALDEV_SET, TRAIN_MATE_DIR, TRAIN_MATE_SET, TRAIN_REAL_DIR, TRAIN_REAL_SET } from '../src/realdev/sets';
import { loadDump } from '../../core/test/support/dump';
import { frozenWordList } from '../src/testset/wordlist';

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

const realdevNodes = readFileSync(join(REALDEV_DIR, 'nodes.jsonl'), 'utf8');

describe('realdev', () => {
  it('is exactly what the spec builds, so nobody edits the labels by hand in the JSONL', () => {
    const result = build(frozenWordList(realdevNodes), REALDEV_SET);
    if (result.kind !== 'ok') throw new Error(result.errors.join('\n'));
    const files = serialize(result.built);
    expect(files.nodes).toBe(realdevNodes);
    expect(files.screens).toBe(readFileSync(join(REALDEV_DIR, 'screens.jsonl'), 'utf8'));
    expect(files.values).toBe(readFileSync(join(REALDEV_DIR, 'values.txt'), 'utf8'));
  });

  it('holds no identifying value of either test set, so tuning on it cannot fit them', () => {
    const screens = readFileSync(join(REALDEV_DIR, 'screens.jsonl'), 'utf8');
    for (const text of [realdevNodes, screens]) {
      expect(overlapping(text, identifying(loadTestSet().nodes.flatMap((n) => n.spans)))).toEqual([]);
      expect(overlapping(text, identifying(loadPairs().nodes.flatMap((n) => n.spans)))).toEqual([]);
    }
  });

  it('shares no dump and no identifying value with train-real, so training on train-real does not fit the dev set', () => {
    const dev = new Set(REALDEV_SET.screens.map((s) => s.from));
    expect(TRAIN_REAL_SET.screens.filter((s) => dev.has(s.from))).toEqual([]);
    expect(overlapping(trainReal, identifying(loadTestSet(REALDEV_DIR).nodes.flatMap((n) => n.spans)))).toEqual([]);
  });

  it('shares no screen with the frozen test set: text overlap under half', () => {
    const frozen = [...new Set(SCREENS.map((s) => s.from))].map((f) => texts(join(TESTSET_DIR, 'dumps', f)));
    for (const f of new Set(REALDEV_SET.screens.map((s) => s.from))) {
      const own = texts(join(REALDEV_DIR, 'dumps', f));
      expect(Math.max(...frozen.map((t) => jaccard(own, t)))).toBeLessThan(0.5);
    }
  });

  it('can be scored: the floor lines up with every dev node (npm run realdev:score)', () => {
    expect(runFloor(loadTestSet(REALDEV_DIR)).kind).toBe('ok');
  });
});

const trainMate = readFileSync(join(TRAIN_MATE_DIR, 'screens.jsonl'), 'utf8');

interface MateNode {
  attributes: Record<string, string>;
  children?: MateNode[];
}

function mateNodes(n: MateNode): MateNode[] {
  return [n, ...(n.children ?? []).flatMap(mateNodes)];
}

describe('train-mate', () => {
  it('reads a Mate dumpLayout file as the screen reader would: the app window only, every node, its flags', () => {
    const json = readFileSync(join(TRAIN_MATE_DIR, 'dumps', 'mate-calendar-location-search.json'), 'utf8');
    const window = mateNodes((JSON.parse(json) as MateNode).children?.[0] as MateNode);
    const screen = loadDump(mateDump(json), { keyHints: false }).screen;
    expect(screen.app).toBe('com.huawei.hmos.calendar');
    expect(screen.nodes.map((n) => n.text)).toEqual(window.map((n) => n.attributes.text ?? ''));
    expect(screen.nodes.map((n) => n.flags.includes('clickable'))).toEqual(
      window.map((n) => n.attributes.clickable === 'true'),
    );
    const [x1, y1, x2, y2] = screen.nodes[0].bounds;
    expect([x1, y1, x2, y2]).toEqual([0, 137, 1280, 1733]);
  });

  it('is exactly what the spec builds', () => {
    const built = buildScreens(TRAIN_MATE_SET);
    if (built.kind !== 'ok') throw new Error(built.errors.join('\n'));
    expect(built.screens.map((s) => JSON.stringify(s)).join('\n') + '\n').toBe(trainMate);
  });

  it('holds no identifying value of the frozen set, the pairs set or realdev', () => {
    expect(overlapping(trainMate, identifying(loadTestSet().nodes.flatMap((n) => n.spans)))).toEqual([]);
    expect(overlapping(trainMate, identifying(loadPairs().nodes.flatMap((n) => n.spans)))).toEqual([]);
    expect(overlapping(trainMate, identifying(loadTestSet(REALDEV_DIR).nodes.flatMap((n) => n.spans)))).toEqual([]);
  });
});

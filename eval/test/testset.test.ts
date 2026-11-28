import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { RawScreen } from '../../core/src/result';
import { build, serialize, TESTSET_DIR } from '../src/testset/build';
import { alignMasked, floorHidden } from '../src/testset/floor';
import { loadTestSet, parsePredictions, runFloor } from '../src/testset/load';
import { parseMarkup } from '../src/testset/markup';
import { identifying, overlapping } from '../src/testset/overlap';
import { atBudget, type Hidden, scoreNodes, type System, systemHidden, thresholdText } from '../src/testset/score';
import type { TestNode } from '../src/testset/types';
import { frozenWordList } from '../src/testset/wordlist';

// The sha256 of nodes.jsonl at the freeze (README.md). A change to the test set after the freeze must be a
// deliberate, documented one: it changes this line.
const FROZEN_NODES_SHA256 = '56c5c57f1520ff050d7540a90e18c323b3d106b73e394e29282940778ebdec6c';

const set = loadTestSet();

function screen(texts: string[]): RawScreen {
  return {
    kind: 'ok',
    app: 'org.example.chat',
    nodes: texts.map((text, id) => {
      const bounds = [0, id * 40, 360, id * 40 + 30];
      return { id, role: 'Text', text, hint: '', bounds, flags: [], parent: -1 };
    }),
  };
}

function node(text: string): TestNode {
  const parsed = parseMarkup(text);
  if (parsed.kind !== 'ok') throw new Error(parsed.reason);
  return {
    kind: 'node',
    id: 's:0',
    screen: 's',
    node: 0,
    app: 'org.example.chat',
    text: parsed.text,
    personal: parsed.spans.length > 0,
    spans: parsed.spans.map((s) => ({ ...s, source: 'test', wordName: s.value === 'Rose Hall', onWordList: false })),
    context: { role: 'Text', hint: '', flags: [], label: '', parentRole: '', before: [], after: [] },
  };
}

const hiding =
  (...ranges: [number, number][]): Hidden =>
  (n) => {
    const h = new Array<boolean>(n.text.length).fill(false);
    for (const [a, b] of ranges) for (let k = a; k < b; k++) h[k] = true;
    return h;
  };

describe('the frozen test set', () => {
  it('is exactly what the spec builds, so nobody edits the labels by hand in the JSONL', () => {
    const result = build(frozenWordList(readFileSync(join(TESTSET_DIR, 'nodes.jsonl'), 'utf8')));
    if (result.kind !== 'ok') throw new Error(result.errors.join('\n'));
    const files = serialize(result.built);
    expect(files.nodes).toBe(readFileSync(join(TESTSET_DIR, 'nodes.jsonl'), 'utf8'));
    expect(files.screens).toBe(readFileSync(join(TESTSET_DIR, 'screens.jsonl'), 'utf8'));
    expect(files.values).toBe(readFileSync(join(TESTSET_DIR, 'values.txt'), 'utf8'));
  });

  it('has not changed since the freeze, so every model is scored on the same nodes', () => {
    const sha = createHash('sha256').update(readFileSync(join(TESTSET_DIR, 'nodes.jsonl'))).digest('hex');
    expect(sha).toBe(FROZEN_NODES_SHA256);
  });

  it('has a hand-checked size and a common-word-name slice big enough to measure', () => {
    expect(set.nodes.length).toBeGreaterThanOrEqual(200);
    expect(set.nodes.filter((n) => n.personal).length).toBeGreaterThanOrEqual(100);
    expect(set.nodes.flatMap((n) => n.spans).filter((s) => s.wordName).length).toBeGreaterThanOrEqual(20);
  });

  it("places the floor's every hidden character on every node, so the floor's numbers are real", () => {
    expect(runFloor(set).kind).toBe('ok');
  });
});

describe('placing the masker output back on the text', () => {
  it('hides exactly the name and the amount with its currency, and keeps the words around them', () => {
    const raw = screen(['Please pay 120.00 EUR to Ola Zielinska']);
    const a = floorHidden(raw).get(0);
    if (a?.kind !== 'ok') throw new Error('misaligned');
    const shown = [...raw.nodes[0].text].map((c, i) => (a.hidden[i] ? '#' : c)).join('');
    expect(shown).toBe('Please pay ########## to #############');
  });

  it('puts a handle over its own value when a separator also sits inside the value', () => {
    const values: Record<string, string> = { '<TEXT_1>': 'sono', '<TEXT_2>': 'Giuseppe Bianchi' };
    const a = alignMasked('sono Giuseppe Bianchi', '<TEXT_1> <TEXT_2>', (h) => values[h]);
    if (a.kind !== 'ok') throw new Error('misaligned');
    expect(a.hidden.map((h) => (h ? 1 : 0)).join('')).toBe('111101111111111111111');
  });

  it('reports a masked text that does not fit the raw text instead of guessing', () => {
    expect(alignMasked('Hello Rose', 'Hi <TEXT_1>', () => 'Rose').kind).toBe('misaligned');
  });
});

describe('scoring', () => {
  it('counts a name as leaked when only its first word is hidden', () => {
    const n = node('Say hi to [[NAME:Grace Field]] from me');
    const s = scoreNodes([n], hiding([10, 15]));
    expect([s.leaked, s.values]).toEqual([1, 1]);
  });

  it('counts a value as protected when all its letters and digits are hidden, separators shown', () => {
    const n = node('IBAN [[IBAN:FI29 1099 5000 1745 82]]');
    const s = scoreNodes([n], hiding([5, 9], [10, 14], [15, 19], [20, 24], [25, 27]));
    expect(s.leaked).toBe(0);
  });

  it('counts each harmless word that loses a character as hidden', () => {
    const n = node('Yes, see you at the hall at 7, [[NAME:Rose Hall]]');
    const s = scoreNodes([n], hiding([20, 24], [31, 40]));
    expect([s.harmlessHidden, s.harmless]).toEqual([1, 8]);
    expect(s.wordNames).toEqual({ of: 1, leaked: 0 });
  });
});

describe('systems and thresholds', () => {
  const nodes = [node('Call [[NAME:Rose Hall]] at the hall'), node('Lunch with [[NAME:Bill Mark]] today')].map((n, i) => ({
    ...n,
    id: `s:${i}`,
  }));
  const floor: Hidden = () => [];
  const model: System = {
    name: 'm',
    withFloor: true,
    predictions: new Map([
      ['s:0', { id: 's:0', spans: [{ start: 5, end: 14, score: 0.9 }, { start: 22, end: 26, score: 0.4 }] }],
      ['s:1', { id: 's:1', spans: [{ start: 11, end: 20, score: 0.6 }] }],
    ]),
  };

  it('on top of the floor never hides less than the floor', () => {
    const n = nodes[0];
    const floorAll: Hidden = (x) => new Array<boolean>(x.text.length).fill(true);
    expect(systemHidden(model, floorAll, 1)(n).every((h) => h)).toBe(true);
  });

  it('at matched over-masking takes the most hiding that stays within the harmless-word budget', () => {
    const op = atBudget(nodes, model, floor, 0);
    expect(op).toMatchObject({ kind: 'ok', threshold: 0.6, score: { leaked: 0, harmlessHidden: 0 } });
    expect(atBudget(nodes, model, floor, 1)).toMatchObject({ kind: 'ok', threshold: 0.4 });
  });

  it('at matched over-masking says there is no point when even its least hiding is over the budget', () => {
    const floorAll: Hidden = (x) => new Array<boolean>(x.text.length).fill(true);
    const op = atBudget(nodes, model, floorAll, 0);
    expect(op.kind).toBe('over_budget');
  });

  it('prints a matched threshold that, fed back as --threshold, gives the same score', () => {
    const close: System = {
      name: 'c',
      withFloor: false,
      predictions: new Map([
        ['s:0', { id: 's:0', spans: [{ start: 5, end: 14, score: 0.99990390 }, { start: 22, end: 26, score: 0.9996 }] }],
      ]),
    };
    const op = atBudget(nodes, close, floor, 0);
    if (op.kind !== 'ok') throw new Error('expected a matched point');
    const again = scoreNodes(nodes, systemHidden(close, floor, Number(thresholdText(op.threshold))));
    expect(again).toEqual(op.score);
  });

  it('reads prediction offsets as code points, as Python writes them', () => {
    const n = { ...node('😀 [[NAME:Aino]]'), id: 's:0' };
    const spans = [{ start: 2, end: 6, score: 1 }];
    const sys: System = { name: 'p', withFloor: false, predictions: new Map([['s:0', { id: 's:0', spans }]]) };
    expect(scoreNodes([n], systemHidden(sys, floor, 0.5)).leaked).toBe(0);
  });

  it('refuses a prediction file with an id the test set does not have', () => {
    const r = parsePredictions('{"id":"nope:1","spans":[]}\n', set.nodes);
    expect(r.kind).toBe('invalid');
  });
});

describe('disjointness check', () => {
  it('finds a test-set IBAN in training text written without spaces, and ignores lone given names', () => {
    const values = identifying(set.nodes.flatMap((n) => n.spans));
    expect(values.some((v) => v.value === 'Rose')).toBe(false);
    expect(overlapping('{"text":"pay to RO48RNCB0082044712930001 now"}', values)).toEqual(['RO48 RNCB 0082 0447 1293 0001']);
  });
});

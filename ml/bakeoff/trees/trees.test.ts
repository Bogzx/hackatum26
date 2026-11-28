// Run: ml/model/js/node_modules/.bin/tsx --test ml/bakeoff/trees/trees.test.ts
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { defaultWords } from '../../../core/src/masker';
import { RawNode, RawScreen } from '../../../core/src/result';
import { screenRows } from './features';
import { Trees } from './model';

function node(id: number, role: string, text: string, y: number): RawNode {
  return { id: id, role: role, text: text, hint: '', bounds: [0, y, 700, y + 80], flags: [],
    parent: id === 0 ? -1 : 0 } as RawNode;
}

function thread(sender: string): RawScreen {
  return { nodes: [node(0, 'Column', '', 0), node(1, 'Text', sender, 100),
    node(2, 'Text', `Please call ${sender} about the new door`, 200)] } as unknown as RawScreen;
}

test('a word the floor hides reaches the features as its shape only', () => {
  const words = defaultWords();
  assert.ok(!words.has('Zorvak') && !words.has('Quimbo'), 'the test needs two masked words');
  const a = screenRows(thread('Zorvak'), words, new Map());
  const b = screenRows(thread('Quimbo'), words, new Map());
  assert.ok(a.rows.length > 0);
  assert.deepEqual(a.rows, b.rows);
});

test('every candidate gets one vector of the same length', () => {
  const sr = screenRows(thread('Rose'), defaultWords(), new Map());
  assert.equal(sr.rows.length, sr.candidates.length);
  for (const row of sr.rows) {
    assert.equal(row.length, sr.spec.names.length);
  }
  assert.equal(new Set(sr.spec.names).size, sr.spec.names.length);
});

test('a cut-off model file is refused instead of scoring wrongly', () => {
  const blob = new Uint8Array([66, 70, 71, 66, 1, 0, 4, 0, 0, 0, 255, 255]);
  assert.throws(() => new Trees(blob), /truncated/);
});

// Call-log rows: a name, then the call's direction, which is the same word in every row.
function callLog(flat: boolean): RawScreen {
  const nodes = [node(0, 'Column', '', 0), node(1, 'List', '', 0)];
  ['Will', 'Field', 'River'].forEach((name, i) => {
    const row = nodes.length;
    const y = 100 + 200 * i;
    if (!flat) {
      nodes.push({ ...node(row, 'ListItem', '', y), parent: 1 });
    }
    for (const [text, dy] of [[name, 0], ['Missed', 90]] as [string, number][]) {
      nodes.push({ ...node(nodes.length, 'Text', text, y + dy), parent: flat ? 0 : row,
        bounds: [dy === 0 ? 20 : 400, y + dy, 700, y + dy + 80] });
    }
  });
  return { nodes: nodes } as unknown as RawScreen;
}

for (const flat of [false, true]) {
  test(`a word repeated in its slot of every row is told apart from one that varies (${flat ? 'flat' : 'tree'})`, () => {
    const sr = screenRows(callLog(flat), defaultWords(), new Map());
    const col = sr.spec.names.indexOf('sib_at_pos_share');
    const of = (word: string): number[] =>
      sr.rows.filter((_, i) => sr.candidates[i].candidate.text === word).map((r) => r[col]);
    assert.deepEqual(of('Missed'), [1000, 1000, 1000]);
    assert.deepEqual([...of('Will'), ...of('Field'), ...of('River')], [0, 0, 0]);
  });
}

// A one-split model on column col: x <= 0 scores low, else high.
function stump(col: number): Uint8Array {
  const b = new DataView(new ArrayBuffer(24));
  [66, 70, 71, 66].forEach((c, i) => b.setUint8(i, c));
  b.setUint16(4, 1, true);
  b.setUint32(6, 14, true);
  b.setUint16(10, col, true);
  b.setUint16(12, 10, true);
  b.setInt16(14, 0, true);
  b.setUint16(16, 0xffff, true);
  b.setFloat16(18, -1, true);
  b.setUint16(20, 0xffff, true);
  b.setFloat16(22, 1, true);
  return new Uint8Array(b.buffer);
}

test('a model that reads the name prior is not run without its table', () => {
  const dir = mkdtempSync(join(tmpdir(), 'trees-'));
  const screens = join(dir, 's.jsonl');
  writeFileSync(screens, JSON.stringify({ screen: 's', raw: thread('Rose') }) + '\n');
  const names = screenRows(thread('Rose'), defaultWords(), new Map()).spec.names;
  const run = (column: string): number | null => {
    const model = join(dir, column + '.bfgb');
    writeFileSync(model, stump(names.indexOf(column)));
    return spawnSync(process.execPath, [...process.execArgv, join(import.meta.dirname, 'predict.ts'), screens, model,
      '-', '--repeat', '1']).status;
  };
  assert.deepEqual([...new Trees(stump(7)).used()], [7]);
  assert.equal(run('cand_len'), 0);
  assert.notEqual(run('cand_pi'), 0);
});

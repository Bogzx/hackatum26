// The plain-code runner must give PyTorch's score for every weight encoding, or the model on the phone is not the
// model that was measured. Fixtures: py/size/golden.py fixtures (small random models, PyTorch's own scores).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadModel, Model, score } from '../src/runner';

const dir = new URL('../../golden/runner/', import.meta.url);

interface Case {
  file: string;
  ids: number[][];
  p: number[];
}

const cases = JSON.parse(readFileSync(new URL('cases.json', dir), 'utf8')) as Case[];

function bytes(file: string): ArrayBuffer {
  const b = readFileSync(new URL(file, dir));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

function model(file: string): Model {
  const r = loadModel(bytes(file));
  if (r.kind !== 'ok') {
    throw new Error(r.reason);
  }
  return r.model;
}

describe('runner', () => {
  it.each(cases)('scores like PyTorch on $file', (c) => {
    const m = model(c.file);
    c.ids.forEach((row, i) => {
      const r = score(m, Int32Array.from(row));
      expect(r.kind).toBe('ok');
      expect(r.kind === 'ok' && Math.abs(r.p - c.p[i])).toBeLessThan(1e-5);
    });
  });

  it('refuses a file that is cut off or not a weight file, instead of scoring with it', () => {
    const whole = bytes(cases[0].file);
    expect(loadModel(whole.slice(0, whole.byteLength - 40)).kind).toBe('bad_file');
    expect(loadModel(new ArrayBuffer(64)).kind).toBe('bad_file');
  });

  it('refuses ids that did not come from the encoder', () => {
    const m = model(cases[0].file);
    expect(score(m, new Int32Array(63)).kind).toBe('bad_ids');
    expect(score(m, new Int32Array(64).fill(8192)).kind).toBe('bad_ids');
  });
});

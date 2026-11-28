// The plain-code runner against PyTorch, and its speed in Node.
//
// tsx src/runner-cli.ts <model.bfw> <candidates prefix> [<torch scores.f32>] [--screens <prefix>]
// <prefix>.ids.bin holds N x 64 int32 ids (ids-cli.ts). With a score file (N float32, size/golden.py) it prints the
// largest and mean |difference|. --screens <prefix> times whole screens: all candidates of each screen of
// <prefix>.meta.jsonl, one after another on one thread, after one warm-up pass.

import { readFileSync } from 'node:fs';
import { loadModel, Model, score } from './runner';

function ints(path: string): Int32Array {
  const b = readFileSync(path);
  return new Int32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

function floats(path: string): Float32Array {
  const b = readFileSync(path);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

function run(model: Model, ids: Int32Array, i: number): number {
  const r = score(model, ids.subarray(i * 64, (i + 1) * 64));
  if (r.kind !== 'ok') {
    throw new Error(r.reason);
  }
  return r.p;
}

const argv = process.argv.slice(2);
const at = argv.indexOf('--screens');
const screensPrefix = at >= 0 ? argv.splice(at, 2)[1] : '';
const [modelPath, prefix, torchPath] = argv;

const file = readFileSync(modelPath);
const t0 = performance.now();
const loaded = loadModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
if (loaded.kind !== 'ok') {
  throw new Error(loaded.reason);
}
const loadMs = performance.now() - t0;
const out: Record<string, number | string> = { model: modelPath, bytes: file.byteLength, load_ms: +loadMs.toFixed(1) };

if (torchPath !== undefined) {
  const ids = ints(prefix + '.ids.bin');
  const want = floats(torchPath);
  if (want.length * 64 !== ids.length) {
    throw new Error(`${want.length} scores for ${ids.length / 64} candidates`);
  }
  let max = 0;
  let sum = 0;
  for (let i = 0; i < want.length; i++) {
    const diff = Math.abs(run(loaded.model, ids, i) - want[i]);
    max = Math.max(max, diff);
    sum += diff;
  }
  Object.assign(out, { candidates: want.length, max_abs_diff: max, mean_abs_diff: sum / want.length });
}

if (screensPrefix.length > 0) {
  const ids = ints(screensPrefix + '.ids.bin');
  const screens = new Map<string, number[]>();
  readFileSync(screensPrefix + '.meta.jsonl', 'utf8').split('\n').filter((l) => l.length > 0).forEach((l, i) => {
    const key = (JSON.parse(l) as { screen: string }).screen;
    screens.set(key, [...(screens.get(key) ?? []), i]);
  });
  const rows = [...screens.values()];
  rows.flat().forEach((i) => run(loaded.model, ids, i)); // warm-up: the JIT compiles the loops
  const ms: number[] = [];
  let candidates = 0;
  for (let rep = 0; rep < 3; rep++) {
    for (const screen of rows) {
      const start = performance.now();
      screen.forEach((i) => run(loaded.model, ids, i));
      ms.push(performance.now() - start);
      candidates += screen.length;
    }
  }
  const total = ms.reduce((a, b) => a + b, 0);
  ms.sort((a, b) => a - b);
  Object.assign(out, {
    screens: rows.length,
    candidates_per_screen: +(candidates / ms.length).toFixed(1),
    ms_per_candidate: +(total / candidates).toFixed(3),
    ms_per_screen_median: +ms[Math.floor(ms.length / 2)].toFixed(2),
    ms_per_screen_mean: +(total / ms.length).toFixed(2),
    ms_per_screen_p95: +ms[Math.floor(ms.length * 0.95)].toFixed(2),
    ms_per_48_candidates: +((48 * total) / candidates).toFixed(2),
    node: process.version,
  });
}
console.log(JSON.stringify(out));

// The product path on a host: screens -> candidates -> features -> trees, one prediction file and the time per
// screen (single thread). Also the parity check against gbdt.py's predictions of the same screens.
//
// tsx predict.ts <screens.jsonl> <model.bfgb> <pi.json, or - for a model without prior columns> [--out pred.jsonl]
//   [--nodes nodes.jsonl: write only these scored nodes] [--check gbdt-pred.jsonl] [--repeat 5]

import { readFileSync, writeFileSync } from 'node:fs';
import { defaultWords } from '../../../core/src/masker';
import { RawScreen } from '../../../core/src/result';
import { loadPi, readsPi, screenRows } from './features';
import { Trees } from './model';

interface Span {
  start: number;
  end: number;
  score: number;
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

function lines(path: string): string[] {
  return readFileSync(path, 'utf8').split('\n').filter((l) => l.trim().length > 0);
}

const [screensPath, modelPath, piPath] = process.argv.slice(2, 5);
const words = defaultWords();
const pi = loadPi(piPath);
const trees = new Trees(readFileSync(modelPath));
const screens = lines(screensPath).map((l) => JSON.parse(l) as { screen: string; raw?: RawScreen })
  .filter((r) => r.raw !== undefined);
const used = trees.used();
const pred = new Map<string, Span[]>();
const times: number[] = [];
const repeat = Number(arg('--repeat', '5'));
let candidates = 0;
for (let r = 0; r < repeat; r++) {
  for (const s of screens) {
    const t0 = process.hrtime.bigint();
    const sr = screenRows(s.raw as RawScreen, words, pi);
    if (piPath === '-') {
      const needs = [...used].find((i) => i < sr.spec.names.length && readsPi(sr.spec.names[i]));
      if (needs !== undefined) {
        throw new Error('this model reads the name prior (column ' + sr.spec.names[needs] + '): give its pi.json');
      }
    }
    const scores = sr.rows.map((row) => trees.predict(row));
    times.push(Number(process.hrtime.bigint() - t0) / 1e6);
    if (r === 0) {
      candidates += scores.length;
      sr.candidates.forEach((nc, i) => {
        const c = nc.candidate;
        const start = Array.from(c.nodeText.substring(0, c.start)).length;
        const key = s.screen + ':' + nc.node;
        const spans = pred.get(key) ?? [];
        spans.push({ start: start, end: start + Array.from(c.text).length, score: scores[i] });
        pred.set(key, spans);
      });
    }
  }
}
times.sort((a, b) => a - b);
const at = (q: number): string => times[Math.min(times.length - 1, Math.floor(q * times.length))].toFixed(3);
console.log(`${screens.length} screens x ${repeat}, ${candidates} candidates, ms per screen: median ${at(0.5)}, ` +
  `p90 ${at(0.9)}, max ${at(1)}, mean ${(times.reduce((a, b) => a + b, 0) / times.length).toFixed(3)}`);

if (arg('--out', '').length > 0) {
  const nodes = arg('--nodes', '');
  const wanted = nodes.length === 0 ? undefined : new Set(lines(nodes)
    .map((l) => JSON.parse(l) as { kind: string; id: string }).filter((n) => n.kind === 'node').map((n) => n.id));
  const kept = [...pred].filter(([id]) => wanted === undefined || wanted.has(id));
  writeFileSync(arg('--out', ''), kept.map(([id, spans]) => JSON.stringify({ id, spans })).join('\n') + '\n');
}
if (arg('--check', '').length > 0) {
  let worst = 0;
  let n = 0;
  for (const l of lines(arg('--check', ''))) {
    const p = JSON.parse(l) as { id: string; spans: Span[] };
    for (const want of p.spans) {
      const got = pred.get(p.id)?.find((s) => s.start === want.start && s.end === want.end);
      if (got === undefined) {
        throw new Error(`no candidate ${p.id} ${want.start}-${want.end}`);
      }
      worst = Math.max(worst, Math.abs(got.score - want.score));
      n++;
    }
  }
  console.log(`parity: ${n} candidates, largest score difference ${worst.toExponential(2)}`);
  process.exitCode = worst > 1e-2 ? 1 : 0;
}

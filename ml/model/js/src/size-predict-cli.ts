// A BFW1 model's prediction file for a set in the frozen set's format, with nothing but plain code: this checkout's
// candidates and encoder (scripts/ml/frozen_candidates.ts, as the phone sends them) and runner.ts.
//
//   cd eval && npx tsx ../ml/model/js/src/size-predict-cli.ts <set dir> <model.bfw> <out.jsonl> <encoding core>
//
// Writes <out.jsonl> (one line per node: {"id", "spans": [{"start", "end", "score"}]}) and <out>.meta.json, whose
// "encoding_core" makes eval's scorers refuse the file under a core with other candidates. Reads the set's nodes only
// for their ids and the screens; no label is read. Prints the sha256 of both inputs and the output.

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { defaultWords } from '../../../../core/src/masker';
import { frozenCandidates, FrozenScreen } from '../../../../scripts/ml/frozen_candidates';
import { loadModel, score } from './runner';

function jsonLines(path: string): Record<string, unknown>[] {
  return readFileSync(path, 'utf8').split('\n').filter((l) => l.trim() !== '').map((l) => JSON.parse(l));
}

function sha256(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

const [dir, modelPath, out, core] = process.argv.slice(2);
if (core === undefined || !out.endsWith('.jsonl')) {
  throw new Error('usage: size-predict-cli.ts <set dir> <model.bfw> <out.jsonl> <encoding core>');
}
const file = readFileSync(modelPath);
const loaded = loadModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
if (loaded.kind !== 'ok') {
  throw new Error(`${modelPath}: ${loaded.reason}`);
}
const scored = new Set(jsonLines(join(dir, 'nodes.jsonl')).filter((n) => n.kind === 'node').map((n) => n.id as string));
const screens = jsonLines(join(dir, 'screens.jsonl')).filter((s) => s.kind === 'screen') as unknown as FrozenScreen[];
const { lines } = frozenCandidates(screens, scored, defaultWords());
const nodes = new Map<string, { start: number; end: number; score: number }[]>();
for (const c of lines) {
  const r = score(loaded.model, Int32Array.from(c.ids));
  if (r.kind !== 'ok') {
    throw new Error(`${c.id}: ${r.reason}`);
  }
  const spans = nodes.get(c.id) ?? [];
  spans.push({ start: c.start, end: c.end, score: r.p });
  nodes.set(c.id, spans);
}
const text = [...nodes].map(([id, spans]) => JSON.stringify({ id, spans }) + '\n').join('');
writeFileSync(out, text);
const meta = { encoding_core: core, model: basename(modelPath), model_sha256: sha256(file), runner: 'runner.ts',
  candidates: lines.length };
writeFileSync(out.replace(/\.jsonl$/, '.meta.json'), JSON.stringify(meta, null, 1) + '\n');
console.log(JSON.stringify({ out, ...meta, sha256: sha256(text) }));

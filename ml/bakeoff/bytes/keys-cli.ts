// Screens -> candidates -> the 64 pii-encode-v3 keys of each candidate, before hashing. Same candidates, order and
// negative sampling as ml/model/js/src/ids-cli.ts (same --keep-neg and --seed give the same rows), so the keys line up
// with an ids-cli run's .ids.bin / .labels.bin / .meta.jsonl row for row.
//
// tsx keys-cli.ts <screens.jsonl> <out-prefix> [--keep-neg 1.0] [--seed 0]
// Writes <prefix>.keys.jsonl: one JSON array of 64 strings per candidate.

import { createReadStream, createWriteStream, WriteStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { defaultWords } from '../../../core/src/masker';
import { RawScreen } from '../../../core/src/result';
import { askedCandidates } from '../../model/js/src/candidates';
import { candidateKeys } from '../../model/js/src/encode';

interface Value {
  node: number;
  start: number;
  end: number;
  type: string;
}

interface ScreenRecord {
  raw?: RawScreen;
  values?: Value[];
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

function cpIndex(text: string, i: number): number {
  return Array.from(text.substring(0, i)).length;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function write(ws: WriteStream, s: string): Promise<void> {
  return new Promise((resolve) => {
    if (ws.write(s)) {
      resolve();
    } else {
      ws.once('drain', () => resolve());
    }
  });
}

async function main(): Promise<void> {
  const input = process.argv[2];
  const prefix = process.argv[3];
  const keepNeg = Number(arg('--keep-neg', '1.0'));
  const rand = rng(Number(arg('--seed', '0')));
  const words = defaultWords();
  const out = createWriteStream(prefix + '.keys.jsonl');
  let n = 0;
  const lines = createInterface({ input: createReadStream(input), crlfDelay: Infinity });
  for await (const line of lines) {
    if (line.trim().length === 0) {
      continue;
    }
    const rec = JSON.parse(line) as ScreenRecord;
    if (rec.raw === undefined) {
      continue;
    }
    const values = rec.values ?? [];
    let buf = '';
    for (const nc of askedCandidates(rec.raw, words)) {
      const c = nc.candidate;
      const k = candidateKeys(c, words);
      if (k.kind !== 'ok') {
        continue;
      }
      const s = cpIndex(c.nodeText, c.start);
      const end = s + Array.from(c.text).length;
      let type = '';
      for (const v of values) {
        if (v.node === nc.node && v.start < end && s < v.end) {
          type = v.type;
          break;
        }
      }
      const label = type.length > 0 ? 1 : 0;
      if (label === 0 && keepNeg < 1 && rand() >= keepNeg) {
        continue;
      }
      buf += JSON.stringify(k.keys) + '\n';
      n++;
    }
    await write(out, buf);
  }
  await new Promise<void>((resolve) => out.end(() => resolve()));
  process.stdout.write(`${n} candidates\n`);
}

void main();

// Screens -> candidates -> pii-encode-v3 ids, with labels when the screens carry values. Product code only (core's
// candidateSet, controlLabels and encodeCandidate, the phone's own path), so the trainer sees what the phone sends:
// at most 48 candidates per screen, no control label, the words the floor masks only as their shape.
//
// tsx src/ids-cli.ts <screens.jsonl> <out-prefix> [--vocab 8192] [--keep-neg 1.0] [--seed 0]
// Writes <prefix>.ids.bin (int32, N x 64, little-endian), <prefix>.labels.bin (uint8: 1 personal, 0 not) and
// <prefix>.meta.jsonl (one line per candidate: screen, node, cp start/end in the node text, word, type of the
// value it lies in or '', template, lang). Negatives are kept with probability --keep-neg (seeded).

import { createReadStream, createWriteStream, WriteStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { defaultWords } from '../../../../core/src/masker';
import { RawScreen } from '../../../../core/src/result';
import { askedCandidates } from './candidates';
import { encodeCandidate, SEQ_LEN } from '../../../../core/src/pii-encode';

interface Value {
  node: number;
  start: number; // code points
  end: number;
  type: string;
}

interface ScreenRecord {
  screen: string;
  template?: string;
  lang?: string;
  raw: RawScreen;
  values?: Value[];
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

// UTF-16 index -> code point index, for one text.
function cpIndex(text: string, i: number): number {
  return Array.from(text.substring(0, i)).length;
}

// mulberry32, so the negative sampling is the same on every run.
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

function write(ws: WriteStream, buf: Buffer): Promise<void> {
  return new Promise((resolve) => {
    if (ws.write(buf)) {
      resolve();
    } else {
      ws.once('drain', () => resolve());
    }
  });
}

async function main(): Promise<void> {
  const input = process.argv[2];
  const prefix = process.argv[3];
  const vocab = Number(arg('--vocab', '8192'));
  const keepNeg = Number(arg('--keep-neg', '1.0'));
  const rand = rng(Number(arg('--seed', '0')));
  const words = defaultWords();
  const ids = createWriteStream(prefix + '.ids.bin');
  const labels = createWriteStream(prefix + '.labels.bin');
  const meta = createWriteStream(prefix + '.meta.jsonl');
  let n = 0;
  let pos = 0;
  let screens = 0;
  const lines = createInterface({ input: createReadStream(input), crlfDelay: Infinity });
  for await (const line of lines) {
    if (line.trim().length === 0) {
      continue;
    }
    const rec = JSON.parse(line) as ScreenRecord & { kind?: string };
    if (rec.raw === undefined) {
      continue;
    }
    screens++;
    const values = rec.values ?? [];
    const idBuf: number[] = [];
    const labBuf: number[] = [];
    let metaOut = '';
    for (const nc of askedCandidates(rec.raw, words)) {
      const c = nc.candidate;
      const node = nc.node;
      const e = encodeCandidate(c, words, vocab);
      if (e.kind !== 'ok') {
        continue;
      }
      const s = cpIndex(c.nodeText, c.start);
      const end = s + Array.from(c.text).length;
      let type = '';
      for (const v of values) {
        if (v.node === node && v.start < end && s < v.end) {
          type = v.type;
          break;
        }
      }
      const label = type.length > 0 ? 1 : 0;
      if (label === 0 && keepNeg < 1 && rand() >= keepNeg) {
        continue;
      }
      for (const id of e.ids) {
        idBuf.push(id);
      }
      labBuf.push(label);
      pos += label;
      n++;
      metaOut += JSON.stringify({
        screen: rec.screen, node: node, start: s, end: end, word: c.text, type: type,
        template: rec.template ?? '', lang: rec.lang ?? '',
      }) + '\n';
    }
    await write(ids, Buffer.from(new Int32Array(idBuf).buffer));
    await write(labels, Buffer.from(new Uint8Array(labBuf).buffer));
    await write(meta, Buffer.from(metaOut));
  }
  for (const ws of [ids, labels, meta]) {
    await new Promise<void>((resolve) => ws.end(() => resolve()));
  }
  process.stdout.write(`${screens} screens, ${n} candidates (${pos} personal), seqLen ${SEQ_LEN}, vocab ${vocab}\n`);
}

void main();

// Screens -> pii-screen-v1 windows for the whole-screen tagger (D2), with a label per token. Product code only
// (core's masked view through screen-encode.ts), so the trainer sees what the phone would send.
//
// tsx src/screen-ids-cli.ts <screens.jsonl> <out-prefix> [--vocab 8192]
// Writes <prefix>.ids.bin (int32, W x 128, little-endian), <prefix>.labels.bin (int8, W x 128: 1 personal,
// 0 not, -1 not a candidate), <prefix>.kind.bin (uint8, W x 128, see keyKind) and <prefix>.meta.jsonl (one line per candidate, in screen order: screen, node,
// cp start/end in the node text, word, type of the value it lies in or '', template, lang, row (window index in
// the file) and pos, the position that scores it). Only that position is labelled; another occurrence of the
// candidate in an overlapping window stays -1.

import { createReadStream, createWriteStream, WriteStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { defaultWords } from '../../../../core/src/masker';
import { RawScreen } from '../../../../core/src/result';
import { encodeScreen, SCREEN_SEQ } from './screen-encode';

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

function cpIndex(text: string, i: number): number {
  return Array.from(text.substring(0, i)).length;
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

// 0 CLS/SEP/PAD, 1 node header, 2 node text, 3 screen gist: lets the trainer drop structure or gist tokens.
function keyKind(k: string): number {
  if (k.startsWith('[')) {
    return 0;
  }
  if (k.startsWith('h:')) {
    return 1;
  }
  return k.startsWith('g:') || k.startsWith('gy:') ? 3 : 2;
}

async function main(): Promise<void> {
  const input = process.argv[2];
  const prefix = process.argv[3];
  const vocab = Number(arg('--vocab', '8192'));
  const words = defaultWords();
  const ids = createWriteStream(prefix + '.ids.bin');
  const labels = createWriteStream(prefix + '.labels.bin');
  const meta = createWriteStream(prefix + '.meta.jsonl');
  const kinds = createWriteStream(prefix + '.kind.bin');
  let rows = 0;
  let screens = 0;
  let cands = 0;
  let pos = 0;
  let multi = 0;
  const lines = createInterface({ input: createReadStream(input), crlfDelay: Infinity });
  for await (const line of lines) {
    if (line.trim().length === 0) {
      continue;
    }
    const rec = JSON.parse(line) as ScreenRecord;
    if (rec.raw === undefined) {
      continue;
    }
    screens++;
    const values = rec.values ?? [];
    const texts = new Map<number, string>();
    for (const n of rec.raw.nodes) {
      texts.set(n.id, n.text);
    }
    const e = encodeScreen(rec.raw, words, vocab);
    if (e.windows.length > 1) {
      multi++;
    }
    const lab = new Int8Array(e.windows.length * SCREEN_SEQ).fill(-1);
    const typeOf: string[] = [];
    let metaOut = '';
    for (const s of e.slots) {
      const text = texts.get(s.node) ?? '';
      const cs = cpIndex(text, s.start);
      const ce = cpIndex(text, s.end);
      let type = '';
      for (const v of values) {
        if (v.node === s.node && v.start < ce && cs < v.end) {
          type = v.type;
          break;
        }
      }
      typeOf.push(type);
      metaOut += JSON.stringify({
        screen: rec.screen, node: s.node, start: cs, end: ce, word: text.substring(s.start, s.end), type: type,
        template: rec.template ?? '', lang: rec.lang ?? '', row: rows + s.window, pos: s.pos,
      }) + '\n';
      cands++;
      pos += type.length > 0 ? 1 : 0;
    }
    for (let i = 0; i < e.slots.length; i++) {
      const s = e.slots[i];
      lab[s.window * SCREEN_SEQ + s.pos] = typeOf[i].length > 0 ? 1 : 0;
    }
    const flat = new Int32Array(e.windows.length * SCREEN_SEQ);
    const kind = new Uint8Array(e.windows.length * SCREEN_SEQ);
    for (let w = 0; w < e.windows.length; w++) {
      flat.set(e.windows[w], w * SCREEN_SEQ);
      for (let i = 0; i < SCREEN_SEQ; i++) {
        kind[w * SCREEN_SEQ + i] = keyKind(e.keys[w][i]);
      }
    }
    rows += e.windows.length;
    await write(ids, Buffer.from(flat.buffer));
    await write(labels, Buffer.from(lab.buffer));
    await write(meta, Buffer.from(metaOut));
    await write(kinds, Buffer.from(kind.buffer));
  }
  for (const ws of [ids, labels, meta, kinds]) {
    await new Promise<void>((resolve) => ws.end(() => resolve()));
  }
  process.stdout.write(`${screens} screens, ${rows} windows (${multi} screens > 1 window), ${cands} candidates ` +
    `(${pos} personal), seq ${SCREEN_SEQ}, vocab ${vocab}\n`);
}

void main();

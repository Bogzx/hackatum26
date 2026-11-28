// E6 data: screens -> the candidates the phone sends (core's candidateSet, control labels left out as the phone
// does) -> pii-encode-v3 ids, plus where the candidate's own `c:` token sits, so the context net can be trained
// with the word's identity blanked. Product code only (core's encoder).
//
// tsx src/e6-ids-cli.ts <screens.jsonl> <out-prefix>
// Writes <prefix>.ids.bin (int32, N x 64, core's ids), <prefix>.blind.bin (int32, N x 64, the word-blind view of
// e6-encode.ts that g reads), <prefix>.labels.bin (uint8), <prefix>.cpos.bin (uint8: index of the c: id) and <prefix>.meta.jsonl (screen, node, cp start/end, word, type, template, lang, twin_of).
// Every candidate is kept (no negative sampling), so pairs and twins line up candidate by candidate.

import { createReadStream, createWriteStream, WriteStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { defaultWords } from '../../../../core/src/masker';
import { candidateSet, controlLabels } from '../../../../core/src/pii-encode';
import { RawScreen } from '../../../../core/src/result';
import { encodeBlind } from './e6-encode';

interface Value {
  node: number;
  start: number;
  end: number;
  type: string;
}

interface ScreenRecord {
  screen: string;
  template?: string;
  lang?: string;
  twin_of?: string;
  raw: RawScreen;
  values?: Value[];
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
  const words = defaultWords();
  const out = {
    ids: createWriteStream(prefix + '.ids.bin'),
    blind: createWriteStream(prefix + '.blind.bin'),
    labels: createWriteStream(prefix + '.labels.bin'),
    cpos: createWriteStream(prefix + '.cpos.bin'),
    meta: createWriteStream(prefix + '.meta.jsonl'),
  };
  let n = 0;
  let pos = 0;
  let screens = 0;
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
    const set = candidateSet(rec.raw, words);
    const control = controlLabels(rec.raw);
    const idBuf: number[] = [];
    const blindBuf: number[] = [];
    const labBuf: number[] = [];
    const cBuf: number[] = [];
    let metaOut = '';
    for (let i = 0; i < set.candidates.length; i++) {
      const c = set.candidates[i];
      const node = set.nodes[i];
      if (control.has(node)) {
        continue;
      }
      const e = encodeBlind(c, words);
      if (e.kind !== 'ok') {
        continue;
      }
      const ci = e.cpos;
      const s = Array.from(c.nodeText.substring(0, c.start)).length;
      const end = s + Array.from(c.text).length;
      let type = '';
      for (const v of values) {
        if (v.node === node && v.start < end && s < v.end) {
          type = v.type;
          break;
        }
      }
      const label = type.length > 0 ? 1 : 0;
      for (const id of e.ids) {
        idBuf.push(id);
      }
      for (const id of e.blind) {
        blindBuf.push(id);
      }
      labBuf.push(label);
      cBuf.push(ci);
      pos += label;
      n++;
      metaOut += JSON.stringify({
        screen: rec.screen, node: node, start: s, end: end, word: c.text, type: type,
        template: rec.template ?? '', lang: rec.lang ?? '', twin_of: rec.twin_of ?? '',
      }) + '\n';
    }
    await write(out.ids, Buffer.from(new Int32Array(idBuf).buffer));
    await write(out.blind, Buffer.from(new Int32Array(blindBuf).buffer));
    await write(out.labels, Buffer.from(new Uint8Array(labBuf).buffer));
    await write(out.cpos, Buffer.from(new Uint8Array(cBuf).buffer));
    await write(out.meta, Buffer.from(metaOut));
  }
  for (const ws of [out.ids, out.blind, out.labels, out.cpos, out.meta]) {
    await new Promise<void>((resolve) => ws.end(() => resolve()));
  }
  process.stdout.write(`${screens} screens, ${n} candidates (${pos} personal)\n`);
}

void main();

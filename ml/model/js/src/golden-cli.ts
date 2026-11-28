// Writes the pii-encode-v3 golden vectors: hand-made synthetic screens -> candidates -> keys and ids, plus raw
// FNV-1a values. Core's encoder and the phone test against this file. Usage: tsx src/golden-cli.ts <out.json>

import { writeFileSync } from 'node:fs';
import { defaultWords } from '../../../../core/src/masker';
import { screenCandidates } from './candidates';
import { goldenScreensV3 } from './golden';
import { candidateKeys, ENCODER_NAME, encodeCandidate, fnv1a32, PiiCandidateV2, SEQ_LEN, VOCAB } from './encode';

interface GoldenCase {
  candidate: PiiCandidateV2;
  keys: string[];
  ids: number[];
}

function main(out: string): void {
  const words = defaultWords();
  const cases: GoldenCase[] = [];
  for (const screen of goldenScreensV3()) {
    for (const c of screenCandidates(screen, words)) {
      const k = candidateKeys(c, words);
      const e = encodeCandidate(c, words, VOCAB);
      if (k.kind === 'ok' && e.kind === 'ok') {
        cases.push({ candidate: c, keys: k.keys, ids: e.ids });
      }
    }
  }
  const fnv: string[] = ['', 'a', 't:anna', 'c:łódź', 'nu:Xx', 'y:IBAN', '李雷'];
  const doc = {
    synthetic: true,
    encoder: ENCODER_NAME,
    seqLen: SEQ_LEN,
    vocab: VOCAB,
    fnv1a32: fnv.map((s: string) => ({ key: s, hash: fnv1a32(s) })),
    noWord: { nodeText: 'Hello, world', start: 5, kind: 'no_word' },
    cases: cases,
  };
  writeFileSync(out, JSON.stringify(doc, null, 1) + '\n');
  process.stdout.write(`${cases.length} cases -> ${out}\n`);
}

main(process.argv[2]);

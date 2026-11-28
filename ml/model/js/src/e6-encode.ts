// E6: where the candidate's own word sits in its pii-encode-v3 ids, so the word-blind context net can blank it.

import { CommonWords } from '../../../../core/src/masker';
import { candidateKeys, encodeCandidate, VOCAB } from '../../../../core/src/pii-encode';
import { PiiCandidate } from '../../../../core/src/ports';

export const BLANK = 3;

export interface Blankable {
  kind: 'ok';
  ids: number[]; // core's ids, unchanged
  cpos: number; // index of the candidate's c: id
}

export interface NotEncoded {
  kind: 'no_word';
}

export function encodeWithWordPosition(c: PiiCandidate, words: CommonWords): Blankable | NotEncoded {
  const e = encodeCandidate(c, words, VOCAB);
  const k = candidateKeys(c, words);
  if (e.kind !== 'ok' || k.kind !== 'ok') {
    return { kind: 'no_word' };
  }
  return { kind: 'ok', ids: e.ids, cpos: k.keys.findIndex((x: string) => x.startsWith('c:')) };
}

export function blankWord(b: Blankable): number[] {
  const out = b.ids.slice();
  out[b.cpos] = BLANK;
  return out;
}

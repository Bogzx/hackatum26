// E6: the word-blind view of a candidate for the context net g. Core's pii-encode-v3 keys, with every key that
// holds the candidate's own word (in any word prefix: the candidate c:, its node's other words t:, the field label
// l:, the neighbours n:, the screen title g:) replaced before hashing: c: becomes the blank id, the others a fixed
// per-prefix "@self" key, so g still sees that the word repeats in the title, a label or a neighbour, but never
// which word it is. The shape key s: stays (a declared feature: case and digit pattern, not identity).
// Written in the ArkTS-compatible subset, so core or the phone adapter can take it as is.

import { CommonWords, visible } from '../../../../core/src/masker';
import { candidateKeys, encodeCandidate, hashId, VOCAB } from '../../../../core/src/pii-encode';
import { PiiCandidate } from '../../../../core/src/ports';

export const BLANK = 3;
export const SELF = '@self';
const WORD_PREFIXES: string[] = ['t:', 'l:', 'n:', 'g:'];

export interface Blind {
  kind: 'ok';
  ids: number[]; // core's ids, unchanged (the word-identity ablation and D1 use these)
  blind: number[]; // the word-blind ids g reads
  cpos: number; // index of the candidate's c: id
}

export interface NotEncoded {
  kind: 'no_word';
}

function idOf(key: string): number {
  if (key === '[PAD]') {
    return 0;
  }
  if (key === '[CLS]') {
    return 1;
  }
  if (key === '[SEP]') {
    return 2;
  }
  return hashId(key, VOCAB);
}

export function blindKeys(keys: string[], word: string): string[] {
  const w = visible(word).toLowerCase();
  return keys.map((k: string): string => {
    if (k === 'c:' + w) {
      return '[BLANK]';
    }
    for (const p of WORD_PREFIXES) {
      if (k === p + w) {
        return p + SELF;
      }
    }
    return k;
  });
}

export function encodeBlind(c: PiiCandidate, words: CommonWords): Blind | NotEncoded {
  const e = encodeCandidate(c, words, VOCAB);
  const k = candidateKeys(c, words);
  if (e.kind !== 'ok' || k.kind !== 'ok') {
    return { kind: 'no_word' };
  }
  const bk = blindKeys(k.keys, c.text);
  return {
    kind: 'ok',
    ids: e.ids,
    blind: bk.map((x: string): number => (x === '[BLANK]' ? BLANK : idOf(x))),
    cpos: bk.indexOf('[BLANK]'),
  };
}

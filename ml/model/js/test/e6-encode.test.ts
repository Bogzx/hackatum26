import { describe, expect, it } from 'vitest';
import { defaultWords, visible } from '../../../../core/src/masker';
import { candidateSet, hashId, VOCAB } from '../../../../core/src/pii-encode';
import { blankWord, BLANK, encodeWithWordPosition } from '../src/e6-encode';
import { goldenScreensV3 } from '../src/golden';

const words = defaultWords();

describe('E6 word-blind view', () => {
  it('blanks exactly the candidate word, so the context net cannot learn which word sits in a slot', () => {
    let n = 0;
    for (const s of goldenScreensV3()) {
      for (const c of candidateSet(s, words).candidates) {
        const e = encodeWithWordPosition(c, words);
        expect(e.kind).toBe('ok');
        if (e.kind !== 'ok') {
          continue;
        }
        const wordId = hashId('c:' + visible(c.text).toLowerCase(), VOCAB);
        expect(e.ids[e.cpos]).toBe(wordId);
        const blanked = blankWord(e);
        expect(blanked.indexOf(wordId)).toBe(-1);
        expect(blanked[e.cpos]).toBe(BLANK);
        expect(blanked.filter((x: number, i: number) => x !== e.ids[i]).length).toBe(1);
        n++;
      }
    }
    expect(n).toBeGreaterThan(20);
  });
});

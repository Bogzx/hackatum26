// pii-encode-v3 (ml/model/ENCODING.md): the phone's encoder and candidate extraction must give the ids the
// trainer used, so they are checked against the golden file the reference encoder wrote.
import { describe, expect, it } from 'vitest';
import golden from '../../ml/model/golden/pii-encode-v3.json';
import { goldenScreensV3 } from '../../ml/model/js/src/golden';
import { defaultWords } from '../src/masker';
import { ENCODER_NAME, encodeCandidate, fnv1a32, MAX_CANDIDATES, screenCandidates, SEQ_LEN, VOCAB } from '../src/pii-encode';
import { PiiCandidate } from '../src/ports';
import { RawScreen } from '../src/result';

const words = defaultWords();

function allCandidates(): PiiCandidate[] {
  return goldenScreensV3().flatMap((s) => screenCandidates(s, words));
}

describe('pii-encode-v3 on the phone', () => {
  it('builds the same candidates as the reference, so the detector is asked about exactly the words the floor lets through', () => {
    expect(allCandidates()).toEqual(golden.cases.map((c) => c.candidate));
  });

  it('encodes every golden candidate to the golden ids, so the model on the phone reads what it was trained on', () => {
    expect(golden.encoder).toBe(ENCODER_NAME);
    expect(ENCODER_NAME).toBe('pii-encode-v3');
    expect(golden.vocab).toBe(VOCAB);
    for (const c of golden.cases) {
      const e = encodeCandidate(c.candidate, words, VOCAB);
      expect(e.kind === 'ok' ? e.ids : e.kind).toEqual(c.ids);
      expect(c.ids.length).toBe(SEQ_LEN);
    }
    for (const f of golden.fnv1a32) {
      expect(fnv1a32(f.key)).toBe(f.hash);
    }
  });

  it('a candidate whose start is not a word is a typed error, never an encoding', () => {
    const c: PiiCandidate = {
      ...golden.cases[0].candidate,
      nodeText: golden.noWord.nodeText,
      start: golden.noWord.start,
    };
    expect(encodeCandidate(c, words, VOCAB).kind).toBe(golden.noWord.kind);
  });

  it('a screen full of common words sends at most 48 candidates, so one long list cannot stall a step', () => {
    const long = Array.from({ length: 30 }, () => 'the house').join(' ');
    const raw: RawScreen = {
      kind: 'ok',
      app: 'org.example.any',
      nodes: [
        { id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 360, 720], flags: [], parent: -1 },
        { id: 1, role: 'Text', text: long, hint: '', bounds: [0, 40, 360, 400], flags: [], parent: 0 },
      ],
    };
    const cs = screenCandidates(raw, words);
    expect(MAX_CANDIDATES).toBe(48);
    expect(cs.length).toBe(48);
    expect(cs.map((c) => c.id)).toEqual(Array.from({ length: 48 }, (_v, i) => i));
  });
});

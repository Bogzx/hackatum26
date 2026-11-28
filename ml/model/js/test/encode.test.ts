import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultWords } from '../../../../core/src/masker';
import { RawScreen } from '../../../../core/src/result';
import { screenCandidates } from '../src/candidates';
import { candidateKeys, encodeCandidate, fnv1a32, PiiCandidateV2, SEQ_LEN, VOCAB } from '../src/encode';
import { goldenScreensV3 } from '../src/golden';

const words = defaultWords();
const golden = JSON.parse(readFileSync(new URL('../../golden/pii-encode-v3.json', import.meta.url), 'utf8'));

function allCandidates(): PiiCandidateV2[] {
  const out: PiiCandidateV2[] = [];
  for (const s of goldenScreensV3()) {
    for (const c of screenCandidates(s, words)) {
      out.push(c);
    }
  }
  return out;
}

describe('pii-encode-v3', () => {
  it('matches the committed golden vectors, so the phone and the trainer see the same ids', () => {
    const cases = allCandidates();
    expect(cases.length).toBe(golden.cases.length);
    for (let i = 0; i < cases.length; i++) {
      const e = encodeCandidate(cases[i], words, VOCAB);
      expect(e.kind).toBe('ok');
      if (e.kind === 'ok') {
        expect(e.ids).toEqual(golden.cases[i].ids);
      }
    }
    for (const f of golden.fnv1a32) {
      expect(fnv1a32(f.key)).toBe(f.hash);
    }
  });

  it('never puts a word the floor masks into the model input, only its shape', () => {
    const secret = ['ivy', 'thorne', 'frank', 'stone', 'bell', 'kowalskiej', '李雷', '4242', 'de79'];
    for (const c of allCandidates()) {
      const r = candidateKeys(c, words);
      expect(r.kind).toBe('ok');
      if (r.kind === 'ok') {
        expect(r.keys.length).toBe(SEQ_LEN);
        const joined = r.keys.join(' ').toLowerCase();
        for (const s of secret) {
          expect(joined).not.toContain(s);
        }
      }
    }
  });

  it('gives every id inside the vocabulary', () => {
    for (const c of allCandidates()) {
      const e = encodeCandidate(c, words, 16384);
      if (e.kind === 'ok') {
        for (const id of e.ids) {
          expect(id >= 0 && id < 16384).toBe(true);
        }
      }
    }
  });

  it('reports a candidate whose start is not a word instead of encoding a wrong one', () => {
    const c: PiiCandidateV2 = {
      id: 0, text: 'world', nodeText: 'Hello, world', start: 5, role: 'Text', label: '', neighbours: [],
      flags: [], parentRole: '', parentFlags: [], fieldKind: '', gist: { title: '', types: [] },
    };
    expect(encodeCandidate(c, words, VOCAB).kind).toBe('no_word');
  });
});

describe('screen gist', () => {
  it('gives the same node text different ids under a different screen title, so screen context reaches the model', () => {
    const screen = (title: string): RawScreen => ({
      kind: 'ok',
      app: 'test',
      nodes: [
        { id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 720, 1440], flags: [], parent: -1 },
        { id: 1, role: 'Text', text: 'Golden Market', hint: '', bounds: [0, 200, 720, 240], flags: [], parent: 0 },
        { id: 2, role: 'Button', text: 'Back', hint: '', bounds: [0, 40, 100, 100], flags: ['clickable'], parent: 0 },
        { id: 3, role: 'Text', text: title, hint: '', bounds: [120, 40, 720, 100], flags: [], parent: 0 },
        { id: 4, role: 'Text', text: 'Paid 25.00 EUR', hint: '', bounds: [0, 260, 720, 300], flags: [], parent: 0 },
      ],
    });
    const encode = (title: string): number[] => {
      const c = screenCandidates(screen(title), words).find((x: PiiCandidateV2) => x.text === 'Golden');
      const e = encodeCandidate(c as PiiCandidateV2, words, VOCAB);
      return e.kind === 'ok' ? e.ids : [];
    };
    const keys = candidateKeys(screenCandidates(screen('Transactions'), words)[0], words);
    expect(keys.kind === 'ok' ? keys.keys.filter((k: string) => k.startsWith('g')) : []).toEqual(['g:transactions', 'gy:AMOUNT']);
    expect(encode('Transactions')).not.toEqual(encode('Top charts'));
  });
});

describe('screen candidates', () => {
  it('offers no word of a password field and no word the floor already masks', () => {
    const s: RawScreen = {
      kind: 'ok',
      app: 'test',
      nodes: [
        { id: 0, role: 'root', text: '', hint: '', bounds: [], flags: [], parent: -1 },
        { id: 1, role: 'TextInput', text: 'open sesame', hint: '', bounds: [], flags: ['editable', 'password'], parent: 0 },
        { id: 2, role: 'Text', text: 'Daisy Moss sent money', hint: '', bounds: [], flags: [], parent: 0 },
      ],
    };
    const texts = screenCandidates(s, words).map((c: PiiCandidateV2) => c.text);
    expect(texts).toEqual(['sent', 'money']);
  });
});

import { describe, expect, it } from 'vitest';
import contactsNewKeyboard from '../../../../core/test/fixtures/raw-contacts-new-keyboard.json';
import { defaultWords } from '../../../../core/src/masker';
import { candidateSet, controlLabels } from '../../../../core/src/pii-encode';
import { RawScreen } from '../../../../core/src/result';
import { frozenCandidates } from '../../../../scripts/ml/frozen_candidates';

const raw = contactsNewKeyboard as unknown as RawScreen;
const words = defaultWords();

describe('the frozen-set candidates a model is scored on', () => {
  it('leave out the control labels the phone never sends to the detector (keyboard keys, tabs, buttons)', () => {
    const labels = controlLabels(raw);
    const set = candidateSet(raw, words);
    const all = set.nodes.map((n) => `keyboard:${n}`);
    const onLabels = set.nodes.filter((n) => labels.has(n)).length;
    expect(onLabels).toBeGreaterThan(0);

    const { lines } = frozenCandidates([{ screen: 'keyboard', raw }], new Set(all), words);

    expect(lines.length).toBeGreaterThan(0);
    expect(lines.some((l) => labels.has(Number(l.id.split(':')[1])))).toBe(false);
  });
});

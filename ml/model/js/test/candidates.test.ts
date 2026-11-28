import { describe, expect, it } from 'vitest';
import contactsNewKeyboard from '../../../../core/test/fixtures/raw-contacts-new-keyboard.json';
import { defaultWords } from '../../../../core/src/masker';
import { candidateSet, controlLabels } from '../../../../core/src/pii-encode';
import { RawScreen } from '../../../../core/src/result';
import { askedCandidates } from '../src/candidates';

const raw = contactsNewKeyboard as unknown as RawScreen;

describe('the candidates the model is trained on', () => {
  it('are the ones the phone asks about: no keyboard key, tab or button label', () => {
    const words = defaultWords();
    const labels = controlLabels(raw);
    const all = candidateSet(raw, words);
    expect(all.nodes.some((n) => labels.has(n))).toBe(true);

    const asked = askedCandidates(raw, words);

    expect(asked.length).toBeGreaterThan(0);
    expect(asked.some((c) => labels.has(c.node))).toBe(false);
  });
});

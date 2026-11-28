// tsx --test ml/attack/render.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { markValue, tagText } from './render';

const text = 'Send 640.00 EUR to Penny Lord today';
const spans = [
  { start: 19, end: 24, score: 0.9, label: 'person' },
  { start: 25, end: 29, score: 0.8, label: 'person' },
];

test('a detector view shows the attacker none of what the detector hid', () => {
  assert.equal(tagText(text, spans).map((s) => s.shown).join(''), 'Send 640.00 EUR to <PERSON> today');
});

test('the mark covers the asked value, hidden, readable or half hidden', () => {
  const segs = tagText(text, spans);
  assert.equal(markValue(segs, 19, 29), 'Send 640.00 EUR to [[<PERSON>]] today');
  assert.equal(markValue(segs, 5, 15), 'Send [[640.00 EUR]] to <PERSON> today');
  assert.equal(markValue(tagText(text, spans.slice(0, 1)), 19, 29), 'Send 640.00 EUR to [[<PERSON> Lord]] today');
});

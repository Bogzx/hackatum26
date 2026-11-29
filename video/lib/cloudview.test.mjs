import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cloudSteps } from './cloudview.mjs';
import { beatTime } from './plan.mjs';

// Step 3 of the golden 9 run (check-in from the ID card), cut from the gateway's session file.
const sample = readFileSync(new URL('./fixtures/g9-step3.jsonl', import.meta.url), 'utf8');

test('the cloud view shows the screen text exactly as the cloud got it and the field the model typed into', () => {
  const [step] = cloudSteps(sample);
  assert.equal(step.app, 'Demo Check-in');
  assert.ok(step.rows.includes('Guest details'));
  assert.match(step.action, /^type <DETAIL_2> into “Given names”$/);
  assert.ok(step.saved.some((h) => h.handle === '<DETAIL_1>' && h.label === 'Surname'));
});

test('a request lands at the moment of the phone take it belongs to, after the cuts and the speed-up', () => {
  const fit = { cuts: [[10, 20], [30, 50]], speed: 2 };
  assert.equal(beatTime(fit, 15), 2.5);
  assert.equal(beatTime(fit, 25), 5);
  assert.equal(beatTime(fit, 40), 10);
});

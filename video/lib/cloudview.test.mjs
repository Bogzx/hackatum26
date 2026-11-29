import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { changedRows, cloudSteps, cloudView, requestTime, searchRequests, takeTime } from './cloudview.mjs';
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

test('a phone take that lost time keeps each request at its own moment on both sides of the gap', () => {
  // The recording stalls while a system dialog is up: the second stretch has its own anchor.
  const clock = [['2026-11-29T03:07:00.000Z', 46], ['2026-11-29T03:07:07.000Z', 54.5]];
  assert.equal(takeTime(clock, '2026-11-29T03:06:56.000Z'), 42);
  assert.equal(takeTime(clock, '2026-11-29T03:07:01.000Z'), 47);
  assert.equal(takeTime(clock, '2026-11-29T03:07:08.000Z'), 55.5);
});

test('a request made after the shown part of the phone take is not in the beat, so an earlier beat shows no request yet', () => {
  const clock = [['2026-11-29T03:07:00.000Z', 46]];
  const fit = { cuts: [[22.5, 29.5], [32.9, 34]], speed: 1.4 };
  assert.equal(requestTime(fit, clock, '2026-11-29T03:06:39.000Z'), 2.5 / 1.4);
  assert.equal(requestTime(fit, clock, '2026-11-29T03:06:56.000Z'), Infinity);
  const steps = cloudSteps(pair);
  const later = steps.map(() => Infinity);
  const { js } = cloudView('v', steps, later, later, 0, 6);
  assert.ok(!js.some((line) => line.includes('.cv-f') || line.includes('.cv-t')), js.join('\n'));
});

// Steps 4 and 5 of the same run: the model typed the surname, so the next screen holds its tag.
const pair = readFileSync(new URL('./fixtures/g9-steps4-5.jsonl', import.meta.url), 'utf8');

test('the cloud view marks the screen text the last action changed, not the whole screen', () => {
  const steps = cloudSteps(pair);
  assert.deepEqual(changedRows(steps, 1).map((n) => steps[1].rows[n]), ['<DETAIL_1>']);
  assert.deepEqual(changedRows(steps, 0), []);
});

test('the search of the recorded requests finds text that was sent, so its 0 for the card values means something', () => {
  const { total, hits } = searchRequests(pair, ['Guest details', 'BRENNECKE']);
  assert.equal(total, 2);
  assert.deepEqual(hits.map((h) => h.matches), [2, 0]);
});

test('the model answer is typed out at the time it came back', () => {
  const [step] = cloudSteps(pair);
  assert.equal(step.answeredAt, '2026-11-29T03:07:07.880Z');
});

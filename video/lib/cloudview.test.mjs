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

test('the cloud view names the form fields by the labels the phone shows, so the cloud box and the phone use the same words', () => {
  const [step] = cloudSteps(sample);
  assert.deepEqual(step.fields.map((f) => f.label), ['Given names', 'Surname', 'Date of birth', 'Nationality', 'Document number', 'Home address']);
});

test('a request that was the latest one only for a moment (it fell in a cut) does not flash; the one before stays until the next one shown', () => {
  const steps = [...cloudSteps(sample), ...cloudSteps(pair)];
  const asked = [0, 2, 2.5];
  const { js } = cloudView('v', steps, asked, asked, 0, 6);
  const frame = (i) => js.filter((line) => line.includes(`.cv-f${i}'`));
  assert.deepEqual(frame(1), [], js.join('\n'));
  assert.ok(js.some((line) => line.includes(".cv-t1'")), 'its tick still lights');
  assert.ok(frame(0).some((line) => line.includes('{opacity:1},{opacity:0') && line.endsWith(',2.45);')), frame(0).join('\n'));
  assert.ok(frame(2).some((line) => line.includes('{opacity:0},{opacity:1') && line.endsWith(',2.5);')), frame(2).join('\n'));
});

test('every element the cloud view animates is in its picture, so no animation of a request frame silently does nothing', () => {
  const steps = [...cloudSteps(sample), ...cloudSteps(pair)];
  const asked = [0, 2, 4];
  const { html, js } = cloudView('v', steps, asked, asked, 0, 6, { at: 5, ...searchRequests(pair, ['BRENNECKE']) });
  const frame = (i) => html.slice(html.indexOf(`cv-f${i}"`)).split('class="cv-frame ')[0];
  for (const line of js) {
    const [, n, inner] = line.match(/'#v \.cv-f(\d+) \.([\w-]+)'/) ?? [];
    if (n !== undefined) assert.ok(frame(Number(n)).includes(inner), `${line} animates .${inner}, which frame ${n} does not hold`);
  }
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { beatSeconds, captionChunks, finalProblems, fitClip, resolveBeats } from './plan.mjs';

const storyboard = JSON.parse(readFileSync(new URL('../storyboard.json', import.meta.url), 'utf8'));
const video = (seconds) => ({ kind: 'video', seconds });

test('a sped-up recording is labelled with its speed, so the video does not pass it off as real time', () => {
  const fit = fitClip(video(60), 15);
  assert.equal(fit.speed, 4);
  assert.deepEqual(fit.labels, ['4x speed']);
});

test('cut waiting time is labelled, and the speed counts only the kept parts', () => {
  const fit = fitClip(video(80), 15, { cuts: [[0, 10], [50, 60]] });
  assert.deepEqual(fit.labels, ['1.4x speed', 'waiting time cut']);
});

test('a short recording plays at real speed with no label', () => {
  assert.deepEqual(fitClip(video(9), 15).labels, []);
});

test('a cut past the end of a recording is reported instead of rendering a frozen frame', () => {
  assert.equal(fitClip(video(20), 15, { cuts: [[0, 30]] }).kind, 'invalid');
});

test('a long voice take extends its beat, so the owner is not cut off mid-sentence', () => {
  const [, problem] = resolveBeats(storyboard);
  assert.equal(beatSeconds(problem, 10, []), 10.4);
  assert.equal(beatSeconds(problem, 3, []), problem.seconds);
});

test('the emulator variant never says the run was on the Mate', () => {
  const plumber = resolveBeats(storyboard, { mate: false }).find((b) => b.id === 'plumber');
  assert.doesNotMatch([plumber.voice, ...plumber.labels].join(' '), /Mate/);
});

test('the invoice variant describes the invoice recordings, not the ID ones', () => {
  const photo = resolveBeats(storyboard, { photo: 'invoice' }).find((b) => b.id === 'photo');
  assert.doesNotMatch(photo.slots.map((s) => s.describe).join(' '), /specimen/i);
});

test('a final render is refused with a placeholder, a missing voice take or an overlong cut', () => {
  const beats = resolveBeats(storyboard);
  const problems = finalProblems(beats, {
    missingFootage: ['attack-phone'],
    missingVoice: ['close'],
    durations: beats.map(() => 11),
    maxSeconds: 90,
    silent: false,
  });
  assert.deepEqual(problems.map((p) => p.kind).sort(), ['intro_too_long', 'missing_footage', 'missing_voice', 'too_long']);
});

test('no planned beat asks the owner to speak faster than 3 words a second', () => {
  const all = [
    resolveBeats(storyboard),
    resolveBeats(storyboard, { mate: false, photo: 'invoice', shade: false, ask: false }),
    resolveBeats(storyboard, { problem: 'id', explainer: 'deny', photo: 'plainscan' }, 'pitch'),
  ];
  for (const beat of all.flat()) {
    const rate = beat.voice.split(/\s+/).length / beat.seconds;
    assert.ok(rate <= 3, `${beat.id}: ${rate.toFixed(1)} words a second`);
  }
});

test('the planned beats fit the length limit', () => {
  const total = resolveBeats(storyboard).reduce((sum, b) => sum + b.seconds, 0);
  assert.ok(total >= 75 && total <= storyboard.maxSeconds, `${total}s`);
});

test('the captions show every spoken word once, in order, and end when the line ends', () => {
  for (const beat of resolveBeats(storyboard)) {
    const chunks = captionChunks(beat.voice, beat.seconds);
    assert.equal(chunks.map((c) => c.text).join(' '), beat.voice.split(/\s+/).join(' '));
    assert.ok(chunks.every((c) => c.text.split(' ').length <= 7), beat.id);
    assert.ok(chunks.every((c, i) => c.to > c.from && (i === 0 || c.from === chunks[i - 1].to)), beat.id);
    assert.ok(Math.abs(chunks.at(-1).to - beat.seconds) < 0.01, beat.id);
  }
});

test('the ID-scan judge beat uses its own recordings, not the Demo Chat ones', () => {
  const judge = resolveBeats(storyboard).find((b) => b.id === 'judge');
  assert.deepEqual(judge.slots.map((s) => s.file), ['judge-phone', 'judge-laptop']);
  const invoice = resolveBeats(storyboard, { photo: 'invoice' }).find((b) => b.id === 'judge');
  assert.deepEqual(invoice.slots.map((s) => s.file), ['judge-phone', 'judge-panel']);
});

test('the pitch cut is about a minute, ends on the limits and the close, and names only beats that exist', () => {
  const ids = new Set(storyboard.beats.map((b) => b.id));
  assert.ok(storyboard.cuts.pitch.every((id) => ids.has(id)));
  const pitch = resolveBeats(storyboard, {}, 'pitch');
  const total = pitch.reduce((sum, b) => sum + b.seconds, 0);
  assert.ok(total >= 55 && total <= 65, `${total}s`);
  assert.deepEqual(pitch.slice(-2).map((b) => b.id), ['limit', 'close']);
});

test('the Blindfold-off problem take on the ID describes the check-in run, not the bank', () => {
  const problem = resolveBeats(storyboard, { problem: 'id' }).find((b) => b.id === 'problem');
  assert.match(problem.slots.map((s) => s.describe).join(' '), /Check-in/);
  assert.doesNotMatch(problem.slots.map((s) => s.describe).join(' '), /bank|IBAN/i);
});

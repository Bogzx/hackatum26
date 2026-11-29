import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { beatSeconds, beatTime, captionChunks, captionTimes, finalProblems, fitClip, placeVoice, resolveBeats } from './plan.mjs';

const storyboard = JSON.parse(readFileSync(new URL('../storyboard.json', import.meta.url), 'utf8'));
const video = (seconds) => ({ kind: 'video', seconds });

test('a sped-up recording is labelled with its speed, so the video does not pass it off as real time', () => {
  const fit = fitClip(video(60), 15);
  assert.equal(fit.speed, 4);
  assert.deepEqual(fit.labels, ['4x speed']);
});

test('a cut in the middle of a recording is labelled, and the speed counts only the kept parts', () => {
  const fit = fitClip(video(80), 15, { cuts: [[0, 10], [50, 60]] });
  assert.deepEqual(fit.labels, ['1.4x speed', 'parts cut']);
});

test('a part kept at real speed stays real, the rest is sped up to fit, and the label says the speed varies', () => {
  const fit = fitClip(video(80), 16, { cuts: [[44, 50], [50, 52.6, 1], [52.6, 79]] });
  assert.deepEqual(fit.speeds, [2.5, 1, 2.5]);
  assert.deepEqual(fit.labels, ['up to 2.5x speed']);
});

test('parts that follow each other with no gap are not labelled as cut', () => {
  assert.deepEqual(fitClip(video(80), 40, { cuts: [[0, 20], [20, 40]] }).labels, []);
});

test('a moment after a part at its own speed lands at the right time in the beat', () => {
  const fit = { cuts: [[44, 50], [50, 52.6], [52.6, 79]], speeds: [2.5, 1, 2.5] };
  assert.equal(beatTime(fit, 51), 2.4 + 1);
  assert.equal(Math.round(beatTime(fit, 62.6) * 1000) / 1000, 2.4 + 2.6 + 4);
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

test('a final render is refused with a placeholder, a missing voice take or an overlong cut', () => {
  const beats = resolveBeats(storyboard);
  const problems = finalProblems(beats, {
    missingFootage: ['attack-phone'],
    missingVoice: ['close'],
    durations: beats.map(() => 11),
    maxSeconds: 120,
    silent: false,
  });
  assert.deepEqual(problems.map((p) => p.kind).sort(), ['missing_footage', 'missing_voice', 'opening_too_long', 'too_long']);
});

test('a final render is refused when the first beat runs past 8 s, so the video gets to the point, whatever that beat is', () => {
  const beats = resolveBeats(storyboard);
  const check = (durations) => finalProblems(beats, { missingFootage: [], missingVoice: [], durations, maxSeconds: 1000, silent: true });
  assert.deepEqual(check(beats.map((_, i) => (i === 0 ? 9 : 5))).map((p) => p.kind), ['opening_too_long']);
  assert.deepEqual(check(beats.map((_, i) => (i === 0 ? 5 : 9))), []);
});

test('no planned beat asks the owner to speak faster than 3 words a second', () => {
  const all = [
    resolveBeats(storyboard),
    resolveBeats(storyboard, {}, 'pitch'),
  ];
  for (const beat of all.flat()) {
    const rate = beat.voice.split(/\s+/).length / beat.seconds;
    assert.ok(rate <= 3, `${beat.id}: ${rate.toFixed(1)} words a second`);
  }
});

test('the planned beats fit the length limit', () => {
  const total = resolveBeats(storyboard).reduce((sum, b) => sum + b.seconds, 0);
  assert.ok(total >= 90 && total <= storyboard.maxSeconds, `${total}s`);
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

test('the pitch cut is about a minute, ends on the limits and the close, and names only beats that exist', () => {
  const ids = new Set(storyboard.beats.map((b) => b.id));
  assert.ok(storyboard.cuts.pitch.every((id) => ids.has(id)));
  const pitch = resolveBeats(storyboard, {}, 'pitch');
  const total = pitch.reduce((sum, b) => sum + b.seconds, 0);
  assert.ok(total >= 55 && total <= 65, `${total}s`);
  assert.deepEqual(pitch.slice(-2).map((b) => b.id), ['limit', 'close']);
});

test('each sentence of the voice starts when the picture shows what it names, not as soon as the last one ends', () => {
  // The fill line as recorded: four sentences, said faster than the beat plans them.
  const placed = placeVoice([0, 4.3, 10, 14.7], [0, 2.43, 6.27, 9.13], 11.4);
  assert.equal(placed.kind, 'ok');
  assert.deepEqual(placed.parts.map((p) => p.at), [0, 4.3, 10, 14.7]);
  assert.deepEqual(placed.parts.map((p) => [p.from, p.to]), [[0, 2.43], [2.43, 6.27], [6.27, 9.13], [9.13, 11.4]]);
  assert.equal(placed.end, 16.97);
});

test('a sentence said slower than planned is not talked over by the next one', () => {
  const placed = placeVoice([0, 1], [0, 2], 3);
  assert.deepEqual(placed.parts.map((p) => p.at), [0, 2]);
  assert.equal(placed.end, 3);
});

test('a voice take whose sentences do not match the line is refused, not placed wrong', () => {
  assert.equal(placeVoice([0, 2, 4], [0, 2], 5).kind, 'invalid');
  assert.equal(placeVoice([0, 2], [0, 6], 5).kind, 'invalid');
});

test('captions follow the placed voice: a sentence is captioned while it is said and stays up through the pause after it', () => {
  const { parts } = placeVoice([0, 4.3], [0, 2.4], 5);
  const shown = captionTimes('Then I ask the agent to check me in. A live model sees tags.', parts);
  assert.deepEqual(shown.map((c) => c.text), ['Then I ask the agent', 'to check me in.', 'A live model sees tags.']);
  assert.equal(shown[0].from, 0);
  assert.equal(shown[1].to, 4.3);
  assert.equal(shown[2].from, 4.3);
  assert.equal(shown[2].to, 6.9);
});

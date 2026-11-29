import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CUES, checkinFrame, checkinTweens, cue, scene, sentenceTimes } from './scenes.mjs';

const storyboard = JSON.parse(readFileSync(new URL('../storyboard.json', import.meta.url), 'utf8'));

test('a scene acts when its caption says the words: cue times follow the even word spread of the captions', () => {
  // 10 words over 10.4 s: captions spread 10 s, so the fifth word starts at 4 s.
  const beat = { voice: 'one two three four Five, six seven eight nine ten.', seconds: 10.4 };
  assert.equal(cue(beat, ['five six', 0.9]), 4);
  assert.equal(cue(beat, ['not in the line', 0.5]), 5.2);
});

test("every cue phrase is in its beat's voice line, so no scene falls back to a guessed time", () => {
  for (const beat of storyboard.beats.filter((b) => b.layout === 'scene' && CUES[b.scene])) {
    const words = beat.voice.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).join(' ');
    for (const [name, [phrase]] of Object.entries(CUES[beat.scene])) {
      const want = phrase.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).join(' ');
      assert.ok(` ${words} `.includes(` ${want} `), `${beat.id}: cue ${name} "${phrase}" is not in the voice line`);
    }
  }
});

test('the paper rule beat shows the equation from the paper, not a redrawn one', () => {
  const how = storyboard.beats.find((b) => b.scene === 'how');
  const made = scene('how', how, 0);
  assert.match(made.html, /src="data:image\/png;base64,[A-Za-z0-9+/]{1000,}/);
});

test('a tile and its weak point come in with the sentence that names them', () => {
  // 11 words over 5.9 s: the captions spread 5.5 s, 0.5 s a word.
  const beat = { voice: 'Others take routes. Trust the cloud: it reads. Stop: you work.', seconds: 5.9 };
  assert.deepEqual(sentenceTimes(beat), [{ at: 0 }, { at: 1.5, after: 3 }, { at: 4, after: 4.5 }]);
});

test('the results picture marks exactly as many hidden words as its numbers say, out of as many dots as words', () => {
  const beat = storyboard.beats.find((b) => b.scene === 'results');
  const { html } = scene('results', beat, 0);
  assert.equal(html.match(/class="rs-dot[ "]/g).length, beat.results.harmless);
  assert.equal(html.match(/rs-dot rs-hid"/g).length, beat.results.hidden);
  assert.equal(Number.parseFloat(beat.results.pct), Math.round((100 * beat.results.hidden) / beat.results.harmless));
});

test("a scene's animation touches only its own beat's elements, never the same classes in another scene", () => {
  for (const beat of storyboard.beats.filter((b) => b.layout === 'scene')) {
    for (const line of scene(beat.scene, beat, 0).js) {
      for (const [, sel] of line.matchAll(/tl\.\w+\('([^']*)'/g)) {
        for (const part of sel.split(',')) assert.ok(part.trim().startsWith(`#${beat.id}-scene `), `${beat.id}: "${part.trim()}" in ${line}`);
      }
    }
  }
});

test("the real run's check-in frame is the same picture as the drawn one: the same boxes, in the same order", () => {
  const boxes = (html) => [...html.matchAll(/class="(ow-zone|lk-phone|lk-agent|ow-layer|ow-gate|ow-vault|lk-cloud)[ "]/g)].map((m) => m[1]);
  const ourWay = storyboard.beats.find((b) => b.scene === 'ourWay');
  const vault = [['DETAIL', 1, 'BRENNECKE']];
  const frame = checkinFrame({ phone: '<video></video>', cloud: '<p>requests</p>', vault, agent: true });
  const moving = checkinFrame({ vault, agent: true, fill: { from: [350, 400], at: 1 }, steps: [RUN_STEP] });
  assert.deepEqual(boxes(frame), boxes(scene('ourWay', ourWay, 0).html));
  assert.deepEqual(boxes(moving), boxes(frame));
  assert.match(frame, /<span class="ow-vv">BRENNECKE<\/span>/);
});

const RUN_STEP = { at: 2, tag: ['DETAIL', 1], field: 'Surname', check: 'a name into a name field', to: [300, 500] };

test("the vault fills from each value's own place on the card, bottom row first, so no value flies across another", () => {
  const vault = [['DETAIL', 1, 'BRENNECKE'], ['DETAIL', 2, 'OTTILIE MAREN'], ['DETAIL', 4, 'UTOPIAN']];
  const from = [[290, 230], [300, 257], [426, 284]];
  const opts = { vault, fill: { from, at: 4.3, every: 0.15 } };
  const html = checkinFrame(opts);
  const lines = checkinTweens('#read-frame', 78, opts);
  const landX = from.map(([x, y], i) => {
    assert.match(html, new RegExp(`class="ow-chip lk-fc${i}" style="left:${x}px;top:${y}px">${vault[i][2]}<`));
    const move = lines.find((l) => l.startsWith(`tl.to('#read-frame .lk-fc${i}',{x:`));
    return x + Number(move.match(/\{x:(-?[\d.]+)/)[1]);
  });
  assert.equal(new Set(landX).size, 1);
  const leaves = from.map((_, i) => Number(lines.find((l) => l.startsWith(`tl.fromTo('#read-frame .lk-fc${i}',`)).match(/,([\d.]+)\);$/)[1]));
  assert.deepEqual(leaves, [82.6, 82.45, 82.3]);
  assert.throws(() => checkinFrame({ vault, fill: { from: from.slice(0, 2), at: 1 } }), /fill has 2 start points for 3 vault rows/);
});
test('a field check whose tag is not in the vault is refused, not drawn with a value from another row', () => {
  const opts = { vault: [['DETAIL', 2, 'OTTILIE MAREN']], steps: [RUN_STEP] };
  assert.throws(() => checkinFrame(opts), /step 0 uses DETAIL 1, which is not in the vault/);
  assert.throws(() => checkinTweens('#fill-frame', 0, opts), /not in the vault/);
});

test("the real run's frame moves only its own elements, never another beat's frame", () => {
  const opts = { vault: [['DETAIL', 1, 'BRENNECKE'], ['DETAIL', 2, 'OTTILIE MAREN']], fill: { from: [350, 400], at: 1 }, steps: [RUN_STEP, { ...RUN_STEP, at: 5 }] };
  for (const line of checkinTweens('#fill-frame', 87, opts)) {
    for (const [, sel] of line.matchAll(/tl\.\w+\('([^']*)'/g)) {
      for (const part of sel.split(',')) assert.ok(part.trim().startsWith('#fill-frame '), `"${part.trim()}" in ${line}`);
    }
  }
});

// Assembles footage/ and voice/ into a HyperFrames project in .build/ (or --out=<dir>).
//   node build.mjs [--final] [--silent] [--pitch] [--script] [--out=<dir>]
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beatSeconds, beatTime, captionTimes, finalProblems, fitClip, placeVoice, resolveBeats, round } from './lib/plan.mjs';
import { cloudSteps, cloudView, requestTime, searchRequests } from './lib/cloudview.mjs';
import { CHECKIN, checkinFrame, checkinTweens, ICON, scene, sentenceTimes } from './lib/scenes.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const FPS = 30;
// Frame pixels [x, y, w, h]; style.css places .device, .screen, .win and .box the same way. A zoomed device keeps
// MARGIN pixels from every edge of the frame.
const DEVICE = [84, 52, 480, 936];
const MARGIN = 24;
const SCREEN = [96, 64, 456, 912];
const PANEL = [650, 168, 1206, 660];
const WINDOW_BAR = 40;
const SLOT = CHECKIN.phone;
const BOXES = {
  phone: SCREEN,
  panel: PANEL,
  win: [PANEL[0], PANEL[1] + WINDOW_BAR, PANEL[2], PANEL[3] - WINDOW_BAR],
  full: [0, 0, 1920, 1080],
  checkin: [SLOT.x, SLOT.y, SLOT.w, SLOT.h],
};
// In the check-in picture a phone recording fills the screen by its width; this share of what does not fit is cut at
// the top, so the emulator's status bar goes and the app's bottom buttons stay.
const CROP_Y = 0.53;
// Beat seams: the outgoing beat blurs out over OUT seconds, the next one sharpens in over IN.
const OUT = 0.3;
const IN = 0.5;
// The fast-forward mark on a speed label.
const FF = '<svg class="ff" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5l9 7-9 7zM12 5l9 7-9 7z"/></svg>';
const flags = process.argv.slice(2);
const out = flags.find((f) => f.startsWith('--out='))?.slice(6);
const args = new Set(flags.filter((f) => !f.startsWith('--out=')));
const known = ['--final', '--silent', '--pitch', '--script'];
for (const arg of args) if (!known.includes(arg)) fail(`unknown argument ${arg}; known: ${known.join(' ')} --out=<dir>`);
const BUILD = out ? (isAbsolute(out) ? out : join(process.cwd(), out)) : join(ROOT, '.build');

const storyboard = readJson(join(ROOT, 'storyboard.json'));
const edits = existsSync(join(ROOT, 'footage/edits.json')) ? readJson(join(ROOT, 'footage/edits.json')) : {};
// Where each sentence starts in each voice take (seconds into voice/<beat>.*), so it can be placed with its picture.
const sentenceStarts = existsSync(join(ROOT, 'voice/sentences.json')) ? readJson(join(ROOT, 'voice/sentences.json')) : {};
const overrides = {};
const beats = resolveBeats(storyboard, overrides, args.has('--pitch') ? 'pitch' : undefined);

if (args.has('--script')) {
  writeFileSync(join(ROOT, 'SCRIPT.md'), scriptMarkdown(beats));
  console.log('wrote SCRIPT.md');
  process.exit(0);
}

// Only the files this script writes are removed; the build folder holds nothing else.
if (existsSync(BUILD) && !existsSync(join(BUILD, 'package.json'))) fail(`${BUILD} exists and is not a build folder`);
rmSync(BUILD, { recursive: true, force: true });
for (const dir of ['media', 'fonts']) mkdirSync(join(BUILD, dir), { recursive: true });
copyFileSync(join(ROOT, 'node_modules/gsap/dist/gsap.min.js'), join(BUILD, 'gsap.min.js'));
writeFileSync(join(BUILD, 'package.json'), '{"name":"house-rules-video-build","private":true}\n');

const missingFootage = [];
const missingVoice = [];
const tweens = [];
const durations = [];

// Pass 1: what each beat holds and how long it lasts.
const plans = [];
let start = 0;
for (const beat of beats) {
  const clips = beat.slots.map((slot) => findClip(slot.file));
  const voice = findMedia(join(ROOT, 'voice'), beat.id, ['wav', 'm4a', 'mp3']);
  const ownSound = beat.slots.some((slot, i) => slot.sound && clips[i]);
  const spoken = voice && !ownSound ? trimVoice(beat.id, voice) : undefined;
  const voiceSeconds = spoken ? probeSeconds(spoken) : undefined;
  // Each sentence plays when the beat's picture plans it (sentenceTimes); without starts the take plays as one piece.
  const starts = sentenceStarts[beat.id];
  const placed = spoken && starts ? placeVoice(sentenceTimes(beat).map((s) => s.at), starts, voiceSeconds) : spoken && { kind: 'ok', parts: [{ from: 0, to: voiceSeconds, at: 0 }], end: voiceSeconds };
  if (placed?.kind === 'invalid') fail(`voice/sentences.json, ${beat.id}: ${placed.reason}`);
  const seconds = beatSeconds(beat, placed?.end, clips);
  if (!voice && !ownSound) missingVoice.push(beat.id);
  durations.push(seconds);
  plans.push({ beat, clips, spoken, voiceSeconds, parts: placed?.parts, seconds, at: start });
  start = round(start + seconds);
}

// Beats in a row that show the phone recording share one device, so the phone stays put while the rest changes.
const phoneShown = (p) => p.beat.layout === 'split' && p.beat.slots[0] && !p.beat.slots[0].note && !p.beat.slots[0].cloud && p.clips[0]?.kind === 'video';
const rigs = [];
plans.forEach((p, i) => {
  if (!phoneShown(p)) return;
  if (i > 0 && phoneShown(plans[i - 1])) rigs.at(-1).beats.push(p);
  else rigs.push({ id: `rig-${rigs.length}`, beats: [p], parts: [] });
  p.rig = rigs.at(-1);
});

// Pass 2: three layers per beat (content, the shared device, then captions and callouts on top).
const content = [];
const overlay = [];
const audio = [];
plans.forEach((p, i) => addBeat(p, plans[i - 1], plans[i + 1]));
for (const rig of rigs) addRig(rig);
writeFileSync(join(BUILD, 'index.html'), page([...content, ...rigs.map((r) => r.html), ...overlay, ...audio], start));

const problems = finalProblems(beats, {
  missingFootage,
  missingVoice,
  durations,
  maxSeconds: storyboard.maxSeconds,
  silent: args.has('--silent'),
});
console.log(`built ${BUILD}/index.html: ${start}s, ${missingFootage.length} placeholders, ${missingVoice.length} beats without voice`);
for (const p of problems) console.log(`  ${p.kind} ${p.file ?? p.beat ?? p.seconds ?? ''}`);
if (args.has('--final') && problems.length) fail('not final: fix the lines above, or render a draft without --final');

function addBeat(p, prev, next) {
  const { beat, clips, seconds, at, voiceSeconds } = p;
  const id = beat.id;
  const inner = [];
  const side = [];
  const top = [];
  const over = [];
  const facts = [...beat.labels];
  const speeds = [];
  const timing = (s = at, d = seconds) => `data-start="${round(s)}" data-duration="${round(d)}"`;
  const clip = (el, cls, html, track = 3) => `<div id="${id}-${el}" class="clip ${cls}" ${timing()} data-track-index="${track}">${html}</div>`;
  // Cameras: every layer of this beat that moves with a stage zoom.
  const cams = [`#${id}-cam`, `#${id}-ocam`];
  if (p.rig) cams.push(`#${p.rig.id}-cam`);
  // The check-in picture: the recording in the phone, the cloud view (or a note) in the cloud box.
  const checkin = beat.layout === 'checkin';
  const cloud = { body: [], title: undefined, firstAsk: undefined, fill: undefined, steps: [] };

  if (beat.layout === 'scene') {
    const made = scene(beat.scene, beat, at);
    inner.push(`<div id="${id}-scene" class="clip scene" ${timing()} data-track-index="1">${made.html}</div>`);
    tweens.push(...made.js);
  }
  if (beat.layout === 'split') {
    // One line: long headlines get a smaller size (Noto Sans Bold is about 0.55 em a character).
    const words = escape(beat.caption).split(' ').map((w) => `<span class="w">${w}</span>`).join(' ');
    const size = Math.max(36, Math.min(46, Math.floor(980 / (beat.caption.length * 0.55))));
    inner.push(clip('head', 'headline', `<p style="font-size:${size}px">${words}</p>`, 1));
    inner.push(clip('brand', 'brand', `${ICON}<span>House Rules</span>`, 2));
    tweens.push(`tl.fromTo('#${id}-head .w',{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.3,stagger:0.06,ease:'power2.out'},${round(at + 0.15)});`);
    tweens.push(`tl.fromTo('#${id}-brand',{opacity:0},{opacity:1,duration:0.5,ease:'power2.out'},${round(at + 0.2)});`);
  }
  if (beat.layout === 'card') {
    inner.push(clip('caption', 'card-title', escape(beat.caption), 1));
    const body = beat.stats
      ? beat.stats.map(([big, what, note]) => `<div class="stat"><b>${escape(big)}</b><p>${escape(what)}</p><small>${escape(note)}</small></div>`).join('')
      : beat.lines.map((line) => `<p>${escape(line)}</p>`).join('');
    inner.push(clip('lines', beat.stats ? 'card-stats' : 'card-lines', body));
    if (beat.source) inner.push(clip('source', 'card-source', escape(beat.source), 4));
    tweens.push(`tl.fromTo('#${id}-caption',{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.4,ease:'power2.out'},${round(at + 0.1)});`);
    // Each line comes in with the sentence of the voice that says it.
    const items = beat.stats ?? beat.lines;
    const said = sentenceTimes(beat);
    if (said.length !== items.length) fail(`storyboard, ${id}: a card has one line per sentence of its voice (${items.length} lines, ${said.length} sentences)`);
    said.forEach(({ at: when }, n) => {
      tweens.push(`tl.fromTo('#${id}-lines > :nth-child(${n + 1})',{opacity:0,y:24},{opacity:1,y:0,duration:0.7,ease:'expo.out'},${round(at + Math.max(0.4, when))});`);
    });
  }

  const rects = [];
  const fits = [];
  beat.slots.forEach((slot, i) => {
    const media = clips[i];
    const mid = `${id}-media-${i}`;
    const box = beat.layout === 'full' ? 'full' : i === 0 ? (checkin ? 'checkin' : 'phone') : 'panel';
    const track = `data-track-index="${5 + i}"`;
    const into = box === 'panel' ? side : inner;
    if (checkin && box === 'panel') cloud.title = slot.title;
    else if (box === 'panel' && slot.title) side.push(clip(`title-${i}`, 'eyebrow', escape(slot.title), 4));
    if (box === 'phone' && slot.title) {
      const title = `<div id="${id}-title-${i}" class="clip device-title" ${timing()} data-track-index="4">${escape(slot.title)}</div>`;
      if (p.rig) p.rig.parts.push(title);
      else inner.push(title);
    }
    if (slot.note) {
      // A plain statement box beside the phone: [[seconds into the beat, text], ...].
      const lines = slot.note.map(([, line], n) => `<p class="nt-line nt-l${n}"><i></i><span>${escape(line)}</span></p>`).join('');
      side.push(`<div id="${mid}" class="clip box panel note" ${timing()} ${track}>${lines}</div>`);
      slot.note.forEach(([when], n) => {
        tweens.push(`tl.fromTo('#${mid} .nt-l${n}',{opacity:0,x:36,filter:'blur(6px)'},{opacity:1,x:0,filter:'blur(0px)',duration:0.7,ease:'expo.out'},${round(at + when)});`);
        tweens.push(`tl.fromTo('#${mid} .nt-l${n} i',{scale:0},{scale:1,duration:0.5,ease:'back.out(1.7)'},${round(at + when + 0.1)});`);
      });
      return;
    }
    if (slot.cloud) {
      // The cloud view, redrawn from this run's session file (footage/<file>.jsonl) and timed to the phone take.
      if (!checkin) fail(`storyboard, ${id}: a cloud slot needs the "checkin" layout`);
      const src = join(ROOT, 'footage', `${slot.file}.jsonl`);
      if (!existsSync(src)) {
        missingFootage.push(slot.file);
        side.push(`<div id="${mid}" class="clip box panel placeholder" ${timing()} ${track}><div class="todo"><b>STAND-IN ${escape(slot.file)}</b></div></div>`);
        return;
      }
      const jsonl = readFileSync(src, 'utf8');
      const steps = cloudSteps(jsonl);
      const clock = edits[slot.file]?.clock;
      if (!clock?.length || !Array.isArray(clock[0]) || !fits[0]) fail(`footage/edits.json, ${slot.file}: needs "clock": [[utc, seconds into the phone take], ...]`);
      const when = (utc) => (utc ? requestTime(fits[0], clock, utc) : undefined);
      // A callout with "search" becomes a search of the recorded requests in the view, counted here.
      const finder = (beat.callouts ?? []).find((c) => c.search);
      const search = finder && { at: finder.at, ...searchRequests(jsonl, finder.search) };
      const asked = steps.map((st) => when(st.at));
      const made = cloudView(mid, steps, asked, steps.map((st) => when(st.answeredAt)), at, seconds, search);
      cloud.body.push(`<div id="${mid}" class="cv-box">${made.html}</div>`);
      cloud.firstAsk = asked[0];
      tweens.push(...made.js);
      // The field checks in the House Rules box: edits.json "gate", [{request: n, to: [x, y] in the phone take's
      // pixels, where the value was typed}]. Each comes up when the model's answer came back, if that is in this beat.
      for (const gate of edits[slot.file]?.gate ?? []) {
        const step = steps[gate.request - 1];
        const tag = step?.typed?.tag.match(/^<([A-Z]+)_(\d+)>$/);
        if (!tag || !step.typed.saved) fail(`footage/edits.json, ${slot.file}: gate request ${gate.request} did not type a saved detail`);
        const answer = when(step.answeredAt);
        if (!(answer < seconds)) continue;
        const what = step.typed.saved.toLowerCase();
        const a = /^[aeiou]/.test(what) ? 'an' : 'a';
        const check = `${a} ${what} into ${a} ${what} field`;
        cloud.steps.push({ at: answer, tag: [tag[1], Number(tag[2])], field: step.typed.field, check, to: framePoint(rects[0], clips[0], gate.to) });
      }
      // Once the search has found none of the card's values, the cloud box turns calm, as in the drawn scene.
      if (made.none) tweens.push(`tl.to('#${id}-frame .lk-cloud',{borderColor:'#0b6b57',backgroundColor:'#eef6f2',duration:0.5,ease:'power2.inOut'},${round(at + made.resultAt + 0.3)});`);
      return;
    }
    if (!media) {
      missingFootage.push(slot.file);
      const standin = slot.standin && [join(ROOT, 'standins', slot.standin), join(ROOT, '../docs/img', slot.standin)].find(existsSync);
      let picture = '';
      if (standin) {
        copyFileSync(standin, join(BUILD, 'media', slot.standin));
        picture = `<img src="media/${slot.standin}" alt="">`;
        rects[i] = contained(box, probeSize(standin));
      }
      into.push(`<div id="${mid}" class="clip box ${box} placeholder" ${timing()} ${track}>${picture}<div class="todo"><b>STAND-IN ${escape(slot.file)}</b></div></div>`);
      return;
    }
    const fit = slot.sound ? { kind: media.kind, cuts: [[0, media.seconds]], speed: 1, labels: [] } : fitClip(media, seconds, edits[slot.file]);
    if (fit.kind === 'invalid') fail(`footage/edits.json, ${slot.file}: ${fit.reason}`);
    fits[i] = fit;
    if (fit.labels.length) speeds.push(`${box === 'phone' || box === 'checkin' ? 'Phone' : box === 'panel' ? 'Laptop' : 'Video'}: ${fit.labels.join(', ')}`);
    const inPhone = box === 'phone' && p.rig;
    const holder = inPhone ? 'phone' : box === 'panel' ? 'win' : box;
    rects[i] = box === 'panel' ? covered('win', media, 0) : checkin ? covered('checkin', media, CROP_Y) : contained(holder, media);
    let el;
    if (fit.kind === 'image') {
      const name = `${slot.file}.png`;
      ffmpeg(['-i', media.path, '-frames:v', '1', join(BUILD, 'media', name)]);
      el = `<img id="${mid}" class="clip" src="media/${name}" ${timing()} ${track} alt="">`;
    } else {
      const name = `${slot.file}.mp4`;
      encodeClip(media.path, join(BUILD, 'media', name), fit, seconds, media.height < 1000 ? 2 : 1);
      el = `<video id="${mid}" class="clip" src="media/${name}" muted playsinline ${timing()} ${track}></video>`;
      if (slot.sound) {
        if (media.hasAudio) addAudio(id, media.path, at, Math.min(media.seconds, seconds));
        else fail(`footage/${slot.file} has no sound, and its sound is the intro line`);
      }
    }
    // The recording sits in an untimed holder (a clip's wrapper must not be timed), inside a zoom wrapper.
    const zoom = `${id}-z${i}`;
    const wrapped = `<div class="zoom" id="${zoom}" data-layout-allow-overflow>${el}</div>`;
    if (inPhone) p.rig.parts.push(wrapped);
    else if (checkin) {
      const place = `left:${SLOT.x}px;top:${SLOT.y}px;width:${SLOT.w}px;height:${SLOT.h}px;border-radius:${SLOT.radius}px;--crop-y:${CROP_Y * 100}%`;
      inner.push(`<div class="hold checkin" style="${place}">${wrapped}</div>`);
      // The vault fills from the card on the phone, each value from its own place: edits.json "vault", {at: seconds
      // into the take, from: [[x, y] in the take's pixels, one per vault row], every: seconds between rows}.
      const vault = edits[slot.file]?.vault;
      if (vault !== undefined) {
        if (!(vault.at >= 0 && vault.from?.every((p) => p.length === 2))) fail(`footage/edits.json, ${slot.file}: "vault" needs {at: seconds into the take, from: [[x, y], ...]}`);
        cloud.fill = { from: vault.from.map((p) => framePoint(rects[i], media, p)), at: beatTime(fit, vault.at), every: vault.every };
      }
    } else if (box === 'panel') {
      side.push(clip(`win-${i}`, 'win', '<i></i><i></i><i></i>', 4));
      side.push(`<div class="hold win-screen">${wrapped}</div>`);
    } else inner.push(`<div class="hold ${box}">${wrapped}</div>`);
    const moves = [
      ...(slot.zooms ?? []),
      ...(edits[slot.file]?.zooms ?? []).map((z) => ({ ...z, at: beatTime(fit, z.at), until: z.until === undefined ? undefined : beatTime(fit, z.until) })),
    ];
    if (checkin && moves.length) fail(`${slot.file}: the check-in picture has no camera moves; remove its zooms`);
    for (const move of moves) addZoom(move, { zoom, holder, rect: rects[i], at, seconds, cams, beatId: id });
  });

  if (checkin) {
    // The agent pill is up while the agent works: from the run's first request, if it comes within this beat.
    const agent = cloud.firstAsk !== undefined && cloud.firstAsk < seconds;
    const opts = { cloud: cloud.body.join('\n'), title: cloud.title, vault: beat.vault, agent, fill: cloud.fill, steps: cloud.steps };
    inner.unshift(`<div id="${id}-frame" class="clip checkin-frame" ${timing()} data-track-index="1">${checkinFrame(opts)}</div>`);
    tweens.push(...checkinTweens(`#${id}-frame`, at, opts));
    if (agent && cloud.firstAsk > 0) tweens.push(`tl.fromTo('#${id}-frame .lk-agent',{opacity:0,y:-10},{opacity:1,y:0,duration:0.4,ease:'power2.out'},${round(at + cloud.firstAsk)});`);
  }

  if (beat.slots.length && beat.layout !== 'split' && !checkin) tweens.push(`tl.fromTo('${beat.slots.map((_, i) => `#${id}-media-${i}`).join(',')}',{opacity:0},{opacity:1,duration:0.4,ease:'power2.out'},${at});`);
  if (side.length) {
    inner.push(`<div class="side" id="${id}-side">${side.join('\n')}</div>`);
    tweens.push(`tl.fromTo('#${id}-side',{opacity:0,y:30},{opacity:1,y:0,duration:0.8,ease:'expo.out'},${round(at + 0.1)});`);
  }
  (beat.callouts ?? []).forEach((callout, n) => {
    if (!callout.search || !beat.slots.some((s) => s.cloud)) over.push(callout_(beat, callout, n, rects, at, seconds));
  });

  if (beat.layout === 'full') top.push(clip('lower', 'lower', escape(beat.caption), 1));
  if (facts.length || speeds.length) {
    const items = [...speeds.map((s) => `<span class="fact speed">${FF}${escape(s)}</span>`), ...facts.map((f) => `<span class="fact">${escape(f)}</span>`)];
    top.push(clip('facts', `facts${beat.layout === 'split' ? ' split' : ''}`, `<div><div class="fx" data-layout-allow-overflow><p>${items.join('')}</p></div></div>`, 9));
    tweens.push(`tl.fromTo('#${id}-facts > div',{opacity:0,y:10},{opacity:1,y:0,duration:0.6,ease:'expo.out'},${round(at + 0.6)});`);
  }

  // Captions of the spoken line, timed to the take when there is one: each sentence over its own placed part.
  captionTimes(beat.voice, p.parts ?? [{ from: 0, to: Math.max(1, seconds - 0.4), at: 0 }]).forEach((chunk, n) => {
      const sid = `${id}-sub-${n}`;
    top.push(
      `<div id="${sid}" class="clip sub${beat.layout === 'split' ? ' side' : ''}" data-start="${round(at + chunk.from)}" data-duration="${round(chunk.to - chunk.from)}" data-track-index="10"><span>${escape(chunk.text)}</span></div>`,
    );
    tweens.push(`tl.fromTo('#${sid} span',{opacity:0},{opacity:1,duration:0.12,ease:'power1.out'},${round(at + chunk.from)});`);
  });

  content.push(`<div class="beat" id="${id}-b"><div class="cam" id="${id}-cam">\n${inner.join('\n')}\n</div></div>`);
  overlay.push(`<div class="beat" id="${id}-o"><div class="cam" id="${id}-ocam">${over.join('\n')}</div>\n${top.join('\n')}\n</div>`);
  if (p.spoken) addAudio(id, p.spoken, at, p.voiceSeconds, p.parts);

  // The seams: blur in after the cut, blur out before the next one. The device leaves with the last beat it is in.
  const layers = `#${id}-b, #${id}-o`;
  if (prev) tweens.push(`tl.fromTo('${layers}',{opacity:0,filter:'blur(10px)',scale:0.985},{opacity:1,filter:'blur(0px)',scale:1,duration:${IN},ease:'power3.out'},${at});`);
  if (next) {
    const leaving = p.rig && next.rig !== p.rig ? `${layers}, #${p.rig.id}` : layers;
    tweens.push(`tl.fromTo('${leaving}',{opacity:1,filter:'blur(0px)',scale:1},{opacity:0,filter:'blur(10px)',scale:1.015,duration:${OUT},ease:'power2.in',immediateRender:false},${round(at + seconds - OUT)});`);
  }
}

// The device that holds the phone recording across its beats: a frame (timed over the run), the screen with each
// beat's recording, and the titles under it. It rises in when the run starts.
function addRig(rig) {
  const first = rig.beats[0];
  const last = rig.beats.at(-1);
  const from = first.at;
  const length = round(last.at + last.seconds - from);
  const timing = `data-start="${round(from)}" data-duration="${length}"`;
  rig.html = `<div class="rig" id="${rig.id}"><div class="cam" id="${rig.id}-cam">
<div id="${rig.id}-glow" class="clip device-glow" ${timing} data-track-index="2"></div>
<div id="${rig.id}-frame" class="clip device" ${timing} data-track-index="2"></div>
<div class="hold screen">${rig.parts.filter((x) => x.startsWith('<div class="zoom"')).join('\n')}</div>
${rig.parts.filter((x) => !x.startsWith('<div class="zoom"')).join('\n')}
</div></div>`;
  tweens.push(`tl.fromTo('#${rig.id}',{opacity:0,y:90},{opacity:1,y:0,duration:1.0,ease:'expo.out'},${round(from + 0.05)});`);
}

// A zoom on a recording, in one of two ways, from zoom.at to zoom.until (seconds into the beat):
//  - in its own box (default): [x, y, w, h] (fractions of the recording) fills the box; the box stays put;
//  - "device": the phone grows by zoom.scale and moves so the rect's centre lands at zoom.to, never past the frame's
//    margin (a scale that cannot fit stops the build); the rest stays.
// Nothing in the footage changes. zoom.duration is the length of the move in (default 0.6 s).
function addZoom(zoom, { zoom: wrapper, holder, rect, at, seconds, cams, beatId }) {
  if (!rect) return;
  const [x, y, w, h] = zoom.rect;
  const move = zoom.duration ?? 0.6;
  const t0 = round(at + zoom.at);
  const t1 = zoom.until === undefined ? undefined : round(at + Math.min(zoom.until, seconds - OUT - 0.5));
  const go = (targets, to, back = to) => {
    const rest = '{x:0,y:0,scale:1}';
    tweens.push(`tl.fromTo('${targets}',${rest},{...${to},duration:${move},ease:'power2.inOut'},${t0});`);
    if (t1 !== undefined) tweens.push(`tl.fromTo('${targets}',${back},{x:0,y:0,scale:1,duration:0.6,ease:'power2.inOut',immediateRender:false},${t1});`);
  };
  const cx = rect.x + (x + w / 2) * rect.w;
  const cy = rect.y + (y + h / 2) * rect.h;
  const rig = cams.find((c) => c.includes('rig-'));
  if (zoom.mode === 'device') {
    const s = zoom.scale;
    const [dx, dy, dw, dh] = DEVICE;
    const room = (size, frame) => frame - 2 * MARGIN - s * size;
    if (room(dw, 1920) < 0 || room(dh, 1080) < 0) {
      fail(`footage/edits.json, ${beatId}: a device zoom of ${s} leaves the frame; at most ${round(Math.min((1920 - 2 * MARGIN) / dw, (1080 - 2 * MARGIN) / dh))}`);
    }
    // Keep the whole device inside the frame's margin, as close to zoom.to as that allows.
    const keep = (want, from, size, frame) => Math.min(frame - MARGIN - s * (from + size), Math.max(MARGIN - s * from, want));
    const to = `{x:${round(keep(zoom.to[0] - s * cx, dx, dw, 1920))},y:${round(keep(zoom.to[1] - s * cy, dy, dh, 1080))},scale:${s}}`;
    tweens.push(`gsap.set('${rig}',{transformOrigin:'0 0'});`);
    go(rig, to);
    fade(`${rig} .device-title`, t0, move, t1);
    return;
  }
  const [bx, by, bw, bh] = BOXES[holder];
  const rx = rect.x - bx + x * rect.w;
  const ry = rect.y - by + y * rect.h;
  const scale = Math.min(bw / (w * rect.w), bh / (h * rect.h));
  // Centre the rect, but never pull an edge of the recording inside the box (no empty band at a side).
  const fit = (want, from, size, box) => (scale * size < box ? want : Math.min(-scale * from, Math.max(box - scale * (from + size), want)));
  const tx = fit(bw / 2 - scale * (rx + (w * rect.w) / 2), rect.x - bx, rect.w, bw);
  const ty = fit(bh / 2 - scale * (ry + (h * rect.h) / 2), rect.y - by, rect.h, bh);
  const to = `{x:${round(tx)},y:${round(ty)},scale:${round(scale)}}`;
  tweens.push(`gsap.set('#${wrapper}',{transformOrigin:'0 0'});`);
  go(`#${wrapper}`, to);
}

// Fades something out for a zoom and back once it is over.
function fade(sel, t0, move, t1) {
  tweens.push(`tl.fromTo('${sel}',{opacity:1},{opacity:0,duration:${round(move * 0.7)},ease:'power2.in'},${t0});`);
  if (t1 !== undefined) tweens.push(`tl.fromTo('${sel}',{opacity:0},{opacity:1,duration:0.6,ease:'power2.out',immediateRender:false},${round(t1 + 0.1)});`);
}

// Where a recording of this size sits inside its box (object-fit: contain), in frame pixels.
function contained(box, { width, height }) {
  const [x, y, w, h] = BOXES[box];
  if (!(width > 0 && height > 0)) return undefined;
  const scale = Math.min(w / width, h / height);
  return { x: x + (w - width * scale) / 2, y: y + (h - height * scale) / 2, w: width * scale, h: height * scale };
}

// The same for object-fit: cover, with share py of the overflow cut at the top: 0 for the laptop window (its lower
// part is empty), CROP_Y for the phone in the check-in picture.
function covered(box, { width, height }, py) {
  const [x, y, w, h] = BOXES[box];
  if (!(width > 0 && height > 0)) return undefined;
  const scale = Math.max(w / width, h / height);
  return { x: x + (w - width * scale) / 2, y: y + (h - height * scale) * py, w: width * scale, h: height * scale };
}

// A point [x, y] of a recording, in frame pixels, for the recording placed at rect.
function framePoint(rect, { width, height }, [x, y]) {
  return [round(rect.x + (x / width) * rect.w), round(rect.y + (y / height) * rect.h)];
}

// A ring around a value on the phone and/or its tag on the panel, a line joining them, and a label. Positions are
// fractions of the recording [x, y, w, h]; they hold for any recording of the same layout.
function callout_(beat, callout, n, rects, at, seconds) {
  const place = (frac, rect) => rect && frac && { x: rect.x + frac[0] * rect.w, y: rect.y + frac[1] * rect.h, w: frac[2] * rect.w, h: frac[3] * rect.h };
  const rings = [place(callout.phone, rects[0]), place(callout.panel, rects[1])].filter(Boolean);
  const id = `${beat.id}-call-${n}`;
  const next = beat.callouts[n + 1];
  const until = next ? next.at : seconds;
  const pad = 10;
  const shapes = rings.map(
    (r) => `<rect class="ring" x="${r.x - pad}" y="${r.y - pad}" width="${r.w + 2 * pad}" height="${r.h + 2 * pad}" rx="14" pathLength="1"/>`,
  );
  if (rings.length === 2) {
    const [a, b] = rings;
    const from = [a.x + a.w + pad, a.y + a.h / 2];
    const to = [b.x - pad, b.y + b.h / 2];
    const mid = (from[0] + to[0]) / 2;
    shapes.push(`<path class="link" d="M${from} C${mid},${from[1]} ${mid},${to[1]} ${to}" pathLength="1"/>`);
  }
  const anchor = rings.at(-1);
  const label = anchor
    ? `left:${Math.round(Math.min(anchor.x, 1500))}px;top:${Math.round(anchor.y + anchor.h + pad + 14)}px`
    : `right:${1920 - PANEL[0] - PANEL[2]}px;top:${PANEL[1] - 52}px`;
  const t = round(at + callout.at);
  // The dash is shorter than its gap and starts past it, so the round cap leaves no dot before the line draws.
  tweens.push(`tl.fromTo('#${id} .ring, #${id} .link',{strokeDashoffset:1.1},{strokeDashoffset:0,duration:0.6,stagger:0.2,ease:'power2.inOut'},${t});`);
  tweens.push(`tl.fromTo('#${id} .call-label',{opacity:0,y:10},{opacity:1,y:0,duration:0.5,ease:'expo.out'},${round(t + 0.4)});`);
  return `<div id="${id}" class="clip callout" data-start="${t}" data-duration="${round(until - callout.at)}" data-track-index="${11 + n}"><svg viewBox="0 0 1920 1080">${shapes.join('')}</svg><p class="call-label" style="${label}">${escape(callout.text)}</p></div>`;
}

// One H.264 file per slot at the beat's exact length: kept parts at their speeds joined, last frame held, a keyframe
// each second so the renderer can seek. A small recording (the phone's 360x720) is scaled up with lanczos, so the
// browser does not blur it when it is zoomed.
function encodeClip(from, to, fit, seconds, upscale = 1) {
  const speeds = fit.speeds ?? fit.cuts.map(() => fit.speed);
  const parts = fit.cuts.map(([a, b], i) => `[0:v]trim=${a}:${b},setpts=(PTS-STARTPTS)/${speeds[i]}[p${i}]`);
  const joined = fit.cuts.map((_, i) => `[p${i}]`).join('') + `concat=n=${fit.cuts.length}:v=1:a=0`;
  const size = upscale > 1 ? `scale=iw*${upscale}:ih*${upscale}:flags=lanczos` : `scale='min(1920,iw)':'min(1720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2`;
  const finish = `fps=${FPS},tpad=stop_mode=clone:stop_duration=${seconds},trim=0:${seconds},${size},format=yuv420p`;
  ffmpeg([
    '-i', from,
    '-filter_complex', `${parts.join(';')};${joined},${finish}[v]`,
    '-map', '[v]', '-an', '-c:v', 'libx264', '-crf', '18', '-g', String(FPS), '-movflags', '+faststart', to,
  ]);
}

// Cuts the silence before and after a take (keeping 0.1 s in front and 0.25 s behind), so a slow start does not
// make the beat longer.
function trimVoice(beatId, from) {
  const to = join(BUILD, 'media', `${beatId}-take.wav`);
  const cut = (keep) => `silenceremove=start_periods=1:start_threshold=-45dB:start_silence=${keep}`;
  ffmpeg(['-i', from, '-vn', '-af', `${cut(0.1)},areverse,${cut(0.25)},areverse`, to]);
  return to;
}

// The take is levelled as a whole, then each part plays at its own time (one part: the whole take at the beat start).
function addAudio(beatId, from, at, seconds, parts = [{ from: 0, to: seconds, at: 0 }]) {
  const name = `${beatId}.wav`;
  ffmpeg(['-i', from, '-vn', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', join(BUILD, 'media', name)]);
  parts.forEach((part, k) => {
    const file = parts.length === 1 ? name : `${beatId}-${k}.wav`;
    const length = round(Math.min(part.to, seconds) - part.from);
    // Short fades, so a cut between two sentences said without a pause does not click.
    const cut = `atrim=start=${part.from}:duration=${length},asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st=${round(length - 0.015)}:d=0.015`;
    if (parts.length > 1) ffmpeg(['-i', join(BUILD, 'media', name), '-af', cut, join(BUILD, 'media', file)]);
    audio.push(
      `<audio id="${beatId}-audio${parts.length === 1 ? '' : `-${k}`}" src="media/${file}" data-start="${round(at + part.at)}" data-duration="${length}" data-track-index="20" data-volume="1"></audio>`,
    );
  });
}

function findClip(file) {
  const path = findMedia(join(ROOT, 'footage'), file, ['mp4', 'mov', 'mkv', 'webm', 'png', 'jpg', 'jpeg']);
  if (!path) return undefined;
  if (/\.(png|jpe?g)$/i.test(path)) return { kind: 'image', path, ...probeSize(path) };
  const info = probe(path);
  const video = info.streams.find((s) => s.codec_type === 'video') ?? {};
  return {
    kind: 'video',
    path,
    width: video.width,
    height: video.height,
    seconds: Number(info.format.duration),
    hasAudio: info.streams.some((s) => s.codec_type === 'audio'),
  };
}

function findMedia(dir, name, extensions) {
  const found = extensions.map((ext) => join(dir, `${name}.${ext}`)).filter((path) => existsSync(path));
  if (found.length > 1) fail(`two files for ${name}: ${found.join(', ')}`);
  return found[0];
}

function probe(path) {
  return JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', path], {
      encoding: 'utf8',
    }),
  );
}

function probeSize(path) {
  const video = probe(path).streams.find((s) => s.codec_type === 'video') ?? {};
  return { width: video.width, height: video.height };
}

function probeSeconds(path) {
  const seconds = Number(probe(path).format.duration);
  if (!(seconds > 0)) fail(`${path}: no duration; export it again as wav, m4a or mp3`);
  return seconds;
}

function ffmpeg(list) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...list], { stdio: ['ignore', 'inherit', 'inherit'] });
}

function page(children, seconds) {
  const faces = [];
  const font = (family, pkg, subset, weight) => {
    const file = `${pkg}-${subset}-${weight}-normal.woff2`;
    copyFileSync(join(ROOT, 'node_modules/@fontsource', pkg, 'files', file), join(BUILD, 'fonts', file));
    const range = subset === 'latin' ? 'U+0000-00FF,U+2000-206F,U+20AC' : 'U+0100-024F,U+1E00-1EFF';
    faces.push(
      `@font-face{font-family:'${family}';font-weight:${weight};src:url('fonts/${file}') format('woff2');unicode-range:${range}}`,
    );
  };
  for (const weight of [400, 600, 700]) for (const subset of ['latin', 'latin-ext']) font('Noto Sans', 'noto-sans', subset, weight);
  font('JetBrains Mono', 'jetbrains-mono', 'latin', 500);
  const style = ['style.css', 'scenes.css'].filter((f) => existsSync(join(ROOT, f))).map((f) => readFileSync(join(ROOT, f), 'utf8')).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<script src="gsap.min.js"></script>
<style>
${faces.join('\n')}
${style}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${seconds}" data-width="1920" data-height="1080" data-fps="${FPS}">
${children.join('\n')}
</div>
<script>
window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
${tweens.join('\n')}
window.__timelines.main = tl;
</script>
</body>
</html>
`;
}

function scriptMarkdown(list) {
  let at = 0;
  const rows = list.map((beat) => {
    const from = at;
    at += beat.seconds;
    return `| ${clock(from)}-${clock(at)} | \`voice/${beat.id}.m4a\` | ${beat.seconds} | ${beat.voice} |`;
  });
  const alternates = storyboard.beats
    .filter((b) => b.variant)
    .flatMap((b) => Object.entries(b.variant).filter(([, v]) => v.voice).map(([key, v]) => `- \`${b.id}\` when ${b.variantOf}=${key}: "${v.voice}"`));
  return `# Voice script

Generated from \`storyboard.json\` by \`node build.mjs --script\`; edit the storyboard, not this file. ${at} s planned,
at about 150 words a minute. The words also appear on screen as captions, so read them as written.

| Time | File | s | Line |
|---|---|---|---|
${rows.join('\n')}

## How to record

- One file per line, named as in the table, into \`video/voice/\` (\`.m4a\`, \`.wav\` or \`.mp3\`). One take per file; if
  you do a line twice, keep only the better file.
- A quiet room with soft things around (a bedroom, not a kitchen). The phone's voice recorder is fine: hold it a hand
  away from your mouth, a bit to the side, the same way for every line.
- Pauses before and after the line do not matter: the build cuts the silence at both ends. Speak at a normal pace. If
  a line runs longer than its seconds, the beat grows, and the video must stay at ${storyboard.maxSeconds} s or less
  (\`./render.sh --final\` checks).
- To redo one line, record that file again and overwrite it, then run \`./render.sh --final\`. Nothing else changes.

The \`--pitch\` cut (about 60 s, for the pitch) uses only these files: ${storyboard.cuts.pitch.map((id) => `\`${id}\``).join(', ')}.
${alternates.length ? `
## Lines for a different cut

If a feature or a take is missing at the 05:00 freeze, the render flag in [SHOTLIST.md](SHOTLIST.md) switches the
beat and its line. Record these too if the flag might be used:

${alternates.join('\n')}
` : ''}`;
}

function clock(s) {
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function escape(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fail(message) {
  console.error(`build: ${message}`);
  process.exit(1);
}

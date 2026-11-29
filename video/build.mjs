// Assembles footage/ and voice/ into a HyperFrames project in .build/.
//   node build.mjs [--final] [--silent] [--pitch] [--script]
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beatSeconds, beatTime, captionChunks, finalProblems, fitClip, resolveBeats, round } from './lib/plan.mjs';
import { cloudSteps, cloudView } from './lib/cloudview.mjs';
import { ICON, scene } from './lib/scenes.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const BUILD = join(ROOT, '.build');
const FPS = 30;
// The footage boxes in frame pixels [x, y, w, h]; style.css places .box.phone and .box.panel the same way.
const BOXES = { phone: [60, 30, 510, 1020], panel: [620, 170, 1240, 690], full: [0, 0, 1920, 1080] };
const args = new Set(process.argv.slice(2));
const known = ['--final', '--silent', '--pitch', '--script'];
for (const arg of args) if (!known.includes(arg)) fail(`unknown argument ${arg}; known: ${known.join(' ')}`);

const storyboard = readJson(join(ROOT, 'storyboard.json'));
const edits = existsSync(join(ROOT, 'footage/edits.json')) ? readJson(join(ROOT, 'footage/edits.json')) : {};
const overrides = {};
const beats = resolveBeats(storyboard, overrides, args.has('--pitch') ? 'pitch' : undefined);

if (args.has('--script')) {
  writeFileSync(join(ROOT, 'SCRIPT.md'), scriptMarkdown(beats));
  console.log('wrote SCRIPT.md');
  process.exit(0);
}

// Only the files this script writes are removed; .build/ holds nothing else.
rmSync(BUILD, { recursive: true, force: true });
for (const dir of ['media', 'fonts']) mkdirSync(join(BUILD, dir), { recursive: true });
copyFileSync(join(ROOT, 'node_modules/gsap/dist/gsap.min.js'), join(BUILD, 'gsap.min.js'));
writeFileSync(join(BUILD, 'package.json'), '{"name":"house-rules-video-build","private":true}\n');

const missingFootage = [];
const missingVoice = [];
const elements = [];
const tweens = [];
const durations = [];
let start = 0;

for (const beat of beats) {
  const clips = beat.slots.map((slot) => findClip(slot.file));
  const voice = findMedia(join(ROOT, 'voice'), beat.id, ['wav', 'm4a', 'mp3']);
  const ownSound = beat.slots.some((slot, i) => slot.sound && clips[i]);
  const spoken = voice && !ownSound ? trimVoice(beat.id, voice) : undefined;
  const voiceSeconds = spoken ? probeSeconds(spoken) : undefined;
  const seconds = beatSeconds(beat, voiceSeconds, clips);
  if (!voice && !ownSound) missingVoice.push(beat.id);
  durations.push(seconds);
  addBeat(beat, clips, seconds, start, voiceSeconds);
  if (voiceSeconds) addAudio(beat.id, spoken, start, voiceSeconds);
  start = round(start + seconds);
}

// A wipe in the accent colour over every cut between beats.
let cut = 0;
durations.slice(0, -1).forEach((d, i) => {
  cut = round(cut + d);
  elements.push(`<div id="wipe-${i}" class="clip wipe" data-start="${round(cut - 0.35)}" data-duration="0.7" data-track-index="30"><i></i></div>`);
  tweens.push(`tl.fromTo('#wipe-${i} i',{x:-2700},{x:2000,duration:0.7,ease:'power2.inOut'},${round(cut - 0.35)});`);
});
writeFileSync(join(BUILD, 'index.html'), page(elements, start));

const problems = finalProblems(beats, {
  missingFootage,
  missingVoice,
  durations,
  maxSeconds: storyboard.maxSeconds,
  silent: args.has('--silent'),
});
console.log(`built .build/index.html: ${start}s, ${missingFootage.length} placeholders, ${missingVoice.length} beats without voice`);
for (const p of problems) console.log(`  ${p.kind} ${p.file ?? p.beat ?? p.seconds ?? ''}`);
if (args.has('--final') && problems.length) fail('not final: fix the lines above, or render a draft without --final');

function addBeat(beat, clips, seconds, at, voiceSeconds) {
  const labels = [...beat.labels];
  const text = (id, cls, html, track = 3) =>
    elements.push(
      `<div id="${beat.id}-${id}" class="clip ${cls}" data-start="${at}" data-duration="${seconds}" data-track-index="${track}">${html}</div>`,
    );

  if (beat.layout === 'scene') {
    const made = scene(beat.scene, beat, at);
    elements.push(
      `<div id="${beat.id}-scene" class="clip scene" data-start="${at}" data-duration="${seconds}" data-track-index="1">${made.html}</div>`,
    );
    tweens.push(...made.js);
  }
  if (beat.layout === 'split') {
    text('caption', 'caption', escape(beat.caption), 1);
    text('brand', 'brand', `${ICON}<span>House Rules</span>`, 2);
    tweens.push(`tl.fromTo('#${beat.id}-caption',{opacity:0,y:16},{opacity:1,y:0,duration:0.35,ease:'power2.out'},${at});`);
  }
  if (beat.layout === 'card') {
    text('caption', 'card-title', escape(beat.caption), 1);
    const body = beat.stats
      ? beat.stats.map(([big, what, note]) => `<div class="stat"><b>${escape(big)}</b><p>${escape(what)}</p><small>${escape(note)}</small></div>`).join('')
      : beat.lines.map((line) => `<p>${escape(line)}</p>`).join('');
    text('lines', beat.stats ? 'card-stats' : 'card-lines', body);
    if (beat.source) text('source', 'card-source', escape(beat.source), 4);
    tweens.push(`tl.fromTo('#${beat.id}-caption',{opacity:0,y:16},{opacity:1,y:0,duration:0.4,ease:'power2.out'},${at});`);
    tweens.push(`tl.fromTo('#${beat.id}-lines > *',{opacity:0,y:24},{opacity:1,y:0,duration:0.5,stagger:0.35,ease:'power2.out'},${at + 0.3});`);
  }

  const rects = [];
  const fits = [];
  beat.slots.forEach((slot, i) => {
    const box = beat.layout === 'full' ? 'full' : i === 0 ? 'phone' : 'panel';
    if (box !== 'full' && slot.title) text(`title-${i}`, `slot-title ${box}-title`, escape(slot.title), 4);
    const clip = clips[i];
    const id = `${beat.id}-media-${i}`;
    const timing = `data-start="${at}" data-duration="${seconds}" data-track-index="${5 + i}"`;
    if (slot.note) {
      // A plain statement box beside the phone: [[seconds into the beat, text], ...].
      const lines = slot.note.map(([, line], n) => `<p class="nt-line nt-l${n}">${escape(line)}</p>`).join('');
      elements.push(`<div id="${id}" class="clip box ${box} note" ${timing}>${lines}</div>`);
      slot.note.forEach(([when], n) =>
        tweens.push(`tl.fromTo('#${id} .nt-l${n}',{opacity:0,x:40},{opacity:1,x:0,duration:0.5,ease:'power3.out'},${round(at + when)});`),
      );
      return;
    }
    if (slot.cloud) {
      // The cloud view, redrawn from this run's session file (footage/<file>.jsonl) and timed to the phone take.
      const src = join(ROOT, 'footage', `${slot.file}.jsonl`);
      if (!existsSync(src)) {
        missingFootage.push(slot.file);
        elements.push(`<div id="${id}" class="clip box ${box} placeholder" ${timing}><div class="todo"><b>STAND-IN ${escape(slot.file)}</b></div></div>`);
        return;
      }
      const steps = cloudSteps(readFileSync(src, 'utf8'));
      const clock = edits[slot.file]?.clock;
      if (!clock || !fits[0]) fail(`footage/edits.json, ${slot.file}: needs "clock": [utc, seconds into the phone take]`);
      const times = steps.map((st) => beatTime(fits[0], clock[1] + (Date.parse(st.at) - Date.parse(clock[0])) / 1000));
      const made = cloudView(id, steps, times, at, seconds);
      elements.push(`<div id="${id}" class="clip box ${box} cloud" ${timing}>${made.html}</div>`);
      tweens.push(...made.js);
      return;
    }
    if (!clip) {
      missingFootage.push(slot.file);
      const standin = slot.standin && [join(ROOT, 'standins', slot.standin), join(ROOT, '../docs/img', slot.standin)].find(existsSync);
      let picture = '';
      if (standin) {
        copyFileSync(standin, join(BUILD, 'media', slot.standin));
        picture = `<img src="media/${slot.standin}" alt="">`;
        rects[i] = contained(box, probeSize(standin));
      }
      elements.push(
        `<div id="${id}" class="clip box ${box} placeholder" ${timing}>${picture}<div class="todo"><b>STAND-IN ${escape(slot.file)}</b></div></div>`,
      );
      return;
    }
    rects[i] = contained(box, clip);
    const fit = slot.sound ? { kind: clip.kind, cuts: [[0, clip.seconds]], speed: 1, labels: [] } : fitClip(clip, seconds, edits[slot.file]);
    if (fit.kind === 'invalid') fail(`footage/edits.json, ${slot.file}: ${fit.reason}`);
    fits[i] = fit;
    if (fit.labels.length) labels.push(`${box === 'phone' ? 'Phone' : 'Panel'}: ${fit.labels.join(', ')}`);
    if (fit.kind === 'image') {
      const name = `${slot.file}.png`;
      ffmpeg(['-i', clip.path, '-frames:v', '1', join(BUILD, 'media', name)]);
      elements.push(`<img id="${id}" class="clip box ${box}" src="media/${name}" ${timing} alt="">`);
      return;
    }
    const name = `${slot.file}.mp4`;
    encodeClip(clip.path, join(BUILD, 'media', name), fit, seconds);
    elements.push(`<video id="${id}" class="clip box ${box}" src="media/${name}" muted playsinline ${timing}></video>`);
    for (const zoom of slot.zooms ?? []) addZoom(id, zoom, at, box, rects[i]);
    if (slot.sound) {
      if (clip.hasAudio) addAudio(beat.id, clip.path, at, Math.min(clip.seconds, seconds));
      else fail(`footage/${slot.file} has no sound, and its sound is the intro line`);
    }
  });

  if (beat.slots.length) tweens.push(`tl.fromTo('${beat.slots.map((_, i) => `#${beat.id}-media-${i}`).join(',')}',{opacity:0,scale:0.98},{opacity:1,scale:1,duration:0.4,ease:'power2.out'},${at});`);
  (beat.callouts ?? []).forEach((callout, n) => addCallout(beat, callout, n, rects, at, seconds));

  if (beat.layout === 'full') text('lower', 'lower', escape(beat.caption), 1);
  if (labels.length) {
    text('labels', `labels${beat.layout === 'split' ? ' side' : ''}`, labels.map((l) => `<span>${escape(l)}</span>`).join(''), 9);
    tweens.push(`tl.fromTo('#${beat.id}-labels span',{opacity:0,x:-20},{opacity:1,x:0,duration:0.4,stagger:0.15},${at + 0.5});`);
  }

  // Captions of the spoken line, timed to the take when there is one.
  const spoken = voiceSeconds ?? Math.max(1, seconds - 0.4);
  captionChunks(beat.voice, spoken).forEach((chunk, n) =>
    elements.push(
      `<div id="${beat.id}-sub-${n}" class="clip sub${beat.layout === 'split' ? ' side' : ''}" data-start="${round(at + chunk.from)}" data-duration="${round(chunk.to - chunk.from)}" data-track-index="10"><span>${escape(chunk.text)}</span></div>`,
    ),
  );
}

// Zooms the recording in its own box onto [x, y, w, h] (fractions of the recording) from zoom.at to zoom.until, so
// a value can be read; the box keeps its place and nothing in the footage changes. Scale and clip are set together
// from one progress value, so the box edges stay still during the move.
function addZoom(id, zoom, at, box, rect) {
  if (!rect) return;
  const [bx, by, bw, bh] = BOXES[box];
  const [x, y, w, h] = zoom.rect;
  const rx = rect.x - bx + x * rect.w;
  const ry = rect.y - by + y * rect.h;
  const scale = Math.min(bw / (w * rect.w), bh / (h * rect.h));
  const tx = bw / 2 - scale * (rx + (w * rect.w) / 2);
  const ty = bh / 2 - scale * (ry + (h * rect.h) / 2);
  const geo = [bw, bh, scale, tx, ty].map(round).join(',');
  const v = `z${id.replace(/\W/g, '')}`;
  tweens.push(`const ${v}={k:0};`);
  const update = `onUpdate:()=>zoomTo('#${id}',[${geo}],${v}.k)`;
  tweens.push(`tl.fromTo(${v},{k:0},{k:1,duration:0.6,ease:'power2.inOut',${update}},${round(at + zoom.at)});`);
  if (zoom.until) tweens.push(`tl.to(${v},{k:0,duration:0.5,ease:'power2.inOut',${update}},${round(at + zoom.until)});`);
}

// Where a recording of this size sits inside its box (object-fit: contain), in frame pixels.
function contained(box, { width, height }) {
  const [x, y, w, h] = BOXES[box];
  if (!(width > 0 && height > 0)) return undefined;
  const scale = Math.min(w / width, h / height);
  return { x: x + (w - width * scale) / 2, y: y + (h - height * scale) / 2, w: width * scale, h: height * scale };
}

// A ring around a value on the phone and/or its tag on the panel, a line joining them, and a label. Positions are
// fractions of the recording [x, y, w, h]; they hold for any recording of the same layout.
function addCallout(beat, callout, n, rects, at, seconds) {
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
    : 'right:60px;top:112px';
  elements.push(
    `<div id="${id}" class="clip callout" data-start="${round(at + callout.at)}" data-duration="${round(until - callout.at)}" data-track-index="${11 + n}"><svg viewBox="0 0 1920 1080">${shapes.join('')}</svg><p class="call-label" style="${label}">${escape(callout.text)}</p></div>`,
  );
  const t = round(at + callout.at);
  tweens.push(`tl.fromTo('#${id} .ring, #${id} .link',{strokeDashoffset:1},{strokeDashoffset:0,duration:0.6,stagger:0.2,ease:'power2.inOut'},${t});`);
  tweens.push(`tl.fromTo('#${id} .call-label',{opacity:0,y:10},{opacity:1,y:0,duration:0.35,ease:'power2.out'},${t + 0.4});`);
}

// One H.264 file per slot at the beat's exact length: kept parts joined, sped up, last frame held, a keyframe each
// second so the renderer can seek.
function encodeClip(from, to, fit, seconds) {
  const parts = fit.cuts.map(([a, b], i) => `[0:v]trim=${a}:${b},setpts=PTS-STARTPTS[p${i}]`);
  const joined = fit.cuts.map((_, i) => `[p${i}]`).join('') + `concat=n=${fit.cuts.length}:v=1:a=0`;
  const finish = `setpts=PTS/${fit.speed},fps=${FPS},tpad=stop_mode=clone:stop_duration=${seconds},trim=0:${seconds},scale='min(1920,iw)':'min(1720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p`;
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

function addAudio(beatId, from, at, seconds) {
  const name = `${beatId}.wav`;
  ffmpeg(['-i', from, '-vn', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', join(BUILD, 'media', name)]);
  elements.push(
    `<audio id="${beatId}-audio" src="media/${name}" data-start="${at}" data-duration="${round(seconds)}" data-track-index="20" data-volume="1"></audio>`,
  );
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
  const style = readFileSync(join(ROOT, 'style.css'), 'utf8');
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
// Scale k of the way to a zoom; the clip keeps the drawn part inside the box.
function zoomTo(sel, [bw, bh, scale, tx, ty], k) {
  const s = 1 + (scale - 1) * k, x = tx * k, y = ty * k;
  const el = document.querySelector(sel);
  el.style.transformOrigin = '0 0';
  el.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
  const c = (v) => Math.max(0, v) + 'px';
  el.style.clipPath = 'inset(' + c(-y / s) + ' ' + c(bw - (bw - x) / s) + ' ' + c(bh - (bh - y) / s) + ' ' + c(-x / s) + ')';
}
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

## Lines for a different cut

If a feature or a take is missing at the 05:00 freeze, the render flag in [SHOTLIST.md](SHOTLIST.md) switches the
beat and its line. Record these too if the flag might be used:

${alternates.join('\n')}
`;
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

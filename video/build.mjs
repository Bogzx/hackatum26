// Assembles footage/ and voice/ into a HyperFrames project in .build/.
//   node build.mjs [--final] [--silent] [--emulator] [--invoice] [--no-shade] [--ask-first-app] [--script]
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beatSeconds, finalProblems, fitClip, resolveBeats, round } from './lib/plan.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const BUILD = join(ROOT, '.build');
const FPS = 30;
const args = new Set(process.argv.slice(2));
const known = ['--final', '--silent', '--emulator', '--invoice', '--no-shade', '--ask-first-app', '--script'];
for (const arg of args) if (!known.includes(arg)) fail(`unknown argument ${arg}; known: ${known.join(' ')}`);

const storyboard = readJson(join(ROOT, 'storyboard.json'));
const edits = existsSync(join(ROOT, 'footage/edits.json')) ? readJson(join(ROOT, 'footage/edits.json')) : {};
const overrides = {};
if (args.has('--emulator')) overrides.mate = false;
if (args.has('--invoice')) overrides.photo = 'invoice';
if (args.has('--no-shade')) overrides.shade = false;
if (args.has('--ask-first-app')) overrides.ask = false;
const beats = resolveBeats(storyboard, overrides);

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
const durations = [];
let start = 0;

for (const beat of beats) {
  const clips = beat.slots.map((slot) => findClip(slot.file));
  const voice = findMedia(join(ROOT, 'voice'), beat.id, ['wav', 'm4a', 'mp3']);
  const ownSound = beat.slots.some((slot, i) => slot.sound && clips[i]);
  const voiceSeconds = voice && !ownSound ? probeSeconds(voice) : undefined;
  const seconds = beatSeconds(beat, voiceSeconds, clips);
  if (!voice && !ownSound) missingVoice.push(beat.id);
  durations.push(seconds);
  addBeat(beat, clips, seconds, start);
  if (voiceSeconds) addAudio(beat.id, voice, start, voiceSeconds);
  start = round(start + seconds);
}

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

function addBeat(beat, clips, seconds, at) {
  const labels = [...beat.labels];
  const text = (id, cls, html, track = 3) =>
    elements.push(
      `<div id="${beat.id}-${id}" class="clip ${cls}" data-start="${at}" data-duration="${seconds}" data-track-index="${track}">${html}</div>`,
    );

  if (beat.layout !== 'full') {
    text('caption', beat.layout === 'card' ? 'card-title' : 'caption', escape(beat.caption), 1);
    if (beat.layout === 'split') text('brand', 'brand', 'House Rules', 2);
  }
  if (beat.layout === 'card') {
    text('lines', 'card-lines', beat.lines.map((line) => `<p>${escape(line)}</p>`).join(''));
  }

  beat.slots.forEach((slot, i) => {
    const box = beat.layout === 'full' ? 'full' : i === 0 ? 'phone' : 'panel';
    if (box !== 'full' && slot.title) text(`title-${i}`, `slot-title ${box}-title`, escape(slot.title), 4);
    const clip = clips[i];
    const id = `${beat.id}-media-${i}`;
    const timing = `data-start="${at}" data-duration="${seconds}" data-track-index="${5 + i}"`;
    if (!clip) {
      missingFootage.push(slot.file);
      const standin = slot.standin ? join(ROOT, '../docs/img', slot.standin) : undefined;
      let picture = '';
      if (standin && existsSync(standin)) {
        copyFileSync(standin, join(BUILD, 'media', slot.standin));
        picture = `<img src="media/${slot.standin}" alt="">`;
      }
      elements.push(
        `<div id="${id}" class="clip box ${box} placeholder" ${timing}>${picture}<div class="todo"><b>PLACEHOLDER ${escape(slot.file)}</b><span>${escape(slot.describe)}</span></div></div>`,
      );
      return;
    }
    const fit = slot.sound ? { kind: clip.kind, cuts: [[0, clip.seconds]], speed: 1, labels: [] } : fitClip(clip, seconds, edits[slot.file]);
    if (fit.kind === 'invalid') fail(`footage/edits.json, ${slot.file}: ${fit.reason}`);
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
    if (slot.sound) {
      if (clip.hasAudio) addAudio(beat.id, clip.path, at, Math.min(clip.seconds, seconds));
      else fail(`footage/${slot.file} has no sound, and its sound is the intro line`);
    }
  });

  if (beat.layout === 'full') text('lower', 'lower', escape(beat.caption), 1);
  if (labels.length) text('labels', 'labels', labels.map((l) => `<span>${escape(l)}</span>`).join(''), 9);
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
  if (/\.(png|jpe?g)$/i.test(path)) return { kind: 'image', path };
  const info = probe(path);
  return {
    kind: 'video',
    path,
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
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', path], {
      encoding: 'utf8',
    }),
  );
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
  // Captions slide in at the start of their beat.
  const tweens = beats
    .map((beat, i) => {
      const at = round(durations.slice(0, i).reduce((a, b) => a + b, 0));
      const ids = beat.layout === 'full' ? [`#${beat.id}-lower`] : [`#${beat.id}-caption`];
      if (beat.layout === 'card') ids.push(`#${beat.id}-lines`);
      return `tl.fromTo(${JSON.stringify(ids.join(','))},{opacity:0,y:16},{opacity:1,y:0,duration:0.35,ease:'power2.out'},${at});`;
    })
    .join('\n');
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
${tweens}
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
    const footage = beat.slots.length ? beat.slots.map((s) => `\`${s.file}\``).join(', ') : 'text card';
    return `| ${clock(from)}-${clock(at)} | ${beat.id} | ${beat.seconds} | ${beat.voice} | ${beat.caption} | ${footage} |`;
  });
  return `# Voice script

Generated from \`storyboard.json\` by \`node build.mjs --script\`; edit the storyboard, not this file. ${at} seconds
planned. Record one file per beat as \`voice/<beat>.wav\` (or .m4a, .mp3), with no silence at the start. The intro is
the camera clip \`footage/intro.mp4\` with its own sound. A beat grows if its take is longer than planned.

| Time | Beat | s | Voice line | Caption | Footage |
|---|---|---|---|---|---|
${rows.join('\n')}

## Other versions of two lines

Use these if the recording or the feature is not there at the freeze.

${storyboard.beats
  .filter((b) => b.variant)
  .flatMap((b) => Object.entries(b.variant).map(([key, v]) => `- \`${b.id}\` with ${b.variantOf}=${key}: "${v.voice}"`))
  .join('\n')}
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

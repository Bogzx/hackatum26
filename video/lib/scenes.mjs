// The animated beats: HTML for one beat and its GSAP tweens at absolute times. Every drawn beat is labelled
// "Illustration" in the storyboard; the values are the made-up guest of the demo's specimen ID card.
import { readFileSync } from 'node:fs';

// The House Rules launcher icon (device/entry startIcon.png): a closed eye on indigo.
export const ICON = `<svg class="icon" viewBox="0 0 1024 1024" aria-hidden="true">
<rect width="1024" height="1024" rx="224" fill="#1E1B4B"/>
<g fill="none" stroke="#fff" stroke-width="60" stroke-linecap="round">
<path class="lid" pathLength="1" d="M268 400 Q512 650 756 400"/>
<path class="lash" d="M392 540 L352 616"/><path class="lash" d="M512 568 L512 650"/><path class="lash" d="M632 540 L672 616"/>
</g></svg>`;

const tag = (kind, n) => `<span class="tag">${kind}<small>${n}</small></span>`;
const CHECK = '<svg class="ck" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6"/></svg>';

export function scene(name, beat, at) {
  const scenes = {
    title,
    close,
    approaches,
    answer: (b, a) => approaches(b, a, true),
    leak,
    leakSent: (b, a) => leak(b, a, true),
    ourWay,
    how,
    results,
  };
  if (!scenes[name]) throw new Error(`storyboard: unknown scene ${name}`);
  return scenes[name](beat, at);
}

// The words of a beat's voice line that a scene acts on, with the share of the beat to use if the line no longer
// holds them (scenes.test.mjs checks that the storyboard's lines hold every one).
export const CUES = {
  leak: { read: ['They read your screen', 0.45], send: ['send it to the cloud', 0.65] },
  leakSent: {
    server: ["someone else's server", 0.25],
    name: ['your name', 0.5],
    birth: ['birth date', 0.6],
    id: ['ID number', 0.7],
    home: ['home address', 0.85],
  },
  ourWay: {
    tags: ['The cloud gets tags', 0.16],
    vault: ["the phone's vault", 0.45],
    back: ['go back only', 0.58],
    check: ['names only into name fields', 0.75],
  },
  how: {
    hidden: ['every word starts hidden', 0.03],
    common: ['Common words come back', 0.14],
    rules: ['Then the phone hides', 0.25],
    paper: ['We also found a formula', 0.56],
  },
};

// A GSAP target string for selectors inside this beat's scene only; each part of a selector list is scoped, so a
// class that several scenes share (.lk-cloud, .lk-r0 small) never reaches another scene.
const scoped = (beat) => (sel) => `'${sel.split(',').map((part) => `#${beat.id}-scene ${part.trim()}`).join(', ')}'`;

// Seconds into the beat at which the phrase is spoken. Captions spread the line evenly over its words
// (plan.mjs captionChunks, over the beat less 0.4 s), so what a scene shows here lands with the caption saying it.
export function cue(beat, [phrase, share]) {
  const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
  const words = (beat.voice ?? '').split(/\s+/).filter(Boolean).map(norm);
  const want = phrase.split(/\s+/).map(norm);
  for (let i = 0; i + want.length <= words.length; i++) {
    if (want.every((w, j) => words[i + j] === w)) return Math.round(((i * (beat.seconds - 0.4)) / words.length) * 1000) / 1000;
  }
  return Math.round(share * beat.seconds * 1000) / 1000;
}

// Where each sentence of the voice line starts, and where its words after its first colon start, in seconds into the
// beat (the captions' even word spread, as in cue).
export function sentenceTimes(beat) {
  const words = (beat.voice ?? '').split(/\s+/).filter(Boolean);
  const per = (beat.seconds - 0.4) / words.length;
  const at = (i) => Math.round(i * per * 1000) / 1000;
  const out = [];
  let open = true;
  words.forEach((w, i) => {
    if (open) out.push({ at: at(i) });
    open = /[.!?]$/.test(w);
    const last = out.at(-1);
    if (last.after === undefined && w.endsWith(':') && i + 1 < words.length) last.after = at(i + 1);
  });
  return out;
}

// The opener: the icon draws itself, the name rises into place, then the one line about the project and where it was
// built. beat.lines: [line, credit]. Everything has landed by 2.3 s; the card then drifts a little closer until the
// seam into the leak scene, so the hold is not a still.
function title(beat, at) {
  const [line, credit] = beat.lines ?? [];
  if (!line || !credit) throw new Error(`storyboard: ${beat.id} needs lines [line, credit]`);
  const html = `<div class="sc-title">
<div class="sc-title-icon">${ICON}</div>
<p class="sc-title-name"><span>House Rules</span></p>
<p class="sc-title-line">${line}</p>
<i class="sc-title-rule"></i>
<p class="sc-title-credit">${credit}</p>
</div>`;
  const s = scoped(beat);
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  const js = [
    `tl.fromTo(${s('.sc-title')},{scale:1},{scale:1.035,duration:${beat.seconds},ease:'none'},${t(0)});`,
    `tl.fromTo(${s('.sc-title-icon')},{opacity:0,scale:0.85},{opacity:1,scale:1,duration:0.7,ease:'expo.out'},${t(0.1)});`,
    `tl.fromTo(${s('.lid')},{strokeDasharray:'1 1.2',strokeDashoffset:1.1},{strokeDashoffset:0,duration:0.6,ease:'power2.inOut'},${t(0.3)});`,
    `tl.fromTo(${s('.lash')},{opacity:0,y:-16},{opacity:1,y:0,duration:0.35,stagger:0.08,ease:'power3.out'},${t(0.8)});`,
    `tl.fromTo(${s('.sc-title-name span')},{yPercent:105},{yPercent:0,duration:0.8,ease:'expo.out'},${t(0.55)});`,
    `tl.fromTo(${s('.sc-title-line')},{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.5,ease:'power2.out'},${t(1.2)});`,
    `tl.fromTo(${s('.sc-title-rule')},{scaleX:0},{scaleX:1,duration:0.6,ease:'expo.inOut'},${t(1.5)});`,
    `tl.fromTo(${s('.sc-title-credit')},{opacity:0,y:12},{opacity:1,y:0,duration:0.6,ease:'expo.out'},${t(1.7)});`,
  ];
  return { html, js };
}

// The close: the icon draws itself, the name resolves letter by letter, then the line, the link and where it was
// built. Everything has landed by 2.3 s and holds.
function close(beat, at) {
  const [line, url, built] = beat.lines;
  const name = [...'House Rules'].map((ch) => `<span>${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
  const html = `<div class="sc-close">
<div class="sc-close-icon">${ICON}</div>
<p class="sc-close-name">${name}</p>
<p class="sc-close-line">${line}</p>
<p class="sc-close-url">${url}</p>
<p class="sc-close-built">${built}</p>
</div>`;
  const s = scoped(beat);
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  const js = [
    `tl.fromTo(${s('.sc-close-icon')},{opacity:0,scale:0.85},{opacity:1,scale:1,duration:0.7,ease:'expo.out'},${t(0.1)});`,
    `tl.fromTo(${s('.lid')},{strokeDasharray:'1 1.2',strokeDashoffset:1.1},{strokeDashoffset:0,duration:0.6,ease:'power2.inOut'},${t(0.3)});`,
    `tl.fromTo(${s('.lash')},{opacity:0,y:-16},{opacity:1,y:0,duration:0.35,stagger:0.08,ease:'power3.out'},${t(0.8)});`,
    `tl.fromTo(${s('.sc-close-name span')},{opacity:0.15,filter:'blur(6px)'},{opacity:1,filter:'blur(0px)',duration:0.3,stagger:0.06,ease:'power2.out'},${t(0.5)});`,
    `tl.fromTo(${s('.sc-close-line')},{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.4,ease:'power2.out'},${t(1.4)});`,
    `tl.fromTo(${s('.sc-close-url, .sc-close-built')},{opacity:0,y:12},{opacity:1,y:0,duration:0.6,stagger:0.2,ease:'expo.out'},${t(1.8)});`,
  ];
  return { html, js };
}

// The four ways others protect an agent's input, each with its weak point (README "What is new"). With ours, the
// same four tiles: the weak point is struck through and House Rules' answer to it comes in.
// beat.tiles: [[approach, weak point, our answer], ...]. The voice names one tile per sentence after the first
// ("Trust the cloud, ...: their cloud still ..."), so a tile comes in with its sentence and its weak point with
// the words after the colon; a line with another shape falls back to even steps.
function approaches(beat, at, ours = false) {
  const X = '<svg class="ap-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const tiles = beat.tiles
    .map(
      ([name, weak, answer], i) => `<div class="ap-tile ap-t${i}">
  <div class="ap-icon">${ICONS[i] ?? ''}</div>
  <p class="ap-name">${name}</p>
  <p class="ap-weak">${X}<span><span class="ap-wtext">${weak}</span></span></p>
  ${ours ? `<p class="ap-ours">${CHECK}<span>${answer}</span></p>` : ''}
</div>`,
    )
    .join('');
  const html = `<div class="sc-ap${ours ? ' sc-ap-ours' : ''}">
<p class="ap-head">${ours ? `${ICON}<span>House Rules</span>` : '<span>What others do</span>'}</p>
<div class="ap-grid">${tiles}</div>
</div>`;
  const s = scoped(beat);
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  const said = sentenceTimes(beat);
  const fits = said.length === beat.tiles.length + 1;
  const step = (beat.seconds - 2.5) / beat.tiles.length;
  const tileAt = (i) => (fits ? said[i + 1].at : 0.8 + i * step);
  const weakAt = (i) => (fits && said[i + 1].after !== undefined ? said[i + 1].after : tileAt(i) + 1.0);
  const js = [`tl.fromTo(${s('.ap-head')},{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.4,ease:'power2.out'},${t(0.1)});`];
  if (!ours) {
    beat.tiles.forEach((_, i) => {
      js.push(`tl.fromTo(${s(`.ap-t${i}`)},{opacity:0,y:28,filter:'blur(8px)'},{opacity:1,y:0,filter:'blur(0px)',duration:0.7,ease:'expo.out'},${t(Math.max(0.3, tileAt(i) - 0.15))});`);
      js.push(`tl.fromTo(${s(`.ap-t${i} .ap-icon svg > *`)},{strokeDashoffset:1.1},{strokeDashoffset:0,duration:0.7,stagger:0.1,ease:'power2.inOut'},${t(Math.max(0.4, tileAt(i)))});`);
      js.push(`tl.fromTo(${s(`.ap-t${i} .ap-weak`)},{opacity:0,x:-12},{opacity:1,x:0,duration:0.5,ease:'expo.out'},${t(weakAt(i))});`);
    });
  } else {
    js.push(`tl.fromTo(${s('.ap-tile')},{opacity:0},{opacity:1,duration:0.4},${t(0)});`);
    js.push(`tl.set(${s('.ap-icon svg > *')},{strokeDashoffset:0},${t(0)});`);
    beat.tiles.forEach((_, i) => {
      const when = Math.max(0.6, tileAt(i));
      js.push(`tl.fromTo(${s(`.ap-t${i} .ap-wtext`)},{'--k':'0%'},{'--k':'100%',duration:0.4,ease:'power2.inOut'},${t(when - 0.1)});`);
      js.push(`tl.to(${s(`.ap-t${i} .ap-weak`)},{opacity:0.4,duration:0.3},${t(when + 0.2)});`);
      js.push(`tl.to(${s(`.ap-t${i}`)},{borderColor:'#0b6b57',duration:0.4,ease:'power2.inOut'},${t(when + 0.1)});`);
      js.push(`tl.to(${s(`.ap-t${i} .ap-icon svg`)},{stroke:'#0b6b57',duration:0.4},${t(when + 0.1)});`);
      js.push(`tl.fromTo(${s(`.ap-t${i} .ap-ours`)},{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.4,ease:'power2.out'},${t(when + 0.25)});`);
    });
  }
  return { html, js };
}

// Line icons for the four approaches: a cloud, a key, a raised hand, a magnifier.
const ICONS = [
  '<svg viewBox="0 0 64 64"><path pathLength="1" d="M18 46h30a10 10 0 0 0 0-20 14 14 0 0 0-27-3 11 11 0 0 0-3 23z"/></svg>',
  '<svg viewBox="0 0 64 64"><circle pathLength="1" cx="22" cy="32" r="10"/><path pathLength="1" d="M32 32h24M48 32v8M56 32v6"/></svg>',
  '<svg viewBox="0 0 64 64"><path pathLength="1" d="M22 34V14a4 4 0 0 1 8 0v16M30 28V10a4 4 0 0 1 8 0v18M38 28V14a4 4 0 0 1 8 0v22c0 12-8 20-18 20-8 0-12-6-16-12l-4-8a4 4 0 0 1 7-4l5 6"/></svg>',
  '<svg viewBox="0 0 64 64"><circle pathLength="1" cx="27" cy="27" r="15"/><path pathLength="1" d="M38 38l16 16"/></svg>',
];

// The check-in scenes (leak, leakSent, ourWay) share one layout, so the fixed version reads as the same picture:
// the phone on the left, the cloud on the right, and in ourWay House Rules in the gap between them.
// n is the tag the live run gave each saved detail (footage/fill-cloud.jsonl: Surname <DETAIL_1>, ...).
const GUEST = [
  ['Given names', 'OTTILIE MAREN', 2],
  ['Surname', 'BRENNECKE', 1],
  ['Date of birth', '07.11.1988', 3],
  ['Document number', 'CF91WRTKW', 5],
  ['Home address', 'Lindenhof 12a, 80331 Musterstadt', 7],
];
// Frame pixels of what moves between the boxes; scenes.css places the boxes to match. The gate holds a value on its
// top line (GATE_IN, its centre) and that value's tag on its bottom line (GATE_OUT).
const FIELD_TEXT = (i) => [184, 260 + 104 * i];
const ROW_TEXT = (i) => [1148, 236 + 104 * i];
const GATE_IN = [830, 251];
const GATE_OUT = [830, 321];
// The value text of vault row i when the vault box sits at `top` in the House Rules box (ourWay 430, the frame
// FRAME_VAULT_TOP), measured in the browser: rows are 38.5 px apart. VAULT_MID is the middle of the row's first
// line in the value column, where a chip lands.
const VAULT_TEXT = (i, top = 430) => [771, Math.round(top + 147 + 38.5 * i)];
const VAULT_MID = (i, top) => [VAULT_TEXT(i, top)[0] + 109, VAULT_TEXT(i, top)[1] + 14];
const FRAME_VAULT_TOP = 396;
const YELLOW = 'rgba(255,214,102,0.9)';

// The scan line sweeps over the form's text on purpose (the agent reading the screen), so it may cover it.
function checkinPhone(extra = '') {
  const fields = GUEST.map(
    ([k, v], i) =>
      `<label style="top:${128 + 104 * i}px">${k}</label><div class="lk-field lk-f${i}" style="top:${152 + 104 * i}px"><span class="lk-v lk-v${i}">${v}</span></div>`,
  ).join('');
  return phoneBox(`<div class="lk-screen">
  <p class="lk-status">09:41</p>
  <p class="lk-app">Demo Check-in</p><p class="lk-sub">Guest details</p>${fields}
  <p class="lk-btn">Continue</p>
  <div class="lk-scan" data-layout-allow-occlusion></div>${extra}
</div>`);
}

function checkinCloud(values, stamp, extra = '') {
  const rows = GUEST.map(
    ([k, v, n], i) =>
      `<div class="lk-row lk-r${i}" style="top:${110 + 104 * i}px"><i class="lk-rbg"></i><small>${k}</small><span class="lk-rv">${values ? v : tag('DETAIL', n)}</span></div>`,
  ).join('');
  return cloudBox('<span class="lk-c1">Cloud model</span><span class="lk-c2">Someone else\'s server</span>', `${rows}
  <p class="lk-stamp">${stamp}</p>${extra}`);
}

// The boxes of the check-in picture. leak, leakSent, ourWay and checkinFrame all build from these, so the real run's
// beats show the same picture as the drawn ones.
const phoneBox = (screen) => `<div class="lk-phone">${screen}</div>`;
const cloudBox = (head, body, cls = '') => `<div class="lk-cloud${cls}">
  <p class="lk-cloud-head">${head}</p>
  ${body}
</div>`;
const AGENT = '<div class="lk-agent"><span class="lk-dot"></span>AI agent reading the screen</div>';
const ZONE = '<div class="ow-zone"><span>On your phone</span></div>';
const LOCK = '<svg class="ow-lock" viewBox="0 0 24 24"><path class="ow-shackle" d="M8 11V8a4 4 0 0 1 8 0v3"/><rect x="5" y="11" width="14" height="10" rx="2"/></svg>';
const GATE = `<p class="ow-gate-label">Private values become tags</p>
  <div class="ow-gate"><svg class="ow-arrow" viewBox="0 0 24 32" aria-hidden="true"><path d="M12 3v25M5 21l7 7 7-7"/></svg></div>`;
const layerBox = (inner) => `<div class="ow-layer">
  <p class="ow-head">${ICON}<span>House Rules</span></p>
  ${inner}
</div>`;
// rows: [kind, n, value], one vault row each (.ow-vr0, .ow-vr1, ...; the value is .ow-vv).
const vaultBox = (rows) =>
  `<div class="ow-vault"><p class="ow-vault-head">${LOCK}Vault · stays on the phone</p>${rows.map(([kind, n, v], i) => `<p class="ow-vrow ow-vr${i}">${tag(kind, n)}<span class="ow-vv">${v}</span></p>`).join('')}</div>`;

// The check-in picture as a frame for the real run's beats (build.mjs's `checkin` layout): the same boxes, classes
// and frame positions as leak, leakSent and ourWay, with slots to fill. checkinTweens moves it; both take the same opts.
//   phone: HTML for the phone's inner area (CHECKIN.phone), e.g. the recording; it is clipped to the screen.
//   cloud: HTML for the cloud box under its title (CHECKIN.cloud).
//   title: the cloud box's title.
//   vault: [kind, n, value] rows; with it, House Rules sits in the gap with its gate and the vault, as in ourWay.
//   agent: the "AI agent reading the screen" pill above the phone.
//   calm: the cloud box green, as ourWay leaves it once it holds only tags.
//   fill: {from, at, every = 0.4}: the vault fills from the phone, one row at a time, from its last row up: the last
//     row's value leaves its start point at `at` s into the beat, each row above it `every` s later, and each lands
//     in its row. `from` is one frame point [x, y] for every row (e.g. the card on the phone) or one point per vault
//     row, in the vault's order (each value's place on the card).
//   steps: [{at, tag: [kind, n], field, check, to: [x, y]}]: one field check each, as in ourWay: at `at` s the card
//     "<tag> -> field" comes up under the gate with its tick line `check`, then the value of the vault row with that
//     tag flies to frame point `to` (the phone's field) and lands there; the card stays until the next step.
// Without fill and steps everything is visible as built; with them, checkinTweens brings the rows and cards in.
export function checkinFrame(opts = {}) {
  const { phone = '', cloud = '', title = 'Cloud model', vault, agent = false, calm = false, fill, steps = [] } = opts;
  const rows = stepRows(opts);
  const starts = fillStarts(opts);
  const cards = steps.map(({ tag: [kind, n], field, check }, k) => `<div class="ow-check lk-st${k}"><p>${tag(kind, n)} → “${field}”</p><p class="ow-ok">${CHECK} ${check}</p></div>`);
  const chips = [
    ...starts.map(([x, y], i) => `<span class="ow-chip lk-fc${i}" style="left:${x}px;top:${y}px">${vault[i][2]}</span>`),
    ...steps.map((_, k) => {
      const [x, y] = VAULT_TEXT(rows[k], FRAME_VAULT_TOP);
      return `<span class="ow-back lk-sc${k}" style="left:${x}px;top:${y}px">${vault[rows[k]][2]}</span>`;
    }),
  ];
  return `<div class="sc-lk sc-ow lk-frame">
${vault ? ZONE : ''}
${phoneBox(`<div class="lk-slot">${phone}</div>`)}
${agent ? AGENT : ''}
${vault ? layerBox([GATE, ...cards, vaultBox(vault)].join('\n  ')) : ''}
${cloudBox(`<span>${title}</span>`, `<div class="lk-cloud-body">${cloud}</div>`, calm ? ' lk-calm' : '')}
${chips.join('\n')}
</div>`;
}

// The GSAP lines that move checkinFrame(opts): scope is a selector for the element that holds the frame (e.g.
// '#fill-frame'), at the beat's start in seconds on the film's timeline.
export function checkinTweens(scope, at, opts = {}) {
  const { vault = [], fill, steps = [] } = opts;
  const rows = stepRows(opts);
  const starts = fillStarts(opts);
  const s = (sel) => `'${sel.split(',').map((part) => `${scope} ${part.trim()}`).join(', ')}'`;
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  const js = [];
  if (fill) {
    // Bottom row first: the vault is below and right of the card, so the value in flight is always the one further
    // down and moves away from those still waiting, and it lands above the rows already in, never across them.
    // Chips pop to 0.9: the card's lines are 27 px apart and a chip is 27 px tall.
    starts.forEach(([fx, fy], i) => {
      const [vx, vy] = VAULT_MID(i, FRAME_VAULT_TOP);
      const go = fill.at + (starts.length - 1 - i) * (fill.every ?? 0.4);
      js.push(
        `tl.fromTo(${s(`.lk-fc${i}`)},{opacity:0,x:0,y:0,xPercent:-50,yPercent:-50,scale:0.8},{opacity:1,scale:0.9,duration:0.2,ease:'power2.out'},${t(go)});`,
        `tl.to(${s(`.lk-fc${i}`)},{x:${vx - fx},y:${vy - fy},scale:0.7,duration:0.6,ease:'power2.inOut'},${t(go + 0.2)});`,
        // The chip is gone as it lands, then its row comes in: the two never show over each other.
        `tl.to(${s(`.lk-fc${i}`)},{opacity:0,duration:0.1},${t(go + 0.72)});`,
        `tl.fromTo(${s(`.ow-vr${i}`)},{opacity:0,y:-10},{opacity:1,y:0,duration:0.3,ease:'power2.out'},${t(go + 0.82)});`,
      );
    });
  }
  steps.forEach((step, k) => {
    const i = rows[k];
    const [vx, vy] = VAULT_TEXT(i, FRAME_VAULT_TOP);
    const [tx, ty] = step.to;
    const fly = step.at + 0.9;
    js.push(
      `tl.fromTo(${s(`.lk-st${k}`)},{opacity:0,y:12},{opacity:1,y:0,duration:0.5,ease:'expo.out'},${t(step.at)});`,
      `tl.fromTo(${s(`.lk-st${k} .ow-ok`)},{opacity:0},{opacity:1,duration:0.3},${t(step.at + 0.5)});`,
      `tl.fromTo(${s(`.lk-st${k} .ow-ok .ck`)},{scale:0.4},{scale:1,duration:0.4,ease:'back.out(1.6)'},${t(step.at + 0.5)});`,
      // The value lifts out of its vault row (hidden there while it flies) and lands in the phone's field.
      `tl.fromTo(${s(`.ow-vr${i}`)},{backgroundColor:'rgba(255,255,255,0.22)'},{backgroundColor:'rgba(255,255,255,0)',duration:0.6,immediateRender:false},${t(fly)});`,
      `tl.set(${s(`.lk-sc${k}`)},{opacity:1},${t(fly)});`,
      `tl.set(${s(`.ow-vr${i} .ow-vv`)},{opacity:0},${t(fly)});`,
      `tl.fromTo(${s(`.lk-sc${k}`)},{x:0,y:0,xPercent:0,yPercent:0},{x:${tx + 4 - vx},y:${ty - vy},xPercent:-50,yPercent:-50,duration:0.7,ease:'power2.inOut',immediateRender:false},${t(fly)});`,
      `tl.to(${s(`.lk-sc${k}`)},{opacity:0,duration:0.2},${t(fly + 0.7)});`,
      `tl.to(${s(`.ow-vr${i} .ow-vv`)},{opacity:1,duration:0.25,ease:'power2.out'},${t(fly + 0.7)});`,
    );
    if (k + 1 < steps.length) js.push(`tl.to(${s(`.lk-st${k}`)},{opacity:0,y:-8,duration:0.25,ease:'power2.in'},${t(steps[k + 1].at - 0.25)});`);
  });
  return js;
}

// Where each vault row's value starts when the vault fills: fill.from for every row, or its own point; a named error
// when the points and the rows don't pair up. No fill: no starts.
function fillStarts({ vault = [], fill }) {
  if (!fill) return [];
  if (!Array.isArray(fill.from[0])) return vault.map(() => fill.from);
  if (fill.from.length !== vault.length) throw new Error(`checkinFrame: fill has ${fill.from.length} start points for ${vault.length} vault rows`);
  return fill.from;
}

// The vault row each step's value comes from, or a named error for a step whose tag is not in the vault.
function stepRows({ vault = [], steps = [] }) {
  return steps.map(({ tag: [kind, n] }, k) => {
    const i = vault.findIndex(([vk, vn]) => vk === kind && vn === n);
    if (i < 0) throw new Error(`checkinFrame: step ${k} uses ${kind} ${n}, which is not in the vault`);
    return i;
  });
}
// Frame pixels of checkinFrame's slots (scenes.css: .lk-phone border-box 440x780 at 130,80 with a 16 px frame; the
// cloud box 680x770 at 1090,90 with a 4 px border, body inset 36 px under a 110 px title band).
export const CHECKIN = {
  phone: { x: 146, y: 96, w: 408, h: 748, radius: 38 },
  cloud: { x: 1130, y: 204, w: 600, h: 616 },
};

// Without protection: the agent fills the form, reads the screen and sends it to the cloud as it is, values and all.
// With sent, the cloud starts full and is named for what it is while the voice lists what it holds.
function leak(beat, at, sent = false) {
  const html = `<div class="sc-lk${sent ? ' lk-sent' : ''}">
${checkinPhone()}
${AGENT}
<svg class="lk-flow" viewBox="0 0 1920 1080" aria-hidden="true"><path class="lk-path" pathLength="1" d="M570 470 C760 470 900 430 1090 430"/></svg>
${checkinCloud(true, 'Sent as it is')}
</div>`;
  const s = scoped(beat);
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  if (sent) {
    const c = (k) => cue(beat, CUES.leakSent[k]);
    const rowsAt = [c('name'), c('name'), c('birth'), c('id'), c('home')];
    const js = [
      `tl.fromTo(${s('.lk-phone, .lk-cloud, .lk-agent')},{opacity:0},{opacity:1,duration:0.4},${t(0)});`,
      ...rowsAt.flatMap((when, i) => [
        `tl.to(${s(`.lk-r${i} .lk-rv`)},{color:'#a8201a',duration:0.3},${t(when)});`,
        `tl.to(${s(`.lk-r${i} .lk-rbg`)},{backgroundColor:'#fff6f5',boxShadow:'0 0 0 3px rgba(168,32,26,0.35)',duration:0.3},${t(when)});`,
      ]),
      `tl.to(${s('.lk-cloud')},{borderColor:'#a8201a',backgroundColor:'#fce9e7',duration:0.5,ease:'power2.inOut'},${t(c('server'))});`,
      `tl.to(${s('.lk-c1')},{opacity:0,filter:'blur(6px)',duration:0.2},${t(c('server'))});`,
      `tl.fromTo(${s('.lk-c2')},{opacity:0,filter:'blur(6px)'},{opacity:1,filter:'blur(0px)',duration:0.3,ease:'power2.out'},${t(c('server') + 0.2)});`,
      `tl.fromTo(${s('.lk-stamp')},{opacity:0,scale:2.2,rotation:-14},{opacity:1,scale:1,rotation:-6,duration:0.45,ease:'back.out(1.8)'},${t(c('server') + 0.7)});`,
    ];
    return { html, js };
  }
  const c = (k) => cue(beat, CUES.leak[k]);
  const read = c('read');
  const send = c('send');
  const js = [
    `tl.fromTo(${s('.lk-phone')},{opacity:0,y:40},{opacity:1,y:0,duration:0.8,ease:'expo.out'},${t(0)});`,
    `tl.fromTo(${s('.lk-cloud')},{opacity:0,x:60},{opacity:1,x:0,duration:0.8,ease:'expo.out'},${t(0.35)});`,
    `tl.fromTo(${s('.lk-agent')},{opacity:0,y:-10},{opacity:1,y:0,duration:0.4,ease:'power2.out'},${t(0.8)});`,
    // The agent fills the form, one field after the other.
    ...GUEST.map(
      (_, i) =>
        `tl.fromTo(${s(`.lk-v${i}`)},{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:0.4,ease:'steps(12)'},${t(1.0 + i * Math.min(0.45, (read - 1.5) / 5))});`,
    ),
    // It reads the screen: the scan passes and every value lights up.
    `tl.fromTo(${s('.lk-scan')},{y:0,opacity:1},{y:560,duration:1.4,ease:'none',immediateRender:false},${t(read - 0.3)});`,
    `tl.to(${s('.lk-scan')},{opacity:0,duration:0.2},${t(read + 1.1)});`,
    `tl.to(${s('.lk-field')},{backgroundColor:'${YELLOW}',duration:0.25,stagger:0.25},${t(read - 0.1)});`,
    // And sends it: each value flies from its field to the cloud.
    `tl.fromTo(${s('.lk-path')},{strokeDashoffset:1.1},{strokeDashoffset:0,duration:0.5,ease:'power2.inOut'},${t(send - 0.5)});`,
    ...GUEST.flatMap((_, i) => {
      const [fx, fy] = FIELD_TEXT(i);
      const [rx, ry] = ROW_TEXT(i);
      const go = send + i * 0.28;
      return [
        `tl.fromTo(${s(`.lk-r${i} .lk-rv`)},{x:${fx - rx},y:${fy - ry},scale:0.75,opacity:0,backgroundColor:'${YELLOW}'},{x:0,y:0,scale:1,opacity:1,backgroundColor:'rgba(255,214,102,0)',duration:0.8,ease:'power3.inOut',immediateRender:true},${t(go)});`,
        `tl.fromTo(${s(`.lk-r${i} .lk-rbg, .lk-r${i} small`)},{opacity:0},{opacity:1,duration:0.3},${t(go + 0.55)});`,
      ];
    }),
  ];
  return { html, js };
}

// With House Rules, the same check-in: House Rules sits on the phone between the screen and the agent. One value at
// a time goes through its gate: the value comes in on top, its tag shows below, then the tag goes on to the cloud
// and the real value drops into the vault. The model answers with a tag, House Rules checks the kind of field, and
// the real values are typed into the form.
function ourWay(beat, at) {
  const chips = GUEST.map(([, v], i) => {
    const [x, y] = FIELD_TEXT(i);
    return `<span class="ow-chip ow-c${i}" style="left:${x}px;top:${y}px">${v}</span><span class="ow-back ow-b${i}" style="left:${x}px;top:${y}px">${v}</span>`;
  }).join('');
  const html = `<div class="sc-lk sc-ow">
${ZONE}
${checkinPhone()}
${AGENT}
${layerBox(`${GATE}
  <div class="ow-check"><p>${tag('DETAIL', 1)} → “Surname”</p><p class="ow-ok">${CHECK} a name into a name field</p></div>
  ${vaultBox(GUEST.map(([, v, n]) => ['DETAIL', n, v]))}`)}
${checkinCloud(false, 'Values as tags', `<p class="ow-reply">type ${tag('DETAIL', 1)} into “Surname”</p>`)}
<svg class="lk-flow" viewBox="0 0 1920 1080" aria-hidden="true"><path class="ow-path" pathLength="1" d="M1126 779 C1060 779 1066 445 1001 445"/></svg>
${chips}
</div>`;
  const s = scoped(beat);
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  const c = (k) => cue(beat, CUES.ourWay[k]);
  const out = c('tags');
  const back = c('back');
  const STEP = 1.0;
  const last = out + (GUEST.length - 1) * STEP;
  const ok = Math.max(back + 1.4, c('check'));
  const typeAt = Math.min(ok + 0.6, beat.seconds - 2.1);
  const [gx, gy] = GATE_IN;
  const [ox, oy] = GATE_OUT;
  const js = [
    `tl.fromTo(${s('.lk-phone, .lk-cloud')},{opacity:0},{opacity:1,duration:0.4},${t(0)});`,
    `tl.fromTo(${s('.ow-zone')},{opacity:0},{opacity:1,duration:0.6,ease:'power2.inOut'},${t(0.2)});`,
    `tl.fromTo(${s('.ow-layer')},{opacity:0,y:-40,filter:'blur(8px)'},{opacity:1,y:0,filter:'blur(0px)',duration:0.9,ease:'expo.out'},${t(0.3)});`,
    `tl.fromTo(${s('.lk-agent')},{opacity:0,y:-10},{opacity:1,y:0,duration:0.4,ease:'power2.out'},${t(0.9)});`,
    `tl.fromTo(${s('.lk-scan')},{y:0,opacity:1},{y:560,duration:1.0,ease:'none',immediateRender:false},${t(out - 1.1)});`,
    `tl.to(${s('.lk-scan')},{opacity:0,duration:0.2},${t(out - 0.1)});`,
    `tl.to(${s('.lk-field')},{backgroundColor:'${YELLOW}',duration:0.2,stagger:0.18},${t(out - 1.0)});`,
    // Out, one value at a time: field -> gate (value on top), its tag shows below, the tag goes to the cloud and
    // the value drops into the vault before the next value comes in.
    ...GUEST.flatMap((_, i) => {
      const [fx, fy] = FIELD_TEXT(i);
      const [rx, ry] = ROW_TEXT(i);
      const [vx, vy] = VAULT_MID(i);
      const go = out + i * STEP;
      return [
        `tl.set(${s(`.ow-c${i}`)},{opacity:1},${t(go)});`,
        `tl.set(${s(`.lk-v${i}`)},{opacity:0},${t(go)});`,
        `tl.to(${s(`.lk-f${i}`)},{backgroundColor:'#ffffff',duration:0.3},${t(go)});`,
        `tl.fromTo(${s(`.ow-c${i}`)},{x:0,y:0,xPercent:0,yPercent:0,scale:1},{x:${gx - fx},y:${gy - fy},xPercent:-50,yPercent:-50,scale:0.86,duration:0.45,ease:'power2.inOut'},${t(go)});`,
        `tl.set(${s('.ow-gate')},{backgroundColor:'#cfe8de'},${t(go + 0.45)});`,
        `tl.to(${s('.ow-gate')},{backgroundColor:'#e2f1eb',duration:0.35},${t(go + 0.45)});`,
        `tl.fromTo(${s(`.lk-r${i} .lk-rv`)},{opacity:0,x:${ox - rx},y:${oy - ry},xPercent:-50,yPercent:-50,filter:'blur(6px)'},{opacity:1,filter:'blur(0px)',duration:0.25,ease:'power2.out'},${t(go + 0.45)});`,
        `tl.fromTo(${s(`.lk-r${i} .lk-rv`)},{x:${ox - rx},y:${oy - ry},xPercent:-50,yPercent:-50},{x:0,y:0,xPercent:0,yPercent:0,duration:0.6,ease:'power3.inOut',immediateRender:false},${t(go + 0.7)});`,
        `tl.fromTo(${s(`.lk-r${i} .lk-rbg, .lk-r${i} small`)},{opacity:0},{opacity:1,duration:0.3},${t(go + 1.3)});`,
        `tl.to(${s(`.ow-c${i}`)},{x:${vx - fx},y:${vy - fy},scale:0.6,duration:0.4,ease:'power2.in'},${t(go + 0.8)});`,
        `tl.to(${s(`.ow-c${i}`)},{opacity:0,duration:0.15},${t(go + 1.05)});`,
        `tl.fromTo(${s(`.ow-vr${i}`)},{opacity:0,y:-10},{opacity:1,y:0,duration:0.3,ease:'power2.out'},${t(go + 1.05)});`,
      ];
    }),
    `tl.to(${s('.lk-cloud')},{borderColor:'#0b6b57',backgroundColor:'#eef6f2',duration:0.5,ease:'power2.inOut'},${t(last + 1.2)});`,
    `tl.fromTo(${s('.lk-stamp')},{opacity:0,scale:2.2,rotation:-14},{opacity:1,scale:1,rotation:-6,duration:0.45,ease:'back.out(1.8)'},${t(last + 1.4)});`,
    `tl.fromTo(${s('.ow-shackle')},{y:-5},{y:0,duration:0.25,ease:'power3.in'},${t(Math.max(c('vault'), last + 1.3))});`,
    // Back: the model answers with a tag; House Rules checks that a name goes into a name field and types the real
    // values into the form, the surname first.
    `tl.fromTo(${s('.ow-reply')},{opacity:0,y:20},{opacity:1,y:0,duration:0.6,ease:'expo.out'},${t(back)});`,
    `tl.fromTo(${s('.ow-path')},{strokeDashoffset:1.1},{strokeDashoffset:0,duration:0.5,ease:'power2.inOut'},${t(back + 0.5)});`,
    `tl.fromTo(${s('.ow-check')},{opacity:0,y:12},{opacity:1,y:0,duration:0.5,ease:'expo.out'},${t(back + 0.9)});`,
    `tl.fromTo(${s('.ow-ok')},{opacity:0},{opacity:1,duration:0.3},${t(ok)});`,
    `tl.fromTo(${s('.ow-ok .ck')},{scale:0.4},{scale:1,duration:0.4,ease:'back.out(1.6)'},${t(ok)});`,
    ...[1, 0, 2, 3, 4].flatMap((i, k) => {
      const [fx, fy] = FIELD_TEXT(i);
      const [vx, vy] = VAULT_TEXT(i);
      const go = typeAt + k * 0.25;
      return [
        `tl.fromTo(${s(`.ow-vr${i}`)},{backgroundColor:'rgba(255,255,255,0.22)'},{backgroundColor:'rgba(255,255,255,0)',duration:0.6,immediateRender:false},${t(go)});`,
        // The value lifts out of its vault slot (so it never shows twice there) and the slot refills once it lands.
        `tl.set(${s(`.ow-b${i}`)},{opacity:1},${t(go)});`,
        `tl.set(${s(`.ow-vr${i} .ow-vv`)},{opacity:0},${t(go)});`,
        `tl.fromTo(${s(`.ow-b${i}`)},{x:${vx - fx},y:${vy - fy}},{x:0,y:0,duration:0.45,ease:'power2.inOut',immediateRender:false},${t(go)});`,
        `tl.set(${s(`.ow-b${i}`)},{opacity:0},${t(go + 0.45)});`,
        `tl.to(${s(`.ow-vr${i} .ow-vv`)},{opacity:1,duration:0.25,ease:'power2.out'},${t(go + 0.45)});`,
        `tl.set(${s(`.lk-v${i}`)},{opacity:1},${t(go + 0.45)});`,
        `tl.to(${s(`.lk-f${i}`)},{borderColor:'#0b6b57',duration:0.3},${t(go + 0.45)});`,
      ];
    }),
  ];
  return { html, js };
}

// How it hides, then a glance at the formula from the paper. Part one is the masker on the check-in form
// (core/src/masker.ts:1-4): every word starts hidden and common words come back (none of the guest's values is on
// core/src/data's lists), then the context rule: a value in a name or address field is one value of that kind,
// whatever its words are (masker.ts typedFieldType), so those fields' word bars merge into one. Part two shows the
// paper's Equation 18 once, as the paper prints it (assets/paper-crops.sh).
const HOW_FORM = [
  ['Given names', 'OTTILIE MAREN'],
  ['Surname', 'BRENNECKE'],
  ['Date of birth', '07.11.1988'],
  ['Nationality', 'UTOPIAN'],
  ['Document number', 'CF91WRTKW'],
  ['Home address', 'Lindenhof 12a, 80331 Musterstadt'],
];
// The form's name and address fields (Given names, Home address): "Surname" starts no word with "name", so
// fieldkind.ts does not call it a name field, and it keeps its word bars.
const WHOLE = [0, 5];

function how(beat, at) {
  const words = (text, cls) => text.split(' ').map((w) => `<span class="hw-w ${cls}">${w}</span>`).join(' ');
  const fields = HOW_FORM.map(
    ([k, v], i) =>
      `<p class="hw-l" style="top:${142 + 86 * i}px">${words(k, 'hw-c')}</p><div class="hw-field hw-f${i}" style="top:${170 + 86 * i}px">${words(v, 'hw-p')}${WHOLE.includes(i) ? '<i class="hw-whole"></i>' : ''}</div>`,
  ).join('');
  const png = (name) => `data:image/png;base64,${readFileSync(new URL(`../assets/${name}`, import.meta.url)).toString('base64')}`;
  const title = 'We also found a formula for it'.split(' ').map((w) => `<span>${w}</span>`).join(' ');
  const html = `<div class="sc-hw">
<div class="hw-part1">
  <div class="lk-phone" data-layout-ignore><div class="lk-screen">
    <p class="lk-status">09:41</p>
    <p class="lk-app">${words('Demo Check-in', 'hw-c')}</p><p class="lk-sub">${words('Guest details', 'hw-c')}</p>
    <p class="hw-hint">${words('As printed on your ID card or passport.', 'hw-c')}</p>${fields}
    <p class="lk-btn"><span class="hw-w hw-btn">Continue</span></p>
  </div></div>
  <svg class="hw-ring" viewBox="0 0 1920 1080" aria-hidden="true"><rect pathLength="1" x="163" y="263" width="374" height="56" rx="13"/><rect pathLength="1" x="163" y="691" width="374" height="56" rx="13"/><path pathLength="1" d="M541 291 C620 291 610 590 668 590"/><path pathLength="1" d="M541 719 C610 719 610 610 668 610"/></svg>
  <div class="hw-side">
    <p class="hw-over">How House Rules hides, on the phone</p>
    <p class="hw-dots"><i></i><i></i><i></i></p>
    <p class="hw-step hw-s1">Every word starts hidden</p>
    <p class="hw-step hw-s2">Common words come back</p>
    <p class="hw-step hw-s3">Rules and a small model on the phone hide again what looks private in context</p>
  </div>
  <p class="hw-note">In a name or address field, the whole value is hidden as one, whatever its words are</p>
</div>
<div class="hw-part2">
  <p class="hw-title">${title}</p>
  <div class="hw-card"><img class="hw-eq" src="${png('paper-rule-equation.png')}" alt=""></div>
  <p class="hw-src">Appendix B of our paper</p>
</div>
</div>`;
  const s = scoped(beat);
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  const c = (k) => cue(beat, CUES.how[k]);
  const step = (n, when) => [
    `tl.fromTo(${s(`.hw-s${n}`)},{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.35,ease:'power2.out'},${t(when)});`,
    `tl.to(${s(`.hw-dots i:nth-child(${n})`)},{backgroundColor:'#0b6b57',duration:0.3},${t(when)});`,
    ...(n < 3 ? [`tl.to(${s(`.hw-s${n}`)},{opacity:0,filter:'blur(8px)',duration:0.2,ease:'power2.in'},${t((n === 1 ? c('common') : c('rules')) - 0.2)});`] : []),
  ];
  const paper = c('paper');
  const js = [
    `tl.fromTo(${s('.hw-part1 .lk-phone')},{opacity:0,y:30},{opacity:1,y:0,duration:0.7,ease:'expo.out'},${t(0)});`,
    `tl.fromTo(${s('.hw-over, .hw-dots')},{opacity:0},{opacity:1,duration:0.4},${t(0.2)});`,
    // Every word starts hidden, then the common ones come back; the values stay hidden.
    ...step(1, c('hidden')),
    `tl.to(${s('.hw-w')},{backgroundColor:'#55605a',color:'rgba(0,0,0,0)',duration:0.18,stagger:0.012},${t(c('hidden') + 0.1)});`,
    ...step(2, c('common')),
    `tl.to(${s('.hw-c')},{backgroundColor:'rgba(0,0,0,0)',color:'#17201c',duration:0.18,stagger:0.02},${t(c('common') + 0.1)});`,
    `tl.to(${s('.hw-btn')},{backgroundColor:'rgba(0,0,0,0)',color:'#ffffff',duration:0.18},${t(c('common') + 0.6)});`,
    // Rules and the small model hide again what is private in context.
    ...step(3, c('rules')),
    `tl.fromTo(${s('.hw-ring rect, .hw-ring path')},{strokeDashoffset:1.1},{strokeDashoffset:0,duration:0.6,stagger:0.15,ease:'power2.inOut'},${t(c('rules') + 0.8)});`,
    `tl.fromTo(${s('.hw-whole')},{opacity:0},{opacity:1,duration:0.3,ease:'power2.inOut'},${t(c('rules') + 1.2)});`,
    `tl.to(${s(WHOLE.map((i) => `.hw-f${i} .hw-p`).join(', '))},{backgroundColor:'rgba(0,0,0,0)',duration:0.3},${t(c('rules') + 1.2)});`,
    `tl.fromTo(${s('.hw-note')},{opacity:0,x:20},{opacity:1,x:0,duration:0.5,ease:'expo.out'},${t(c('rules') + 1.2)});`,
    // The formula from the paper, once, as printed there.
    `tl.to(${s('.hw-part1')},{opacity:0,filter:'blur(8px)',duration:0.25,ease:'power2.in'},${t(paper - 0.25)});`,
    `tl.fromTo(${s('.hw-title span')},{opacity:0,filter:'blur(6px)'},{opacity:1,filter:'blur(0px)',duration:0.15,stagger:0.07},${t(paper)});`,
    `tl.fromTo(${s('.hw-card')},{opacity:0,y:40,filter:'blur(10px)'},{opacity:1,y:0,filter:'blur(0px)',duration:0.8,ease:'expo.out'},${t(paper + 0.15)});`,
    `tl.fromTo(${s('.hw-eq')},{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:0.9,ease:'power2.inOut'},${t(paper + 0.45)});`,
    `tl.fromTo(${s('.hw-src')},{opacity:0},{opacity:1,duration:0.4},${t(paper + 1.2)});`,
  ];
  return { html, js };
}

// Which of n dots stand for the k hidden words: scattered by a fixed hash, so the picture is the same in every build
// and shows no stripes or blocks that the data does not have.
export function hiddenDots(n, k) {
  const hash = (i) => {
    let x = Math.imul(i + 1, 0x9e3779b1) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
    return (x ^ (x >>> 13)) >>> 0;
  };
  return Array.from({ length: n }, (_, i) => i)
    .sort((a, b) => hash(a) - hash(b))
    .slice(0, k);
}

// Results as things you can count: one pill per live run, one dot per harmless word of the frozen test set.
// beat.results holds the numbers; beat.source names where they come from. The second block comes in with its
// sentence (with at least 5 s left, so its note can be read) as the harmless words, all readable; then the share
// House Rules hid anyway counts in as a percentage and those dots turn dark, when the voice says how many (or right
// after the dots, if the line says it another way).
function results(beat, at) {
  const r = beat.results;
  for (const k of ['runs', 'runsWhat', 'runsNote', 'harmless', 'hidden', 'pct', 'hiddenWhat', 'hiddenNote']) {
    if (r?.[k] === undefined) throw new Error(`storyboard: ${beat.id}.results needs ${k}`);
  }
  const pct = Number.parseFloat(r.pct);
  if (!Number.isFinite(pct)) throw new Error(`storyboard: ${beat.id}.results.pct is not a number: ${r.pct}`);
  const pills = Array.from({ length: r.runs }, (_, i) => `<span class="rs-pill rs-p${i}"></span>`).join('');
  const hid = new Set(hiddenDots(r.harmless, r.hidden));
  const dots = Array.from({ length: r.harmless }, (_, i) => `<span class="rs-dot${hid.has(i) ? ' rs-hid' : ''}"></span>`).join('');
  const html = `<div class="sc-rs">
<p class="rs-title">Results</p>
<div class="rs-block rs-a">
  <p class="rs-big"><b class="rs-n0">0</b> private values</p>
  <p class="rs-what">${r.runsWhat}</p>
  <div class="rs-pills">${pills}</div>
  <p class="rs-note">${r.runsNote}</p>
</div>
<div class="rs-block rs-b">
  <p class="rs-big"><b><span class="rs-n1">0</span>%</b></p>
  <p class="rs-what">${r.hidden} of ${r.harmless} ${r.hiddenWhat}</p>
  <div class="rs-dots">${dots}</div>
  <p class="rs-key"><i></i>readable for the agent<i class="rs-key-hid"></i>hidden</p>
  <p class="rs-note">${r.hiddenNote}</p>
</div>
<p class="rs-source">${beat.source}</p>
</div>`;
  const s = scoped(beat);
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  const second = Math.min(sentenceTimes(beat)[1]?.at ?? 3.4, beat.seconds - 5) - 0.2;
  const count = Math.max(second + 1.6, cue(beat, [`${r.hidden} of ${r.harmless}`, 0]) - 0.2);
  const js = [
    `tl.fromTo(${s('.rs-title')},{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.4,ease:'power2.out'},${t(0.1)});`,
    `tl.fromTo(${s('.rs-a')},{opacity:0,y:30},{opacity:1,y:0,duration:0.7,ease:'expo.out'},${t(0.3)});`,
    `tl.fromTo(${s('.rs-pill')},{opacity:0,scale:0.6,backgroundColor:'#d5dad6'},{opacity:1,scale:1,backgroundColor:'#0b6b57',duration:0.35,stagger:0.1,ease:'expo.out'},${t(0.8)});`,
    `tl.fromTo(${s('.rs-source')},{opacity:0},{opacity:1,duration:0.4},${t(1.0)});`,
    `tl.fromTo(${s('.rs-b')},{opacity:0,y:30},{opacity:1,y:0,duration:0.7,ease:'expo.out'},${t(second)});`,
    `tl.fromTo(${s('.rs-dot')},{opacity:0,scale:0.4},{opacity:1,scale:1,duration:0.25,stagger:{amount:0.9},ease:'power2.out'},${t(second + 0.4)});`,
    `tl.fromTo(${s('.rs-b .rs-big, .rs-b .rs-what')},{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.4,ease:'power2.out'},${t(count)});`,
    `tl.fromTo(${s('.rs-n1')},{innerText:0},{innerText:${pct},duration:0.9,snap:{innerText:1},ease:'power1.out'},${t(count)});`,
    `tl.fromTo(${s('.rs-hid')},{backgroundColor:'#a8d5c4'},{backgroundColor:'#55605a',duration:0.3,stagger:{amount:0.6},ease:'power2.out'},${t(count + 0.1)});`,
    `tl.fromTo(${s('.rs-key')},{opacity:0},{opacity:1,duration:0.4},${t(count + 0.5)});`,
  ];
  return { html, js };
}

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
  ourWay: { tags: ['The cloud gets tags', 0.16], vault: ["the phone's vault", 0.45], back: ['go back only', 0.58], ask: ['it asks you once', 0.72] },
  how: {
    hidden: ['every word starts hidden', 0.02],
    common: ['Common words come back', 0.11],
    rules: ['Then the phone hides', 0.2],
    paper: ['Our paper derives', 0.56],
    word: ['the word, weighted', 0.71],
    context: ['plus context', 0.86],
    threshold: ['against a threshold', 0.91],
  },
};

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

function title(beat, at) {
  const html = `<div class="sc-title">
<div class="sc-title-icon">${ICON}</div>
<p class="sc-title-name">House Rules</p>
<p class="sc-title-q">${beat.caption}</p>
</div>`;
  const t = (s) => at + s;
  const js = [
    `tl.fromTo('#${beat.id}-scene .sc-title-icon',{scale:0.6,opacity:0},{scale:1,opacity:1,duration:0.6,ease:'back.out(1.6)'},${t(0.1)});`,
    `tl.fromTo('#${beat.id}-scene .lid',{strokeDasharray:'1 1.2',strokeDashoffset:1.1},{strokeDashoffset:0,duration:0.6,ease:'power2.inOut'},${t(0.4)});`,
    `tl.fromTo('#${beat.id}-scene .lash',{opacity:0,y:-20},{opacity:1,y:0,duration:0.3,stagger:0.08},${t(0.9)});`,
    `tl.fromTo('#${beat.id}-scene .sc-title-name',{opacity:0,y:20},{opacity:1,y:0,duration:0.5,ease:'power2.out'},${t(0.8)});`,
    `tl.fromTo('#${beat.id}-scene .sc-title-q',{opacity:0,y:20},{opacity:1,y:0,duration:0.6,ease:'power2.out'},${t(1.6)});`,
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
  const s = (sel) => `'#${beat.id}-scene ${sel}'`;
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
  const s = (sel) => `'#${beat.id}-scene ${sel}'`;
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
// Frame pixels of what moves between the boxes; scenes.css places the boxes to match.
const FIELD_TEXT = (i) => [184, 260 + 104 * i];
const ROW_TEXT = (i) => [1148, 236 + 104 * i];
const GATE = [830, 293];
const VAULT_ROW = (i) => [675, 583 + 48 * i];
const YELLOW = 'rgba(255,214,102,0.9)';

function checkinPhone(extra = '') {
  const fields = GUEST.map(
    ([k, v], i) =>
      `<label style="top:${128 + 104 * i}px">${k}</label><div class="lk-field lk-f${i}" style="top:${152 + 104 * i}px"><span class="lk-v lk-v${i}">${v}</span></div>`,
  ).join('');
  return `<div class="lk-phone"><div class="lk-screen">
  <p class="lk-status">09:41</p>
  <p class="lk-app">Demo Check-in</p><p class="lk-sub">Guest details</p>${fields}
  <p class="lk-btn">Continue</p>
  <div class="lk-scan"></div>${extra}
</div></div>`;
}

function checkinCloud(values, stamp, extra = '') {
  const rows = GUEST.map(
    ([k, v, n], i) =>
      `<div class="lk-row lk-r${i}" style="top:${110 + 104 * i}px"><i class="lk-rbg"></i><small>${k}</small><span class="lk-rv">${values ? v : tag('DETAIL', n)}</span></div>`,
  ).join('');
  return `<div class="lk-cloud">
  <p class="lk-cloud-head"><span class="lk-c1">Cloud model</span><span class="lk-c2">Someone else's server</span></p>
  ${rows}
  <p class="lk-stamp">${stamp}</p>${extra}
</div>`;
}

const AGENT = '<div class="lk-agent"><span class="lk-dot"></span>AI agent reading the screen</div>';

// Without protection: the agent fills the form, reads the screen and sends it to the cloud as it is, values and all.
// With sent, the cloud starts full and is named for what it is while the voice lists what it holds.
function leak(beat, at, sent = false) {
  const html = `<div class="sc-lk${sent ? ' lk-sent' : ''}">
${checkinPhone()}
${AGENT}
<svg class="lk-flow" viewBox="0 0 1920 1080" aria-hidden="true"><path class="lk-path" pathLength="1" d="M570 470 C760 470 900 430 1090 430"/></svg>
${checkinCloud(true, 'Sent as it is')}
</div>`;
  const s = (sel) => `'#${beat.id}-scene ${sel}'`;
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

// With House Rules, the same check-in: House Rules sits on the phone between the screen and the agent. Each value
// becomes a tag on its way out; the real value drops into the vault and the cloud gets the tag. The model answers
// with a tag, House Rules checks the kind of field, the phone asks once before saved details first go into the app,
// and the real values are typed into the form. The question comes up right after the check (or when the voice
// says it, if sooner) so it can be read before Allow once.
function ourWay(beat, at) {
  const lock = '<svg class="ow-lock" viewBox="0 0 24 24"><path class="ow-shackle" d="M8 11V8a4 4 0 0 1 8 0v3"/><rect x="5" y="11" width="14" height="10" rx="2"/></svg>';
  const vault = GUEST.map(([, v, n], i) => `<p class="ow-vrow ow-vr${i}">${tag('DETAIL', n)}<span>${v}</span></p>`).join('');
  const chips = GUEST.map(([, v], i) => {
    const [x, y] = FIELD_TEXT(i);
    return `<span class="ow-chip ow-c${i}" style="left:${x}px;top:${y}px">${v}</span><span class="ow-back ow-b${i}" style="left:${x}px;top:${y}px">${v}</span>`;
  }).join('');
  // The question is a sheet over the form, so it covers the form's lower labels on purpose.
  const sheet = `<div class="ow-sheet" data-layout-allow-overlap><p class="ow-sheet-head">${ICON}<span>House Rules</span></p>
<p class="ow-sheet-q">Type your saved details into Demo Check-in?</p>
<p class="ow-sheet-btns"><span>Block</span><span class="ow-allow">Allow once</span></p></div>`;
  const html = `<div class="sc-lk sc-ow">
<div class="ow-zone"><span>On your phone</span></div>
${checkinPhone(sheet)}
${AGENT}
<div class="ow-layer">
  <p class="ow-head">${ICON}<span>House Rules</span></p>
  <div class="ow-gate"><span>Private values become tags</span></div>
  <div class="ow-check"><p>${tag('DETAIL', 1)} → “Surname”</p><p class="ow-ok">${CHECK} a name into a name field</p></div>
  <div class="ow-vault"><p class="ow-vault-head">${lock}Vault · stays on the phone</p>${vault}</div>
</div>
${checkinCloud(false, 'Tags only', `<p class="ow-reply">type ${tag('DETAIL', 1)} into “Surname”</p>`)}
<svg class="lk-flow" viewBox="0 0 1920 1080" aria-hidden="true"><path class="ow-path" pathLength="1" d="M1126 779 C1060 779 1066 445 1001 445"/></svg>
${chips}
</div>`;
  const s = (sel) => `'#${beat.id}-scene ${sel}'`;
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  const c = (k) => cue(beat, CUES.ourWay[k]);
  const out = c('tags');
  const back = c('back');
  const ask = Math.min(c('ask'), back + 1.6);
  const [gx, gy] = GATE;
  const js = [
    `tl.fromTo(${s('.lk-phone, .lk-cloud')},{opacity:0},{opacity:1,duration:0.4},${t(0)});`,
    `tl.fromTo(${s('.ow-zone')},{opacity:0},{opacity:1,duration:0.6,ease:'power2.inOut'},${t(0.2)});`,
    `tl.fromTo(${s('.ow-layer')},{opacity:0,y:-40,filter:'blur(8px)'},{opacity:1,y:0,filter:'blur(0px)',duration:0.9,ease:'expo.out'},${t(0.3)});`,
    `tl.fromTo(${s('.lk-agent')},{opacity:0,y:-10},{opacity:1,y:0,duration:0.4,ease:'power2.out'},${t(0.9)});`,
    `tl.fromTo(${s('.lk-scan')},{y:0,opacity:1},{y:560,duration:1.0,ease:'none',immediateRender:false},${t(out - 1.1)});`,
    `tl.to(${s('.lk-scan')},{opacity:0,duration:0.2},${t(out - 0.1)});`,
    `tl.to(${s('.lk-field')},{backgroundColor:'${YELLOW}',duration:0.2,stagger:0.18},${t(out - 1.0)});`,
    // Out: each value leaves its field for House Rules' gate, its real value drops into the vault, its tag goes on.
    ...GUEST.flatMap((_, i) => {
      const [fx, fy] = FIELD_TEXT(i);
      const [rx, ry] = ROW_TEXT(i);
      const [vx, vy] = VAULT_ROW(i);
      const go = out + i * 0.5;
      return [
        `tl.set(${s(`.ow-c${i}`)},{opacity:1},${t(go)});`,
        `tl.to(${s(`.lk-v${i}`)},{opacity:0,duration:0.15},${t(go)});`,
        `tl.to(${s(`.lk-f${i}`)},{backgroundColor:'#ffffff',duration:0.3},${t(go)});`,
        `tl.fromTo(${s(`.ow-c${i}`)},{x:0,y:0,xPercent:0,yPercent:0},{x:${gx - fx},y:${gy - fy},xPercent:-50,yPercent:-50,duration:0.55,ease:'power2.inOut'},${t(go)});`,
        `tl.to(${s(`.ow-c${i}`)},{scale:0.5,opacity:0,duration:0.2,ease:'power3.in'},${t(go + 0.55)});`,
        `tl.set(${s('.ow-gate')},{backgroundColor:'#cfe8de'},${t(go + 0.55)});`,
        `tl.to(${s('.ow-gate')},{backgroundColor:'#e2f1eb',duration:0.35},${t(go + 0.55)});`,
        `tl.fromTo(${s(`.ow-vr${i}`)},{opacity:0,x:${gx - vx - 80},y:${gy - vy}},{opacity:1,x:0,y:0,duration:0.6,ease:'power3.out'},${t(go + 0.6)});`,
        `tl.fromTo(${s(`.lk-r${i} .lk-rv`)},{opacity:0,x:${gx - rx},y:${gy - ry},scale:0.8},{opacity:1,x:0,y:0,scale:1,duration:0.7,ease:'expo.out'},${t(go + 0.62)});`,
        `tl.fromTo(${s(`.lk-r${i} .lk-rbg, .lk-r${i} small`)},{opacity:0},{opacity:1,duration:0.3},${t(go + 0.9)});`,
      ];
    }),
    `tl.to(${s('.lk-cloud')},{borderColor:'#0b6b57',backgroundColor:'#eef6f2',duration:0.5,ease:'power2.inOut'},${t(out + 2.6)});`,
    `tl.fromTo(${s('.lk-stamp')},{opacity:0,scale:2.2,rotation:-14},{opacity:1,scale:1,rotation:-6,duration:0.45,ease:'back.out(1.8)'},${t(out + 3.2)});`,
    `tl.fromTo(${s('.ow-shackle')},{y:-5},{y:0,duration:0.25,ease:'power3.in'},${t(c('vault') + 0.3)});`,
    // Back: the model answers with a tag; House Rules checks that a name goes into a name field.
    `tl.fromTo(${s('.ow-reply')},{opacity:0,y:20},{opacity:1,y:0,duration:0.6,ease:'expo.out'},${t(back)});`,
    `tl.fromTo(${s('.ow-path')},{strokeDashoffset:1.1},{strokeDashoffset:0,duration:0.5,ease:'power2.inOut'},${t(back + 0.5)});`,
    `tl.fromTo(${s('.ow-check')},{opacity:0,y:12},{opacity:1,y:0,duration:0.5,ease:'expo.out'},${t(back + 0.9)});`,
    `tl.fromTo(${s('.ow-ok')},{opacity:0},{opacity:1,duration:0.3},${t(back + 1.4)});`,
    `tl.fromTo(${s('.ow-ok .ck')},{scale:0.4},{scale:1,duration:0.4,ease:'back.out(1.6)'},${t(back + 1.4)});`,
    // The phone asks once, then the real values go into the form, the surname first.
    `tl.fromTo(${s('.ow-sheet')},{yPercent:110,opacity:0},{yPercent:0,opacity:1,duration:0.6,ease:'expo.out'},${t(ask)});`,
    `tl.to(${s('.ow-allow')},{scale:0.94,backgroundColor:'#08503f',duration:0.12,ease:'power2.in'},${t(ask + 1.9)});`,
    `tl.to(${s('.ow-allow')},{scale:1,duration:0.2,ease:'power2.out'},${t(ask + 2.02)});`,
    `tl.to(${s('.ow-sheet')},{yPercent:110,opacity:0,duration:0.35,ease:'power3.in'},${t(ask + 2.2)});`,
    ...[1, 0, 2, 3, 4].flatMap((i, k) => {
      const [fx, fy] = FIELD_TEXT(i);
      const [vx, vy] = VAULT_ROW(i);
      const go = ask + 2.4 + k * 0.18;
      return [
        `tl.fromTo(${s(`.ow-vr${i}`)},{backgroundColor:'rgba(255,255,255,0.22)'},{backgroundColor:'rgba(255,255,255,0)',duration:0.6,immediateRender:false},${t(go)});`,
        `tl.set(${s(`.ow-b${i}`)},{opacity:1},${t(go)});`,
        `tl.fromTo(${s(`.ow-b${i}`)},{x:${vx + 96 - fx},y:${vy - fy}},{x:0,y:0,duration:0.45,ease:'power2.inOut',immediateRender:false},${t(go)});`,
        `tl.set(${s(`.ow-b${i}`)},{opacity:0},${t(go + 0.45)});`,
        `tl.set(${s(`.lk-v${i}`)},{opacity:1},${t(go + 0.45)});`,
        `tl.to(${s(`.lk-f${i}`)},{borderColor:'#0b6b57',duration:0.3},${t(go + 0.45)});`,
      ];
    }),
  ];
  return { html, js };
}

// How it hides, then the rule from the paper. Part one is the masker on the check-in form (core/src/masker.ts:1-4):
// every word starts hidden and common words come back (none of the guest's values is on core/src/data's lists), then
// the context rule: a value in a name or address field is one value of that kind, whatever its words are
// (masker.ts typedFieldType), so those fields' word bars merge into one. Part two is the paper's Equation 18 as the
// paper prints it (assets/paper-crops.sh), with the three terms the voice names marked in turn.
const HOW_FORM = [
  ['Given names', 'OTTILIE MAREN'],
  ['Surname', 'BRENNECKE'],
  ['Date of birth', '07.11.1988'],
  ['Nationality', 'UTOPIAN'],
  ['Document number', 'CF91WRTKW'],
  ['Home address', 'Lindenhof 12a, 80331 Musterstadt'],
];
// Columns of the terms in assets/paper-rule-equation.png (3240 px wide), measured on the crop.
const EQ_WIDTH = 3240;
// The form's name and address fields (Given names, Home address): "Surname" starts no word with "name", so
// fieldkind.ts does not call it a name field, and it keeps its word bars.
const WHOLE = [0, 5];
const TERMS = { word: [518, 985], context: [1104, 1351], dropped: [1530, 2511], threshold: [2608, 3206] };

function how(beat, at) {
  const words = (text, cls) => text.split(' ').map((w) => `<span class="hw-w ${cls}">${w}</span>`).join(' ');
  const fields = HOW_FORM.map(
    ([k, v], i) =>
      `<p class="hw-l" style="top:${142 + 86 * i}px">${words(k, 'hw-c')}</p><div class="hw-field hw-f${i}" style="top:${170 + 86 * i}px">${words(v, 'hw-p')}${WHOLE.includes(i) ? '<i class="hw-whole"></i>' : ''}</div>`,
  ).join('');
  const png = (name) => `data:image/png;base64,${readFileSync(new URL(`../assets/${name}`, import.meta.url)).toString('base64')}`;
  const pct = ([a, b]) => `left:${((a / EQ_WIDTH) * 100).toFixed(2)}%;width:${(((b - a) / EQ_WIDTH) * 100).toFixed(2)}%`;
  const at1380 = (x) => Math.round(60 + (1380 * x) / EQ_WIDTH);
  const mark = (k) => `<i class="hw-mark hw-m-${k}" style="${pct(TERMS[k])}"><svg viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M3 24 C22 20.5 47 25.5 68 22.5 C79 21 90 23 97 21.5"/></svg></i>`;
  const label = (k, top, text) => `<p class="hw-lab hw-lab-${k}" style="left:${at1380(TERMS[k][0])}px;top:${top}px;--tick:${top - 346}px">${text}</p>`;
  const title = 'From our paper: the House Rules rule'.split(' ').map((w) => `<span>${w}</span>`).join(' ');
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
  <div class="hw-card">
    <img class="hw-claim" src="${png('paper-rule-claim.png')}" alt="">
    <div class="hw-eq"><img src="${png('paper-rule-equation.png')}" alt="">${mark('word')}${mark('context')}${mark('threshold')}<i class="hw-dim" style="${pct(TERMS.dropped)}"></i></div>
    ${label('context', 372, 'plus context')}
    <p class="hw-lab hw-lab-dropped" style="left:${at1380(TERMS.dropped[0]) + 30}px;top:372px;--tick:0px">The other two corrections added nothing on our data and are dropped</p>
    ${label('threshold', 372, 'against a threshold')}
    ${label('word', 446, 'the word, weighted by where it sits<small>input field, prose, row or label</small>')}
    <p class="hw-result">Frozen test set, same over-masking: <b>8 of 160</b> private values got through with this rule, 9 with E6, a trained model.</p>
    <p class="hw-src">Appendix B, Equation 18 of our paper (paper/paper.pdf at 2962cd8); scores in paper/NUMBERS.md</p>
  </div>
</div>
</div>`;
  const s = (sel) => `'#${beat.id}-scene ${sel}'`;
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  const c = (k) => cue(beat, CUES.how[k]);
  const BAR = { backgroundColor: '#55605a', color: 'rgba(0,0,0,0)' };
  const bar = `{backgroundColor:'${BAR.backgroundColor}',color:'${BAR.color}'`;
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
    `tl.to(${s('.hw-w')},${bar},duration:0.18,stagger:0.012},${t(c('hidden') + 0.1)});`,
    ...step(2, c('common')),
    `tl.to(${s('.hw-c')},{backgroundColor:'rgba(0,0,0,0)',color:'#17201c',duration:0.18,stagger:0.02},${t(c('common') + 0.1)});`,
    `tl.to(${s('.hw-btn')},{backgroundColor:'rgba(0,0,0,0)',color:'#ffffff',duration:0.18},${t(c('common') + 0.6)});`,
    // Rules and the small model hide again what is private in context.
    ...step(3, c('rules')),
    `tl.fromTo(${s('.hw-ring rect, .hw-ring path')},{strokeDashoffset:1.1},{strokeDashoffset:0,duration:0.6,stagger:0.15,ease:'power2.inOut'},${t(c('rules') + 1.0)});`,
    `tl.fromTo(${s('.hw-whole')},{opacity:0},{opacity:1,duration:0.3,ease:'power2.inOut'},${t(c('rules') + 1.5)});`,
    `tl.to(${s(WHOLE.map((i) => `.hw-f${i} .hw-p`).join(', '))},{backgroundColor:'rgba(0,0,0,0)',duration:0.3},${t(c('rules') + 1.5)});`,
    `tl.fromTo(${s('.hw-note')},{opacity:0,x:20},{opacity:1,x:0,duration:0.5,ease:'expo.out'},${t(c('rules') + 1.5)});`,
    // The rule from the paper, as printed there.
    `tl.to(${s('.hw-part1')},{opacity:0,filter:'blur(8px)',duration:0.25,ease:'power2.in'},${t(paper - 0.25)});`,
    `tl.fromTo(${s('.hw-title span')},{opacity:0,filter:'blur(6px)'},{opacity:1,filter:'blur(0px)',duration:0.15,stagger:0.07},${t(paper)});`,
    `tl.fromTo(${s('.hw-card')},{opacity:0,y:40,filter:'blur(10px)'},{opacity:1,y:0,filter:'blur(0px)',duration:0.8,ease:'expo.out'},${t(paper + 0.1)});`,
    `tl.fromTo(${s('.hw-result')},{opacity:0,y:12},{opacity:1,y:0,duration:0.5,ease:'expo.out'},${t(paper + 1.4)});`,
    `tl.fromTo(${s('.hw-src')},{opacity:0},{opacity:1,duration:0.4},${t(paper + 1.6)});`,
    `tl.to(${s('.hw-claim')},{opacity:0.35,duration:0.5,ease:'power2.inOut'},${t(c('word') - 0.3)});`,
    ...['word', 'context', 'threshold'].flatMap((k) => [
      `tl.fromTo(${s(`.hw-m-${k} svg`)},{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:0.45,ease:'power2.inOut'},${t(c(k))});`,
      `tl.fromTo(${s(`.hw-lab-${k}`)},{opacity:0,y:10},{opacity:1,y:0,duration:0.4,ease:'expo.out'},${t(c(k) + 0.25)});`,
    ]),
    `tl.fromTo(${s('.hw-dim')},{opacity:0},{opacity:0.72,duration:0.4},${t(c('word') + 0.9)});`,
    `tl.fromTo(${s('.hw-lab-dropped')},{opacity:0},{opacity:1,duration:0.4},${t(c('word') + 1.1)});`,
  ];
  return { html, js };
}

// Results as things you can count: one pill per live run, one dot per test value. beat.results holds the numbers;
// beat.source names where they come from. The second block comes in once the runs are counted (by 3.4 s, so its
// note has time to be read) and the values that got through turn red when the voice says how many.
function results(beat, at) {
  const r = beat.results;
  const pills = Array.from({ length: r.runs }, (_, i) => `<span class="rs-pill rs-p${i}"></span>`).join('');
  const dots = Array.from({ length: r.total }, (_, i) => `<span class="rs-dot${i < r.leaked ? ' rs-leak' : ''}"></span>`).join('');
  const html = `<div class="sc-rs">
<p class="rs-title">Results</p>
<div class="rs-block rs-a">
  <p class="rs-big"><b class="rs-n0">0</b> private values</p>
  <p class="rs-what">${r.runsWhat}</p>
  <div class="rs-pills">${pills}</div>
  <p class="rs-note">${r.runsNote}</p>
</div>
<div class="rs-block rs-b">
  <p class="rs-big"><b class="rs-n1">0</b> of ${r.total}</p>
  <p class="rs-what">${r.leakWhat}</p>
  <div class="rs-dots">${dots}</div>
  <p class="rs-note">${r.leakNote}</p>
</div>
<p class="rs-source">${beat.source}</p>
</div>`;
  const s = (sel) => `'#${beat.id}-scene ${sel}'`;
  const t = (x) => Math.round((at + x) * 1000) / 1000;
  const second = Math.min(3.4, sentenceTimes(beat)[1]?.at ?? 3.4);
  const leak = Math.max(second + 1.2, cue(beat, [`${r.leaked} of ${r.total}`, 0.8]));
  const js = [
    `tl.fromTo(${s('.rs-title')},{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.4,ease:'power2.out'},${t(0.1)});`,
    `tl.fromTo(${s('.rs-a')},{opacity:0,y:30},{opacity:1,y:0,duration:0.7,ease:'expo.out'},${t(0.3)});`,
    `tl.fromTo(${s('.rs-pill')},{opacity:0,scale:0.6,backgroundColor:'#d5dad6'},{opacity:1,scale:1,backgroundColor:'#0b6b57',duration:0.35,stagger:0.1,ease:'expo.out'},${t(0.8)});`,
    `tl.fromTo(${s('.rs-source')},{opacity:0},{opacity:1,duration:0.4},${t(1.0)});`,
    `tl.fromTo(${s('.rs-b')},{opacity:0,y:30},{opacity:1,y:0,duration:0.7,ease:'expo.out'},${t(second - 0.2)});`,
    `tl.fromTo(${s('.rs-dot')},{opacity:0,scale:0.4},{opacity:1,scale:1,duration:0.2,stagger:0.005,ease:'power2.out'},${t(second + 0.2)});`,
    `tl.fromTo(${s('.rs-leak')},{backgroundColor:'#0b6b57',scale:1},{backgroundColor:'#a8201a',scale:1.25,duration:0.3,stagger:0.06,ease:'power2.out'},${t(leak)});`,
    `tl.fromTo(${s('.rs-n1')},{innerText:0},{innerText:${r.leaked},duration:0.6,snap:{innerText:1}},${t(leak)});`,
  ];
  return { html, js };
}

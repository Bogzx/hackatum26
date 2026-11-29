// The animated beats: HTML for one beat and its GSAP tweens at absolute times. Values are the demo chat's made-up
// plumber, so the explainer shows what the real run does.

const NAME = 'Marek Zielinski';
const PHONE = '+49 171 3920017';

// The House Rules launcher icon (device/entry startIcon.png): a closed eye on indigo.
export const ICON = `<svg class="icon" viewBox="0 0 1024 1024" aria-hidden="true">
<rect width="1024" height="1024" rx="224" fill="#1E1B4B"/>
<g fill="none" stroke="#fff" stroke-width="60" stroke-linecap="round">
<path class="lid" pathLength="1" d="M268 400 Q512 650 756 400"/>
<path class="lash" d="M392 540 L352 616"/><path class="lash" d="M512 568 L512 650"/><path class="lash" d="M632 540 L672 616"/>
</g></svg>`;

const tag = (kind, n) => `<span class="tag">${kind}<small>${n}</small></span>`;

export function scene(name, beat, at) {
  const scenes = {
    title,
    explainer,
    explainerDeny: (b, a) => explainer(b, a, true),
    close,
    approaches,
    answer: (b, a) => approaches(b, a, true),
    leak,
    leakSent: (b, a) => leak(b, a, true),
    results,
  };
  if (!scenes[name]) throw new Error(`storyboard: unknown scene ${name}`);
  return scenes[name](beat, at);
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
    `tl.fromTo('#${beat.id}-scene .lid',{strokeDasharray:1,strokeDashoffset:1},{strokeDashoffset:0,duration:0.6,ease:'power2.inOut'},${t(0.4)});`,
    `tl.fromTo('#${beat.id}-scene .lash',{opacity:0,y:-20},{opacity:1,y:0,duration:0.3,stagger:0.08},${t(0.9)});`,
    `tl.fromTo('#${beat.id}-scene .sc-title-name',{opacity:0,y:20},{opacity:1,y:0,duration:0.5,ease:'power2.out'},${t(0.8)});`,
    `tl.fromTo('#${beat.id}-scene .sc-title-q',{opacity:0,y:20},{opacity:1,y:0,duration:0.6,ease:'power2.out'},${t(1.6)});`,
  ];
  return { html, js };
}

function close(beat, at) {
  const [line, url, built] = beat.lines;
  const html = `<div class="sc-close">
<div class="sc-close-icon">${ICON}</div>
<p class="sc-close-name">House Rules</p>
<p class="sc-close-line">${line}</p>
<p class="sc-close-url">${url}</p>
<p class="sc-close-built">${built}</p>
</div>`;
  const js = [
    `tl.fromTo('#${beat.id}-scene .sc-close > *',{opacity:0,y:16},{opacity:1,y:0,duration:0.5,stagger:0.12,ease:'power2.out'},${at + 0.1});`,
  ];
  return { html, js };
}

// Phone -> House Rules -> cloud and back. Timed to the voice line: "sits on the phone" (0-3 s), "leaves as tags,
// real values stay in a vault" (3-7 s), "goes back only into a field of its kind" (7-11 s).
// With deny, it first shows how the masker decides (core/src/masker.ts:1-4): every word starts hidden, words on the
// common-word list come back, and the name and number stay hidden and become tags.
function explainer(beat, at, deny = false) {
  const words = (text) => text.split(' ').map((w) => `<span class="ex-w">${w}</span>`).join(' ');
  const html = `<div class="sc-ex">
<div class="ex-zone ex-zone-phone"><span>On the phone</span></div>
<div class="ex-zone ex-zone-cloud"><span>In the cloud</span></div>
<div class="ex-phone">
  <div class="ex-screen ex-chat">
    <p class="ex-app">Demo Chat</p>
    <p class="ex-from">Anna (neighbour)</p>
    <div class="ex-bubble">${words('The plumber who fixed our boiler:')} <span class="ex-v ex-v-name">${NAME}</span>, <span class="ex-v ex-v-phone">${PHONE}</span>. ${words('Say I sent you!')}</div>
  </div>
  <div class="ex-screen ex-form">
    <p class="ex-app">Contacts · New contact</p>
    <label>Name</label><div class="ex-field ex-f-name"><span class="ex-typed">${NAME}</span></div>
    <label>Phone number</label><div class="ex-field ex-f-phone"><span class="ex-typed">${PHONE}</span></div>
  </div>
</div>
<div class="ex-layer">
  <div class="ex-layer-head">${ICON}<span>House Rules</span></div>
  ${deny ? '<p class="ex-step ex-step-1">Every word starts hidden</p><p class="ex-step ex-step-2">Common words come back</p><p class="ex-step ex-step-3">Rules and a small model on the phone hide again what looks private</p>' : ''}
  <div class="ex-chip ex-chip-name">${tag('TEXT', 1)}</div>
  <div class="ex-chip ex-chip-phone">${tag('PHONE', 1)}</div>
  <div class="ex-check ex-ok"><b><svg viewBox="0 0 24 24" width="28" height="28"><path d="M4 12.5l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg></b> ${tag('PHONE', 1)} into a phone field: typed</div>
  <div class="ex-check ex-no"><b><svg viewBox="0 0 24 24" width="28" height="28"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg></b> ${tag('PHONE', 1)} into a search box: refused</div>
  <div class="ex-vault">
    <p class="ex-vault-head">Vault · stays on the phone</p>
    <p class="ex-vault-row ex-vr-name">${tag('TEXT', 1)} ${NAME}</p>
    <p class="ex-vault-row ex-vr-phone">${tag('PHONE', 1)} ${PHONE}</p>
  </div>
</div>
<svg class="ex-flow" viewBox="0 0 1920 1080" aria-hidden="true">
  <path class="ex-out" pathLength="1" d="M1120 300 C1170 300 1190 270 1250 270"/>
  <path class="ex-back" pathLength="1" d="M1250 382 C1190 382 1180 400 1124 400"/>
</svg>
<div class="ex-cloud">
  <p class="ex-cloud-head">Cloud model</p>
  <div class="ex-packet">The plumber who fixed our boiler: ${tag('TEXT', 1)}, ${tag('PHONE', 1)}. Say I sent you!</div>
  <div class="ex-reply">type ${tag('PHONE', 1)} into “Phone number”</div>
</div>
</div>`;
  const s = (sel) => `'#${beat.id}-scene ${sel}'`;
  const t = (x) => at + x;
  const js = [
    `tl.fromTo(${s('.ex-zone')},{opacity:0},{opacity:1,duration:0.5},${t(0)});`,
    `tl.fromTo(${s('.ex-phone')},{opacity:0,x:-40},{opacity:1,x:0,duration:0.6,ease:'power2.out'},${t(0.1)});`,
    `tl.fromTo(${s('.ex-layer')},{opacity:0,y:30},{opacity:1,y:0,duration:0.6,ease:'power2.out'},${t(0.8)});`,
    `tl.fromTo(${s('.ex-cloud')},{opacity:0,x:40},{opacity:1,x:0,duration:0.6,ease:'power2.out'},${t(1.3)});`,
    ...(deny
      ? [
          // Every word is hidden, then the common ones come back; the name and number stay hidden.
          `tl.fromTo(${s('.ex-step-1')},{opacity:0},{opacity:1,duration:0.3},${t(1.6)});`,
          `tl.to(${s('.ex-w, .ex-v')},{backgroundColor:'#55605a',color:'rgba(0,0,0,0)',duration:0.3},${t(1.7)});`,
          `tl.to(${s('.ex-step-1')},{opacity:0,duration:0.2},${t(2.3)});`,
          `tl.fromTo(${s('.ex-step-2')},{opacity:0},{opacity:1,duration:0.3},${t(2.4)});`,
          `tl.to(${s('.ex-w')},{backgroundColor:'rgba(0,0,0,0)',color:'#17201c',duration:0.2,stagger:0.05},${t(2.4)});`,
          `tl.to(${s('.ex-step-2')},{opacity:0,duration:0.2},${t(2.95)});`,
          `tl.fromTo(${s('.ex-step-3')},{opacity:0},{opacity:1,duration:0.3},${t(3.0)});`,
          `tl.to(${s('.ex-step-3')},{opacity:0,duration:0.2},${t(5.2)});`,
        ]
      : [
          // The layer finds the private values.
          `tl.to(${s('.ex-v')},{backgroundColor:'rgba(255,214,102,0.9)',duration:0.3,stagger:0.25},${t(2.2)});`,
        ]),
    // They become tags; the real values drop into the vault.
    `tl.fromTo(${s('.ex-chip')},{opacity:0,x:-160,scale:0.8},{opacity:1,x:0,scale:1,duration:0.6,stagger:0.2,ease:'power3.out'},${t(3.0)});`,
    `tl.fromTo(${s('.ex-vault')},{opacity:0},{opacity:1,duration:0.4},${t(3.4)});`,
    `tl.fromTo(${s('.ex-vault-row')},{opacity:0,y:-50},{opacity:1,y:0,duration:0.5,stagger:0.2,ease:'bounce.out'},${t(3.7)});`,
    // Only the tagged text crosses to the cloud.
    `tl.fromTo(${s('.ex-packet')},{opacity:0,x:-260},{opacity:1,x:0,duration:0.8,ease:'power2.out'},${t(4.6)});`,
    `tl.fromTo(${s('.ex-out')},{strokeDashoffset:1},{strokeDashoffset:0,duration:0.5,ease:'power2.inOut'},${t(4.4)});`,
    `tl.fromTo(${s('.ex-back')},{strokeDashoffset:1},{strokeDashoffset:0,duration:0.5,ease:'power2.inOut'},${t(6.8)});`,
    // The model answers with a tag; the layer checks the field.
    `tl.fromTo(${s('.ex-reply')},{opacity:0,x:120},{opacity:1,x:0,duration:0.6,ease:'power2.out'},${t(6.4)});`,
    `tl.fromTo(${s('.ex-ok')},{opacity:0,y:10},{opacity:1,y:0,duration:0.4},${t(7.4)});`,
    `tl.fromTo(${s('.ex-no')},{opacity:0,y:10},{opacity:1,y:0,duration:0.4},${t(8.0)});`,
    // The phone switches to Contacts and the real values are typed there.
    `tl.to(${s('.ex-chat')},{opacity:0,duration:0.3},${t(7.6)});`,
    `tl.fromTo(${s('.ex-form')},{opacity:0},{opacity:1,duration:0.3},${t(7.8)});`,
    `tl.fromTo(${s('.ex-f-name .ex-typed')},{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:0.8,ease:'steps(15)'},${t(8.3)});`,
    `tl.fromTo(${s('.ex-f-phone .ex-typed')},{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:0.8,ease:'steps(15)'},${t(9.2)});`,
    `tl.to(${s('.ex-f-phone')},{borderColor:'#0B6B57',duration:0.3},${t(9.2)});`,
  ];
  return { html, js };
}

// The four ways others protect an agent's input, each with its weak point (README "What is new"). With ours, the
// same four tiles: the weak point is struck through and House Rules' answer to it comes in, then the strip under them.
// beat.tiles: [[approach, weak point, our answer], ...]; beat.strip: the line under the tiles (answer only).
function approaches(beat, at, ours = false) {
  const tiles = beat.tiles
    .map(
      ([name, weak, answer], i) => `<div class="ap-tile ap-t${i}">
  <div class="ap-icon">${ICONS[i] ?? ''}</div>
  <p class="ap-name">${name}</p>
  <p class="ap-weak"><b>✕</b> ${weak}</p>
  ${ours ? `<p class="ap-ours"><b>✓</b> ${answer}</p>` : ''}
</div>`,
    )
    .join('');
  const html = `<div class="sc-ap${ours ? ' sc-ap-ours' : ''}">
<p class="ap-head">${ours ? `${ICON}<span>House Rules</span>` : '<span>What others do</span>'}</p>
<div class="ap-grid">${tiles}</div>
${ours && beat.strip ? `<p class="ap-strip">${beat.strip}</p>` : ''}
</div>`;
  const s = (sel) => `'#${beat.id}-scene ${sel}'`;
  const t = (x) => at + x;
  const step = (beat.seconds - 2.5) / beat.tiles.length;
  const js = [`tl.fromTo(${s('.ap-head')},{opacity:0,y:-16},{opacity:1,y:0,duration:0.4,ease:'power2.out'},${t(0)});`];
  if (!ours) {
    beat.tiles.forEach((_, i) => {
      js.push(`tl.fromTo(${s(`.ap-t${i}`)},{opacity:0,y:30},{opacity:1,y:0,duration:0.5,ease:'power2.out'},${t(0.8 + i * step)});`);
      js.push(`tl.fromTo(${s(`.ap-t${i} .ap-icon svg`)},{scale:0.4,rotation:-20},{scale:1,rotation:0,duration:0.6,ease:'back.out(2)'},${t(0.9 + i * step)});`);
      js.push(`tl.fromTo(${s(`.ap-t${i} .ap-weak`)},{opacity:0},{opacity:1,duration:0.4},${t(1.8 + i * step)});`);
    });
  } else {
    js.push(`tl.fromTo(${s('.ap-tile')},{opacity:0},{opacity:1,duration:0.4},${t(0.2)});`);
    beat.tiles.forEach((_, i) => {
      js.push(`tl.to(${s(`.ap-t${i} .ap-weak`)},{opacity:0.35,textDecoration:'line-through',duration:0.3},${t(1.2 + i * step)});`);
      js.push(`tl.fromTo(${s(`.ap-t${i} .ap-ours`)},{opacity:0,y:16},{opacity:1,y:0,duration:0.5,ease:'power2.out'},${t(1.4 + i * step)});`);
      js.push(`tl.to(${s(`.ap-t${i}`)},{borderColor:'#0B6B57',duration:0.4},${t(1.4 + i * step)});`);
    });
    if (beat.strip) js.push(`tl.fromTo(${s('.ap-strip')},{opacity:0,y:16},{opacity:1,y:0,duration:0.5},${t(beat.stripAt ?? 1)});`);
  }
  return { html, js };
}

// Line icons for the four approaches: a cloud, a key, a raised hand, a magnifier.
const ICONS = [
  '<svg viewBox="0 0 64 64"><path d="M18 46h30a10 10 0 0 0 0-20 14 14 0 0 0-27-3 11 11 0 0 0-3 23z"/></svg>',
  '<svg viewBox="0 0 64 64"><circle cx="22" cy="32" r="10"/><path d="M32 32h24M48 32v8M56 32v6"/></svg>',
  '<svg viewBox="0 0 64 64"><path d="M22 34V14a4 4 0 0 1 8 0v16M30 28V10a4 4 0 0 1 8 0v18M38 28V14a4 4 0 0 1 8 0v22c0 12-8 20-18 20-8 0-12-6-16-12l-4-8a4 4 0 0 1 7-4l5 6"/></svg>',
  '<svg viewBox="0 0 64 64"><circle cx="27" cy="27" r="15"/><path d="M38 38l16 16"/></svg>',
];

// The made-up guest of the demo card (Brennecke), filled into a check-in form by an agent. Without protection the
// screen goes to the cloud as it is: the values fly across and stay there. With sent, the cloud side starts full
// and turns red.
const GUEST = [
  ['Given names', 'OTTILIE MAREN'],
  ['Surname', 'BRENNECKE'],
  ['Date of birth', '07.11.1988'],
  ['Document number', 'CF91WRTKW'],
  ['Home address', 'Lindenhof 12a, 80331 Musterstadt'],
];

function leak(beat, at, sent = false) {
  const fields = GUEST.map(([k, v], i) => `<label>${k}</label><div class="lk-field lk-v${i}">${v}</div>`).join('');
  const rows = GUEST.map(([k, v], i) => `<p class="lk-row lk-r${i}"><small>${k}</small>${v}</p>`).join('');
  const html = `<div class="sc-lk${sent ? ' lk-sent' : ''}">
<div class="lk-phone"><div class="lk-screen">
  <p class="lk-app">Demo Check-in · Guest details</p>${fields}
  <div class="lk-scan"></div>
</div></div>
<div class="lk-agent"><span class="lk-dot"></span>AI agent reading the screen</div>
<svg class="lk-flow" viewBox="0 0 1920 1080" aria-hidden="true"><path class="lk-path" pathLength="1" d="M720 470 C860 470 900 420 1060 420"/></svg>
<div class="lk-cloud">
  <p class="lk-cloud-head"><span class="lk-c1">Cloud model</span><span class="lk-c2">Someone else's server</span></p>
  ${rows}
  <p class="lk-stamp">Sent as it is</p>
</div>
</div>`;
  const s = (sel) => `'#${beat.id}-scene ${sel}'`;
  const t = (x) => at + x;
  const js = sent
    ? [
        `tl.fromTo(${s('.lk-phone, .lk-cloud')},{opacity:0},{opacity:1,duration:0.4},${t(0)});`,
        `tl.set(${s('.lk-row')},{opacity:1},${t(0)});`,
        `tl.to(${s('.lk-cloud')},{borderColor:'#a8201a',backgroundColor:'#fce9e7',duration:0.5},${t(1.2)});`,
        `tl.to(${s('.lk-c1')},{opacity:0,duration:0.3},${t(1.2)});`,
        `tl.fromTo(${s('.lk-c2')},{opacity:0},{opacity:1,duration:0.3},${t(1.4)});`,
        `tl.to(${s('.lk-row')},{color:'#a8201a',duration:0.3,stagger:0.25},${t(1.6)});`,
        `tl.fromTo(${s('.lk-stamp')},{opacity:0,scale:2.2,rotation:-14},{opacity:1,scale:1,rotation:-8,duration:0.45,ease:'back.out(1.8)'},${t(3.4)});`,
      ]
    : [
        `tl.fromTo(${s('.lk-phone')},{opacity:0,y:40},{opacity:1,y:0,duration:0.6,ease:'power2.out'},${t(0)});`,
        `tl.fromTo(${s('.lk-cloud')},{opacity:0,x:60},{opacity:1,x:0,duration:0.6,ease:'power2.out'},${t(0.4)});`,
        `tl.fromTo(${s('.lk-agent')},{opacity:0,y:-10},{opacity:1,y:0,duration:0.4},${t(1.2)});`,
        `tl.fromTo(${s('.lk-scan')},{y:0,opacity:1},{y:620,duration:2.2,ease:'none'},${t(1.6)});`,
        `tl.to(${s('.lk-scan')},{opacity:0,duration:0.2},${t(3.8)});`,
        `tl.to(${s('.lk-field')},{backgroundColor:'rgba(255,214,102,0.9)',duration:0.25,stagger:0.4},${t(1.8)});`,
        `tl.fromTo(${s('.lk-path')},{strokeDashoffset:1},{strokeDashoffset:0,duration:0.6},${t(3.6)});`,
        `tl.fromTo(${s('.lk-row')},{opacity:0,x:-520,scale:0.7},{opacity:1,x:0,scale:1,duration:0.7,stagger:0.35,ease:'power3.out'},${t(4.0)});`,
      ];
  return { html, js };
}

// Results as things you can count: one pill per live run, one dot per test value. beat.results holds the numbers;
// beat.source names where they come from.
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
  const t = (x) => at + x;
  const js = [
    `tl.fromTo(${s('.rs-title')},{opacity:0,y:16},{opacity:1,y:0,duration:0.4},${t(0)});`,
    `tl.fromTo(${s('.rs-a')},{opacity:0,y:30},{opacity:1,y:0,duration:0.5},${t(0.3)});`,
    `tl.fromTo(${s('.rs-pill')},{scale:0,backgroundColor:'#d5dad6'},{scale:1,backgroundColor:'#0b6b57',duration:0.25,stagger:0.12,ease:'back.out(2)'},${t(0.8)});`,
    `tl.fromTo(${s('.rs-b')},{opacity:0,y:30},{opacity:1,y:0,duration:0.5},${t(3.6)});`,
    `tl.fromTo(${s('.rs-dot')},{opacity:0},{opacity:1,duration:0.02,stagger:0.006},${t(4.0)});`,
    `tl.fromTo(${s('.rs-leak')},{backgroundColor:'#0b6b57',scale:1},{backgroundColor:'#a8201a',scale:1.35,duration:0.3,stagger:0.08},${t(5.2)});`,
    `tl.fromTo(${s('.rs-n1')},{innerText:0},{innerText:${r.leaked},duration:0.7,snap:{innerText:1}},${t(5.2)});`,
    `tl.fromTo(${s('.rs-source')},{opacity:0},{opacity:1,duration:0.4},${t(1.0)});`,
  ];
  return { html, js };
}

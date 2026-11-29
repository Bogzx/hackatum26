// The cloud view: what the cloud received in a recorded run, redrawn from the gateway's session file. Each request
// becomes one frame: the app, the screen text exactly as sent (tags included) and the model's action. Nothing is
// added that the requests did not hold.

import { beatTime } from './plan.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const HAS_TAG = /<[A-Z]+_\d+>/;
// Rows of screen text that fit in the view: all of them up to FIT, else a window of WINDOW with a line for the rest.
const FIT = 12;
const WINDOW = 10;
// A request that was the latest one for less than this (it fell in a cut) is not shown, so the view does not flash.
const MIN_SHOWN = 1;
// <DETAIL_3> -> a chip "DETAIL 3", like the panel's.
export const chips = (text) =>
  esc(text).replace(/&lt;([A-Z]+)_(\d+)&gt;/g, (_, kind, n) => `<span class="tag">${kind}<small>${n}</small></span>`);

const requests = (jsonl) =>
  jsonl
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));

export function cloudSteps(jsonl) {
  const lines = requests(jsonl);
  const replies = new Map(lines.filter((l) => l.kind === 'response').map((l) => [l.step, l]));
  return lines
    .filter((l) => l.kind === 'request')
    .map((l) => {
      const r = typeof l.received === 'string' ? JSON.parse(l.received) : l.received;
      const apps = new Map((r.apps ?? []).map((a) => [a.app, a.label]));
      const nodes = r.screen.nodes;
      // A text field is named by the label over it, as the screen shows it; anything else by its own text or hint.
      const shownLabel = (i) => nodes.slice(0, i).reverse().find((n) => n.role === 'Text' && n.text)?.text;
      const label = (id) => {
        const i = nodes.findIndex((n) => n.id === id);
        if (i < 0) return '';
        if (nodes[i].role === 'TextInput') return shownLabel(i) ?? nodes[i].hint ?? '';
        const own = nodes[i].hint || nodes[i].text;
        if (own && !/^<[A-Z]+_\d+>$/.test(own)) return own;
        return shownLabel(i) ?? own;
      };
      const reply = replies.get(l.step);
      const a = reply?.response?.kind === 'action' ? reply.response.action : undefined;
      const action = !a
        ? ''
        : a.type === 'type'
          ? `type ${a.text} into “${label(a.target)}”`
          : a.type === 'tap'
            ? `tap “${label(a.target)}”`
            : a.type === 'open_app'
              ? `open ${apps.get(a.app) ?? a.app}`
              : a.type === 'done'
                ? 'done: stop at the review screen'
                : a.type;
      const handles = r.handles ?? [];
      return {
        step: l.step,
        at: l.at,
        answeredAt: reply?.at,
        app: apps.get(r.screen.app) ?? r.screen.app.split('.').pop(),
        task: r.task,
        rows: nodes.map((n) => n.text || n.hint).filter((t, i, all) => t && t !== all[i - 1]),
        // The form's text fields: the label the screen shows and what the field held as sent (a tag, or empty).
        fields: nodes.flatMap((n, i) => (n.role === 'TextInput' ? [{ label: shownLabel(i) ?? n.hint ?? '', value: n.text ?? '' }] : [])),
        action,
        // A typed tag: the field it went into, and the label the owner's detail was saved under.
        typed: a?.type === 'type' ? { tag: a.text, field: label(a.target), saved: handles.find((h) => h.handle === a.text)?.label } : undefined,
        // The owner's saved details: sent as tags in every request, whatever the screen shows.
        saved: handles.filter((h) => h.source === 'owner').map((h) => ({ handle: h.handle, label: h.label ?? '' })),
      };
    });
}

// How many of the recorded requests contain each term, ignoring case: the check behind "0 matches".
export function searchRequests(jsonl, terms) {
  const sent = requests(jsonl)
    .filter((l) => l.kind === 'request')
    .map((l) => (typeof l.received === 'string' ? l.received : JSON.stringify(l.received)).toLowerCase());
  return { total: sent.length, hits: terms.map((term) => ({ term, matches: sent.filter((s) => s.includes(term.toLowerCase())).length })) };
}

// Seconds into the phone take for a UTC time. A recording can lose time (it stalls while a system dialog is up), so the
// clock holds one [utc, seconds into the take] anchor per stretch, in time order; a time uses the last one at or before it.
export function takeTime(clock, utc) {
  const t = Date.parse(utc);
  const [at, seconds] = clock.findLast(([u]) => Date.parse(u) <= t) ?? clock[0];
  return seconds + (t - Date.parse(at)) / 1000;
}

// Seconds into the beat for a UTC time, given how the phone take was fitted into it. A time after the take's last kept
// part comes after the beat (Infinity), not at its end: a beat that shows an earlier part of the take saw no such request.
export function requestTime(fit, clock, utc) {
  const take = takeTime(clock, utc);
  return take > fit.cuts.at(-1)[1] ? Infinity : beatTime(fit, take);
}

// Rows that were not on the previous request's screen of the same app: what the last action changed.
export function changedRows(steps, i) {
  const prev = steps[i - 1];
  if (!prev || prev.app !== steps[i].app) return [];
  const left = new Map();
  for (const r of prev.rows) left.set(r, (left.get(r) ?? 0) + 1);
  return steps[i].rows.flatMap((r, n) => {
    const count = left.get(r) ?? 0;
    if (count > 0) {
      left.set(r, count - 1);
      return [];
    }
    return [n];
  });
}

// The answer split into letters and whole tags, so it can be typed out without the line reflowing.
const typed = (text) =>
  text
    .split(/(<[A-Z]+_\d+>)/)
    .filter(Boolean)
    .map((part) => (/^<[A-Z]+_\d+>$/.test(part) ? `<span class="k">${chips(part)}</span>` : [...part].map((c) => `<span class="k">${esc(c)}</span>`).join('')))
    .join('');

const LENS = `<svg class="cv-lens" viewBox="0 0 48 48" aria-hidden="true"><circle cx="21" cy="21" r="12"/><path d="M30 30l10 10"/></svg>`;

// A form's fields as the request held them, like the drawn cloud box: the label, then the tag or nothing. Fields
// whose value is new since the last request of the same app are marked, and so is the field the answer types into.
function fieldList(steps, i) {
  const s = steps[i];
  const prev = steps[i - 1]?.app === s.app ? steps[i - 1].fields : [];
  const target = s.typed && s.fields.findIndex((f) => f.label === s.typed.field);
  return `<div class="cv-fields">${s.fields
    .map((f, k) => {
      const cls = ['cv-fr', f.value && f.value !== prev[k]?.value ? 'cv-new' : '', k === target ? 'cv-target' : ''].filter(Boolean).join(' ');
      return `<div class="${cls}"><small>${esc(f.label)}</small><span>${chips(f.value)}</span></div>`;
    })
    .join('')}</div>`;
}

// One frame per request, shown from its time until the next one shown. asked[i] / answered[i] are the beat times of
// request i and of the model's answer to it. search: { at, total, hits } from searchRequests, or undefined.
export function cloudView(id, steps, asked, answered, at, seconds, search) {
  const n = steps.length;
  const frames = steps.map((s, i) => {
    if (s.fields.length) {
      return `<div class="cv-frame cv-f${i}">
  <p class="cv-step">Request <b>${i + 1}</b> of ${n}</p>
  ${fieldList(steps, i)}
  <p class="cv-reply">${typed(s.action)}</p>
</div>`;
    }
    const changed = new Set(changedRows(steps, i));
    const last = Math.max(-1, ...changed);
    const size = s.rows.length <= FIT ? FIT : WINDOW;
    const start = Math.max(0, Math.min(s.rows.length - size, last - size + 2));
    const shown = s.rows.slice(start, start + size);
    const rows = shown
      .map((r, k) => {
        const cls = ['cv-row', HAS_TAG.test(r) ? 'cv-hit' : '', changed.has(start + k) ? 'cv-new' : ''].filter(Boolean).join(' ');
        return `<p class="${cls}">${chips(r)}</p>`;
      })
      .join('');
    const more = s.rows.length - start - shown.length;
    return `<div class="cv-frame cv-f${i}">
  <p class="cv-step">Request <b>${i + 1}</b> of ${n}</p>
  <div class="cv-screen"><p class="cv-h">Screen text it got · ${esc(s.app)}</p>${start ? `<p class="cv-more">… ${start} ${start === 1 ? 'row' : 'rows'} above</p>` : ''}${rows}${more > 0 ? `<p class="cv-more">… ${more} more</p>` : ''}</div>
  <p class="cv-reply">${typed(s.action)}</p>
</div>`;
  });
  const ticks = steps.map((_, i) => `<i class="cv-t${i}"></i>`).join('');
  const [first, ...rest] = search?.hits ?? [];
  const also = rest.length ? `<p class="cv-also">${rest.map((h) => `<i>${esc(h.term)} <b>${h.matches}</b></i>`).join('')}</p>` : '';
  const finder = search
    ? `<div class="cv-search">
  <p class="cv-search-h">Search of this run's ${search.total} recorded requests</p>
  <div class="cv-field">${LENS}<span class="cv-q">${[...first.term].map((c) => `<span class="q">${esc(c)}</span>`).join('')}</span></div>
  <p class="cv-result"><b>${first.matches}</b> ${first.matches === 1 ? 'match' : 'matches'} in ${search.total} requests</p>
  ${also}
</div>`
    : '';
  const html = `<div class="cv">
<div class="cv-ticks">${ticks}</div>
<p class="cv-empty">No request yet</p>
${frames.join('')}
${finder}
</div>`;
  const js = [];
  const sel = (s) => `'#${id} ${s}'`;
  // Frames end where the search card comes in; a request that lands after it only lights its tick.
  const end = search ? search.at : seconds;
  // Until the run's first request lands, the view says there is none yet.
  if (asked[0] > 0) {
    js.push(`tl.set(${sel('.cv-empty')},{opacity:1},${round(at)});`);
    if (asked[0] < seconds) js.push(`tl.set(${sel('.cv-empty')},{opacity:0},${round(at + asked[0])});`);
  }
  const from = (i) => Math.max(0, asked[i]);
  const latest = (i) => Math.min(i + 1 < n ? asked[i + 1] : seconds, end) - from(i);
  const shown = steps.map((_, i) => asked[i] < end && latest(i) >= MIN_SHOWN);
  steps.forEach((s, i) => {
    if (!(asked[i] < seconds)) return;
    const t = round(at + from(i));
    js.push(`tl.fromTo(${sel(`.cv-t${i}`)},{backgroundColor:'rgba(29,78,216,0.15)'},{backgroundColor:'#1d4ed8',duration:0.2},${t});`);
    if (!shown[i]) return;
    const next = shown.findIndex((v, k) => v && k > i);
    const to = next >= 0 ? from(next) : end;
    js.push(`tl.fromTo(${sel(`.cv-f${i}`)},{opacity:0},{opacity:1,duration:0.12},${t});`);
    if (frames[i].includes('cv-new')) js.push(`tl.fromTo(${sel(`.cv-f${i} .cv-new`)},{backgroundColor:'rgba(29,78,216,0.22)'},{backgroundColor:'rgba(29,78,216,0.07)',duration:1.2,ease:'power2.out'},${t});`);
    // The answer types out from the moment it came back, within this request's frame; the field it names lights up.
    const typedAt = round(at + Math.min(Math.max(answered[i] ?? from(i), from(i) + 0.15), to - 0.3));
    const letters = Math.max(1, (s.action.match(/<[A-Z]+_\d+>|./gu) ?? []).length);
    const each = round(Math.min(0.03, Math.max(0.008, (to - 0.3 - (typedAt - at)) / letters / 1.5)));
    js.push(`tl.fromTo(${sel(`.cv-f${i} .cv-reply`)},{opacity:0,y:12},{opacity:1,y:0,duration:0.3,ease:'expo.out'},${typedAt});`);
    js.push(`tl.fromTo(${sel(`.cv-f${i} .k`)},{opacity:0},{opacity:1,duration:0.01,stagger:${each}},${typedAt});`);
    if (frames[i].includes('cv-target')) js.push(`tl.fromTo(${sel(`.cv-f${i} .cv-target`)},{boxShadow:'0 0 0 0px rgba(29,78,216,0)'},{boxShadow:'0 0 0 3px rgba(29,78,216,1)',duration:0.3,ease:'power2.out'},${typedAt});`);
    if (next >= 0 && to < end) js.push(`tl.fromTo(${sel(`.cv-f${i}`)},{opacity:1},{opacity:0,duration:0.1,immediateRender:false},${round(at + to - 0.05)});`);
  });
  if (search) {
    const t = round(at + search.at);
    // The request on show makes room: the search card takes its place under the ticks.
    const current = shown.findLastIndex((v, i) => v && from(i) <= search.at);
    if (current >= 0) js.push(`tl.fromTo(${sel(`.cv-f${current}`)},{opacity:1},{opacity:0,duration:0.3,ease:'power2.in',immediateRender:false},${t});`);
    js.push(`tl.fromTo(${sel('.cv-search')},{opacity:0,y:40,scale:0.96},{opacity:1,y:0,scale:1,duration:0.6,ease:'expo.out'},${round(t + 0.2)});`);
    js.push(`tl.fromTo(${sel('.cv-q .q')},{opacity:0},{opacity:1,duration:0.01,stagger:0.045},${round(t + 0.5)});`);
    const result = round(t + 0.5 + first.term.length * 0.045 + 0.2);
    js.push(`tl.fromTo(${sel('.cv-result')},{opacity:0,y:12},{opacity:1,y:0,duration:0.45,ease:'expo.out'},${result});`);
    if (rest.length) js.push(`tl.fromTo(${sel('.cv-also')},{opacity:0},{opacity:1,duration:0.4,ease:'power2.out'},${round(result + 0.35)});`);
    return { html, js, resultAt: result - at, none: search.hits.every((h) => h.matches === 0) };
  }
  return { html, js };
}

function round(x) {
  return Math.round(x * 1000) / 1000;
}

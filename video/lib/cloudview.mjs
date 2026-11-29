// The cloud view: what the cloud received in a recorded run, redrawn from the gateway's session file. Each request
// becomes one frame: the app, the screen text exactly as sent (tags included) and the model's action. Nothing is
// added that the requests did not hold.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// <DETAIL_3> -> a chip "DETAIL 3", like the panel's.
export const chips = (text) =>
  esc(text).replace(/&lt;([A-Z]+)_(\d+)&gt;/g, (_, kind, n) => `<span class="tag">${kind}<small>${n}</small></span>`);

export function cloudSteps(jsonl) {
  const lines = jsonl.split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const replies = new Map(lines.filter((l) => l.kind === 'response').map((l) => [l.step, l.response]));
  return lines
    .filter((l) => l.kind === 'request')
    .map((l) => {
      const r = typeof l.received === 'string' ? JSON.parse(l.received) : l.received;
      const apps = new Map((r.apps ?? []).map((a) => [a.app, a.label]));
      const nodes = r.screen.nodes;
      const label = (id) => {
        const i = nodes.findIndex((n) => n.id === id);
        if (i < 0) return '';
        const own = nodes[i].hint || nodes[i].text;
        if (own && !/^<[A-Z]+_\d+>$/.test(own)) return own;
        const before = nodes.slice(0, i).reverse().find((n) => n.role === 'Text' && n.text);
        return before ? before.text : own;
      };
      const reply = replies.get(l.step);
      const a = reply?.kind === 'action' ? reply.action : undefined;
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
      return {
        step: l.step,
        at: l.at,
        app: apps.get(r.screen.app) ?? r.screen.app.split('.').pop(),
        task: r.task,
        rows: nodes.map((n) => n.text || n.hint).filter((t, i, all) => t && t !== all[i - 1]),
        action,
        // The owner's saved details: sent as tags in every request, whatever the screen shows.
        saved: (r.handles ?? []).filter((h) => h.source === 'owner').map((h) => ({ handle: h.handle, label: h.label ?? '' })),
      };
    });
}

// One frame per request, shown from its time until the next one. times[i] is the beat time of request i.
export function cloudView(id, steps, times, at, seconds) {
  const frames = steps
    .map((s, i) => {
      const rows = s.rows
        .slice(0, 12)
        .map((r) => `<p class="${/<[A-Z]+_\d+>/.test(r) ? 'cv-row cv-hit' : 'cv-row'}">${chips(r)}</p>`)
        .join('');
      return `<div class="cv-frame cv-f${i}">
  <p class="cv-step">Request ${i + 1} of ${steps.length} · ${esc(s.app)}</p>
  <div class="cv-screen"><p class="cv-h">Screen text it got</p>${rows}</div>
  <div class="cv-reply"><p class="cv-h">The model's answer</p><p class="cv-action">${chips(s.action)}</p></div>
</div>`;
    })
    .join('');
  const saved = steps.at(-1).saved;
  const html = `<div class="cv">
<p class="cv-title">What the cloud received</p>
<p class="cv-task">Task: ${esc(steps[0].task)}</p>
${frames}
<div class="cv-saved"><span>Saved details, sent only as tags:</span> ${saved.map((h) => `${chips(h.handle)} <em>${esc(h.label)}</em>`).join(' ')}</div>
</div>`;
  const js = [];
  steps.forEach((_, i) => {
    const from = times[i];
    const to = i + 1 < steps.length ? times[i + 1] : seconds;
    if (to <= 0 || from >= seconds) return;
    const s = `'#${id} .cv-f${i}'`;
    js.push(`tl.fromTo(${s},{opacity:0},{opacity:1,duration:0.15},${at + Math.max(0, from)});`);
    js.push(`tl.fromTo('#${id} .cv-f${i} .cv-hit',{backgroundColor:'rgba(29,78,216,0.18)'},{backgroundColor:'rgba(29,78,216,0)',duration:0.8},${at + Math.max(0, from)});`);
    js.push(`tl.fromTo('#${id} .cv-f${i} .cv-action',{opacity:0,x:30},{opacity:1,x:0,duration:0.3},${at + Math.max(0, from) + 0.25});`);
    if (to < seconds) js.push(`tl.to(${s},{opacity:0,duration:0.1},${at + to});`);
  });
  return { html, js };
}

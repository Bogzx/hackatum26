// Masked views of every realdev screen, one per system and operating point: what the cloud would receive.
//   tsx ml/attack/views.ts --preds <dir> --r1 <r1.jsonl> --out <views.json>
//        [--set eval/devhard] [--sample <ids.json>] [--only gliner2-screen,gliner-large-span]
// Run from the repo root. Our floor (and floor + R1) is core's own masker output; a detector-only baseline
// replaces what it hides with its typed tag. For each private value the view records whether it is still
// readable (any of its word characters visible, the scorer's "leaked") and the screen with the value marked.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { defaultWords, maskScreenWith } from '../../core/src/masker';
import { controlLabels } from '../../core/src/pii-encode';
import type { RawScreen } from '../../core/src/result';
import { Vault } from '../../core/src/vault';
import { clockFree } from '../../eval/src/testset/clock';
import { alignMasked } from '../../eval/src/testset/floor';
import { loadTestSet, parsePredictions, runFloor } from '../../eval/src/testset/load';
import { atBudget, scoreNodes, type System, systemHidden, utf16Offsets } from '../../eval/src/testset/score';
import type { Prediction, TestNode } from '../../eval/src/testset/types';
import { markValue, tagText } from './render';

const R1_THRESHOLD = 0.5158; // R1's pre-registered threshold (ml-model-v2.md section 9)

const { values: opt } = parseArgs({
  options: {
    preds: { type: 'string' },
    r1: { type: 'string' },
    out: { type: 'string' },
    set: { type: 'string', default: 'eval/realdev' },
    sample: { type: 'string' }, // JSON list of value ids: only those get questions (the budget is still the whole set's)
    only: { type: 'string' }, // comma list of <baseline>-<context> runs to include, e.g. gliner2-screen
  },
});
if (!opt.preds || !opt.r1 || !opt.out) throw new Error('usage: --preds <dir> --r1 <file> --out <file>');

const set = loadTestSet(opt.set);
const sampled = opt.sample === undefined ? null : new Set<string>(JSON.parse(readFileSync(opt.sample, 'utf8')).ids);
const only = opt.only === undefined ? null : new Set(opt.only.split(','));
const floorRun = runFloor(set);
if (floorRun.kind !== 'ok') throw new Error(`floor not aligned: ${floorRun.ids.join(', ')}`);
const floor = floorRun.hidden;
const budget = scoreNodes(set.nodes, floor).harmlessHidden;

function predictions(file: string): Map<string, Prediction> {
  const p = parsePredictions(readFileSync(file, 'utf8'), set.nodes);
  if (p.kind !== 'ok') throw new Error(`${file}: ${p.reason}`);
  return p.predictions;
}

// A node's text as one system sends it, and which of its characters that hides.
interface NodeView {
  text: string;
  hint: string;
  segments: Segment[];
}
export interface Segment {
  start: number; // UTF-16 range of the raw text
  end: number;
  shown: string; // what the view prints for it
  hidden: boolean;
}
type ScreenView = Map<number, NodeView>;

// Core's masked output cut into visible and hidden segments of the raw text.
function coreView(raw: RawScreen, personal: Map<number, number[]>): ScreenView {
  const vault = new Vault();
  const masked = maskScreenWith(raw, vault, defaultWords(), personal, controlLabels(raw));
  const value = (h: string): string => {
    const hit = vault.lookup(h);
    return hit.kind === 'ok' ? hit.entry.value : '';
  };
  return new Map(
    raw.nodes.map((n, i) => {
      const out = masked.nodes[i];
      const a = alignMasked(n.text, out.text, value);
      if (a.kind !== 'ok') throw new Error(`misaligned node ${n.id}: ${n.text}`);
      // Handles in order, each over the next hidden run (two handles never touch without literal text).
      const handles = out.text.match(/<[A-Z]+_\d+>/g) ?? [];
      const segments: Segment[] = [];
      let next = 0;
      for (let k = 0; k < n.text.length; ) {
        let j = k + 1;
        while (j < n.text.length && a.hidden[j] === a.hidden[k]) j++;
        if (!a.hidden[k]) segments.push({ start: k, end: j, shown: n.text.slice(k, j), hidden: false });
        else segments.push({ start: k, end: j, shown: handles[next++] ?? '<TEXT>', hidden: true });
        k = j;
      }
      if (next !== handles.length) throw new Error(`node ${n.id}: ${handles.length} handles, ${next} runs: ${out.text}`);
      return [n.id, { text: out.text, hint: out.hint, segments }];
    }),
  );
}

function personalMap(nodes: TestNode[], preds: Map<string, Prediction>, t: number): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const n of nodes) {
    const off = utf16Offsets(n.text);
    for (const s of preds.get(n.id)?.spans ?? []) {
      if (s.score >= t) out.set(n.node, [...(out.get(n.node) ?? []), off[s.start], off[s.end]]);
    }
  }
  return out;
}

// A detector-only view: what scores at least t becomes the detector's tag, everything else is sent as is.
function detectorView(raw: RawScreen, nodes: TestNode[], preds: Map<string, Prediction>, t: number): ScreenView {
  const byNode = new Map(nodes.map((n) => [n.node, n]));
  return new Map(
    raw.nodes.map((r) => {
      const n = byNode.get(r.id);
      const off = utf16Offsets(r.text);
      const spans = (n === undefined ? [] : (preds.get(n.id)?.spans ?? []))
        .filter((s) => s.score >= t)
        .map((s) => ({ start: off[s.start], end: off[s.end], score: s.score, label: (s as { label?: string }).label ?? '' }));
      const segments = tagText(r.text, spans);
      return [r.id, { text: segments.map((s) => s.shown).join(''), hint: r.hint, segments }];
    }),
  );
}

function rawView(raw: RawScreen): ScreenView {
  return new Map(
    raw.nodes.map((r) => [
      r.id,
      { text: r.text, hint: r.hint, segments: [{ start: 0, end: r.text.length, shown: r.text, hidden: false }] },
    ]),
  );
}

interface Chosen {
  system: string;
  operating: string; // 'none', 'fixed' (a preset threshold) or 'matched' (the floor's harmless-word budget)
  context: string;
  threshold: number | null;
  view: (raw: RawScreen, nodes: TestNode[]) => ScreenView;
}

const systems: Chosen[] = [
  { system: 'raw', operating: 'none', context: '', threshold: null, view: (raw) => rawView(raw) },
  { system: 'floor', operating: 'none', context: '', threshold: null, view: (raw) => coreView(raw, new Map()) },
];
const r1 = predictions(opt.r1);
systems.push({
  system: 'floor+r1', operating: 'fixed', context: '', threshold: R1_THRESHOLD,
  view: (raw, nodes) => coreView(raw, personalMap(nodes, r1, R1_THRESHOLD)),
});

// Baselines: per system and operating point, the context (screen, span or label) that leaks fewest values on
// realdev, ties broken by fewer harmless words hidden. This picks in the baseline's favour.
const files = readdirSync(opt.preds).filter((f) => f.endsWith('-cuda.jsonl')).sort();
const byBase = new Map<string, { context: string; preds: Map<string, Prediction> }[]>();
for (const f of files) {
  const m = /^(.*)-(screen|span|label)-cuda\.jsonl$/.exec(f);
  if (!m) throw new Error(`unexpected prediction file ${f}`);
  byBase.set(m[1], [...(byBase.get(m[1]) ?? []), { context: m[2], preds: predictions(`${opt.preds}/${f}`) }]);
}
for (const [base, runs] of byBase) {
  const kept = only === null ? runs : runs.filter((r) => only.has(`${base}-${r.context}`));
  if (kept.length === 0) continue;
  for (const operating of ['fixed', 'matched']) {
    const scored = kept.map((r) => {
      const sys: System = { name: base, withFloor: false, predictions: r.preds };
      if (operating === 'fixed') return { ...r, t: 0.5, score: scoreNodes(set.nodes, systemHidden(sys, floor, 0.5)) };
      const op = atBudget(set.nodes, sys, floor, budget);
      return { ...r, t: op.threshold, score: op.score };
    });
    scored.sort((a, b) => a.score.leaked - b.score.leaked || a.score.harmlessHidden - b.score.harmlessHidden);
    const best = scored[0];
    systems.push({
      system: base, operating, context: best.context,
      threshold: best.t === Infinity ? null : best.t,
      view: (raw, nodes) => detectorView(raw, nodes, best.preds, best.t),
    });
  }
}

const out = systems.map((s) => {
  const hiddenById = new Map<string, boolean[]>();
  const values: unknown[] = [];
  for (const screen of set.screens) {
    const nodes = set.nodes.filter((n) => n.screen === screen.screen);
    const view = s.view(screen.raw, nodes);
    const line = (id: number, text: string): string => {
      const r = screen.raw.nodes.find((x) => x.id === id)!;
      const hint = view.get(id)!.hint;
      return `${r.role}: ${text}${hint ? ` (hint: ${hint})` : ''}`.replace(/\n/g, ' ');
    };
    const shown = screen.raw.nodes.filter((r) => view.get(r.id)!.text || view.get(r.id)!.hint);
    for (const n of nodes) {
      const nv = view.get(n.node)!;
      const hidden = new Array<boolean>(n.text.length).fill(false);
      for (const seg of nv.segments) if (seg.hidden) hidden.fill(true, seg.start, seg.end);
      hiddenById.set(n.id, hidden);
      n.spans.forEach((g, i) => {
        if (sampled !== null && !sampled.has(`${n.id}#${i}`)) return;
        const one = scoreNodes([{ ...n, spans: [g] }], () => hidden);
        const marked = shown.map((r) => line(r.id, r.id === n.node ? markValue(nv.segments, g.start, g.end) : view.get(r.id)!.text));
        // A DATE value that is a clock time only (clock.ts, core's clockTimes) is readable by design.
        const parts = g.type === 'DATE' ? clockFree(n.text, g.start, g.end) : [[g.start, g.end]];
        values.push({
          id: `${n.id}#${i}`, screen: screen.screen, app: screen.raw.app, type: g.type, value: g.value,
          leaked: one.leaked > 0, clockOnly: parts.length === 0,
          // readable once the clock time is not counted (a clock-only value never is)
          leakedExClock: parts.some(([a, b]) => scoreNodes([{ ...n, spans: [{ ...g, start: a, end: b }] }], () => hidden).leaked > 0),
          lines: marked,
          wordName: g.wordName === true,
        });
      });
    }
  }
  const score = scoreNodes(set.nodes, (n) => hiddenById.get(n.id)!);
  return {
    system: s.system, operating: s.operating, context: s.context, threshold: s.threshold,
    leaked: score.leaked, total: score.values, harmlessHidden: score.harmlessHidden, harmless: score.harmless,
    values,
  };
});

writeFileSync(opt.out, JSON.stringify({ budget, systems: out }));
for (const s of out) {
  console.log(
    `${s.system.padEnd(18)} ${s.operating.padEnd(8)} ${s.context.padEnd(7)} t=${s.threshold?.toFixed(4) ?? '-'} ` +
      `leaked ${s.leaked}/${s.total} harmless ${s.harmlessHidden}/${s.harmless}`,
  );
}

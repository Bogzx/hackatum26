// npx tsx src/recur/main.ts [--model <realdev prediction file>] [--draws N]
// Prints the B8 tables (markdown): how often a word comes back on other screens of the same app, by label, and
// what a "recurs => chrome" rule would do at the floor's budget. History for each realdev screen is drawn from the
// same app's screens of other dumps (realdev and train-real); see .agents/reports/b8-recurrence.md.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultWords } from '../../../core/src/masker';
import { candidateSet, controlLabels } from '../../../core/src/pii-encode';
import type { RawScreen } from '../../../core/src/result';
import { REALDEV_DIR, TRAIN_REAL_DIR } from '../realdev/sets';
import { TRAIN_REAL } from '../realdev/trainreal';
import { loadTestSet, parsePredictions } from '../testset/load';
import { type Operating, type Score, scoreNodes } from '../testset/score';
import { drawHistory, floorOf, pools, rates, recurAll, type Rates, type Screenish, systems, wordRecords } from './measure';
import { lastScreenWords, SESSIONS, type SessionWord } from './sessions';
import { indexScreen, normText, occurrences, recurrence, type Rule, RULES, type ScreenIndex, wordKey } from './recur';

const args = process.argv.slice(2);
let modelFile: string | undefined = undefined;
let draws = 20;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--model') modelFile = args[++i];
  else if (args[i] === '--draws') draws = Number(args[++i]);
  else throw new Error(`unknown argument ${args[i]}`);
}

const jsonl = (path: string): Screenish[] =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => l.trim() !== '')
    .map((l) => JSON.parse(l) as Screenish & { kind: string })
    .filter((s) => s.kind === 'screen');

const set = loadTestSet(REALDEV_DIR);
const floor = floorOf(set);
const budget = scoreNodes(set.nodes, floor).harmlessHidden;
const train = jsonl(join(TRAIN_REAL_DIR, 'screens.jsonl'));
const dev = set.screens.map((s) => ({ screen: s.screen, from: s.from, raw: s.raw }));
const recs = wordRecords(set, floor);
const pool = pools(dev, train);
let model = undefined;
if (modelFile !== undefined) {
  const p = parsePredictions(readFileSync(modelFile, 'utf8'), set.nodes);
  if (p.kind !== 'ok') throw new Error(`${modelFile}: ${p.reason}`);
  model = p.predictions;
}

const pct = (a: number, b: number): string => (b === 0 ? '-' : `${((100 * a) / b).toFixed(1)}%`);
const f1 = (x: number): string => (Number.isInteger(x) ? String(x) : x.toFixed(1));
const table = (head: string[], rows: string[][]): string =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

function mean<T>(xs: T[], f: (x: T) => number): number {
  return xs.reduce((a, x) => a + f(x), 0) / Math.max(1, xs.length);
}

const floorScore = scoreNodes(set.nodes, floor);
const cands = recs.filter((w) => w.kind === 'cand');
console.log(`# B8 recurrence tables (realdev ${set.screens.length} screens, train-real ${train.length})\n`);
console.log(`floor: ${floorScore.leaked}/${floorScore.values} values leaked, ${floorScore.harmlessHidden}/${floorScore.harmless} harmless hidden (the budget)`);
console.log(`candidate words: ${cands.length} (${cands.filter((w) => w.value === '').length} harmless, ${cands.filter((w) => w.value !== '').length} in private values); letter-only words the floor hides: ${recs.filter((w) => w.kind === 'floor' && w.letters).length}\n`);
const sizes = [...pool.other.values()].map((p) => p.length);
console.log(`history pool per screen (other dumps of the same app): ${sizes.filter((n) => n === 0).length} screens have none, ${sizes.filter((n) => n >= 1 && n < 3).length} have 1-2, ${sizes.filter((n) => n >= 3).length} have 3+ (max ${Math.max(...sizes)})\n`);

const KS: (number | 'all')[] = [1, 2, 3, 'all'];
const ROWS: string[][] = [];
const BUDGET_ROWS: string[][] = [];
const POOLS: [string, Map<string, ScreenIndex[]>, readonly Rule[]][] = [
  ['other dumps', pool.other, RULES],
  ['distinct screens', pool.distinct, ['text', 'pos', 'nb']],
];
for (const [poolName, poolMap, rules] of POOLS)
for (const k of KS) {
  const n = k === 'all' ? 1 : draws;
  const per = Array.from({ length: n }, (_, d) => {
    const h = k === 'all' ? poolMap : drawHistory(poolMap, k, 1000 * (k as number) + d);
    return recurAll(recs, h);
  });
  for (const rule of rules) {
    const rs = per.map((r) => rates(recs, r, rule));
    const m = (f: (r: Rates) => number): number => mean(rs, f);
    ROWS.push([
      poolName,
      String(k),
      rule,
      pct(m((r) => r.harmlessRecur), m((r) => r.harmless)),
      pct(m((r) => r.privateRecur), m((r) => r.private)),
      pct(m((r) => r.floorHarmlessRecur), m((r) => r.floorHarmless)),
      pct(m((r) => r.floorPrivateRecur), m((r) => r.floorPrivate)),
    ]);
    const ss = per.map((r) => systems(set, floor, recs, r, rule, budget, model));
    const sm = (f: (s: Score) => number, pick: (x: (typeof ss)[number]) => Score | undefined): string =>
      f1(mean(ss, (x) => f(pick(x) as Score)));
    const cell = (pick: (x: (typeof ss)[number]) => Score | undefined): string =>
      pick(ss[0]) === undefined ? '-' : `${sm((s) => s.leaked, pick)} / ${sm((s) => s.harmlessHidden, pick)}`;
    // A model column at the budget: the mean over draws, or how many draws had no point within the budget.
    const matched = (pick: (x: (typeof ss)[number]) => Operating | undefined): string => {
      if (pick(ss[0]) === undefined) return '-';
      const over = ss.filter((x) => pick(x)?.kind === 'over_budget').length;
      return over > 0 ? `over budget (${over}/${ss.length} draws)` : cell((x) => pick(x)?.score);
    };
    BUDGET_ROWS.push([
      poolName,
      String(k),
      rule,
      cell((x) => x.hideAll),
      cell((x) => x.hideAllVeto),
      cell((x) => x.unhide),
      matched((x) => x.model),
      matched((x) => x.modelVeto),
      matched((x) => x.modelVetoUnhide),
    ]);
  }
}

console.log('## 1. P(recurs) by label (realdev words; mean over draws)\n');
console.log('k = history screens drawn per target screen (fewer when its pool is smaller).\n');
console.log(table(['pool', 'k', 'rule', 'harmless candidates recur', 'private candidates recur', 'floor-hidden harmless recur', 'floor-hidden private recur'], ROWS));
console.log(`\n## 2. Systems: values leaked / harmless hidden (of ${floorScore.values} / ${floorScore.harmless}); floor ${floorScore.leaked} / ${floorScore.harmlessHidden}\n`);
console.log("hide-all: floor + every candidate hidden. veto: candidates that recur are not hidden. unhide: the floor's hidden letter-only words that recur are shown. model columns: at the floor's budget (" + budget + ' harmless words).\n');
console.log(table(['pool', 'k', 'rule', 'hide-all', 'hide-all + veto', 'floor + unhide', 'floor + model', 'floor + model + veto', 'unhide + model + veto'], BUDGET_ROWS));

// Per app, whole pool.
const all = recurAll(recs, pool.other);
console.log('\n## 3. Per app, whole pool (candidate words; rule role / text)\n');
const apps = [...new Set(recs.map((w) => w.app))];
const appRows: string[][] = [];
for (const app of apps) {
  const idx = recs.map((w, i) => [w, i] as const).filter(([w]) => w.app === app);
  const sub = idx.map(([w]) => w);
  const subRecur = idx.map(([, i]) => all[i]);
  const p = (rule: Rule): Rates => rates(sub, subRecur, rule);
  const screens = new Set(sub.map((w) => w.screen));
  const poolN = [...screens].map((s) => pool.other.get(s)?.length ?? 0);
  appRows.push([
    app,
    String(screens.size),
    String(Math.min(...poolN)),
    `${p('role').harmlessRecur}/${p('role').harmless} ${pct(p('role').harmlessRecur, p('role').harmless)}`,
    `${p('role').privateRecur}/${p('role').private}`,
    `${p('text').harmlessRecur}/${p('text').harmless} ${pct(p('text').harmlessRecur, p('text').harmless)}`,
    `${p('text').privateRecur}/${p('text').private}`,
  ]);
}
console.log(table(['app', 'screens', 'pool', 'harmless recur (role)', 'private recur (role)', 'harmless recur (text)', 'private recur (text)'], appRows));

console.log('\n## 4. Private candidate words that recur (whole pool)\n');
for (const rule of ['word', 'role', 'text'] as Rule[]) {
  const hits = recs.filter((w, i) => w.kind === 'cand' && w.value !== '' && all[i][rule] > 0);
  console.log(`- ${rule}: ${hits.map((w) => `"${w.word}" in ${w.type} "${w.value}" (${w.node}, ${w.occ.role})`).join('; ') || 'none'}`);
}
console.log('\n## 5. Same layout, other values (history = the other variants of the same dump)\n');
const vrows: string[][] = [];
const vRecur = recurAll(recs, pool.variant);
const withVariant = recs.map((w, i) => [w, i] as const).filter(([w]) => (pool.variant.get(w.screen)?.length ?? 0) > 0);
for (const rule of RULES) {
  const r = rates(withVariant.map(([w]) => w), withVariant.map(([, i]) => vRecur[i]), rule);
  vrows.push([rule, pct(r.harmlessRecur, r.harmless), `${r.privateRecur}/${r.private} ${pct(r.privateRecur, r.private)}`]);
}
console.log(table(['rule', 'harmless candidates recur', 'private candidates recur'], vrows));
for (const rule of ['role', 'text'] as Rule[]) {
  const hits = withVariant.filter(([w, i]) => w.kind === 'cand' && w.value !== '' && vRecur[i][rule] > 0).map(([w]) => w);
  console.log(`- ${rule}: ${hits.map((w) => `"${w.word}" in ${w.type} "${w.value}" (${w.node})`).join('; ') || 'none'}`);
}

console.log('\n## 6. Harmless candidate words that do not recur in the same node text (whole pool), most frequent\n');
const miss = new Map<string, number>();
recs.forEach((w, i) => {
  if (w.kind === 'cand' && w.value === '' && all[i].text === 0) miss.set(w.key, (miss.get(w.key) ?? 0) + 1);
});
console.log([...miss.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 40).map(([k, n]) => `${k} ${n}`).join(', '));

// train-real: unlabelled. A candidate is "written in" when its node holds a text the set's builder wrote in
// (a synthetic value or message, trainreal.ts edits); every other candidate is the dump's own text.
console.log('\n## 7. train-real (unlabelled): candidates, history = the same app on other train-real dumps\n');
const written = new Map<string, string[]>();
for (const s of TRAIN_REAL) written.set(s.screen, s.edits.map((e) => normText(e.text)).filter((t) => t !== ''));
const tIdx = train.map((s) => ({ s, idx: indexScreen(s.raw) }));
const words = defaultWords();
const trows: string[][] = [];
const tcount: Record<string, { n: number; hits: Record<Rule, number> }> = {};
const writtenHits: string[] = [];
for (const { s } of tIdx) {
  const hist = tIdx.filter((x) => x.s.raw.app === s.raw.app && x.s.from !== s.from).map((x) => x.idx);
  if (hist.length === 0) continue;
  const cs = candidateSet(s.raw as RawScreen, words);
  const labels = controlLabels(s.raw);
  const occ = occurrences(s.raw);
  cs.candidates.forEach((c, i) => {
    if (labels.has(cs.nodes[i])) return;
    const o = occ.get(cs.nodes[i]);
    if (o === undefined) return;
    const user = (written.get(s.screen) ?? []).some((t) => o.text.includes(t) || t.includes(o.text));
    const cls = user ? 'written in' : 'dump text';
    const r = recurrence(wordKey(c.nodeText, c.start, c.start + c.text.length), o, hist);
    const t = (tcount[cls] ??= { n: 0, hits: { word: 0, role: 0, parent: 0, text: 0, pos: 0, nb: 0 } });
    t.n++;
    for (const rule of RULES) if (r[rule] > 0) t.hits[rule]++;
    if (user && r.role > 0) writtenHits.push(`"${c.text}" (${s.screen}: "${c.nodeText.slice(0, 40)}")`);
  });
}
for (const [cls, t] of Object.entries(tcount)) trows.push([cls, String(t.n), ...RULES.map((r) => pct(t.hits[r], t.n))]);
console.log(table(['class', 'candidates', ...RULES], trows));
console.log(`\nwritten-in candidates that recur in the same role: ${writtenHits.slice(0, 30).join('; ') || 'none'}`);

console.log('\n## 8. Coherent runs (unedited dumps of one golden-path run): private words on the last screen\n');
const srows: string[][] = [];
for (const s of SESSIONS) {
  const ws = lastScreenWords(s);
  const priv = ws.filter((w) => w.value !== '');
  const harm = ws.filter((w) => w.value === '');
  const r = (xs: SessionWord[], rule: Rule): string => `${xs.filter((w) => w.recur[rule] > 0).length}/${xs.length}`;
  const rd = (xs: SessionWord[], rule: Rule): string => `${xs.filter((w) => w.recurDistinct[rule] > 0).length}/${xs.length}`;
  srows.push([s.name, ...(['role', 'text', 'pos', 'nb'] as Rule[]).map((rule) => `${r(priv, rule)} · ${r(harm, rule)}`), `${rd(priv, 'pos')} · ${rd(harm, 'pos')}`]);
  for (const w of priv) {
    const fired = RULES.filter((rule) => w.recur[rule] > 0);
    if (fired.length > 0) console.log(`- ${s.name}: "${w.word}" of "${w.value}" (${w.occ.role}, floor: ${w.kind}) recurs by ${fired.join(', ')}`);
  }
}
console.log('\nprivate · harmless words on the last screen that recur:\n');
console.log(table(['run', 'role', 'text', 'pos', 'nb', 'pos, distinct screens'], srows));

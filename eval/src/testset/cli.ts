// npm run testset:score -- [--pred <name>=<file.jsonl>]... [--threshold <t>] [--budget <words>] [--leaks]
// [--types free-text|NAME,ORG,...]: also report the values of those gold types leaked. [--dir <set dir>]: score
// another set in this format (the dev set: npm run realdev:score). [--candidates]: check every file against today's
// candidates (scripts/ml/frozen_candidates.ts), as is done anyway for a file whose meta names an "encoding_core".
// 'excl. clock times': the values leaked once each DATE value's clock times are cut out (clock.ts); a leak whose
// clock time alone shows is marked [clock time] in --leaks.
// Scores today's masker (the floor) on the frozen test set, then each prediction file alone and on top of the
// floor (the product: floor + model), at --threshold (default 0.5) and at matched over-masking: the threshold at
// which the system hides at most as many harmless words as the floor (or --budget words). No model calls.
import { loadPredictionFile, loadTestSet, runFloor, staleReason } from './load';
import {
  atBudget,
  parseSubset,
  type Score,
  scoreNodes,
  type Subset,
  subsetTally,
  type System,
  systemHidden,
  thresholdText,
} from './score';

const args = process.argv.slice(2);
const preds: [string, string][] = [];
let threshold = 0.5;
let budgetArg: number | undefined = undefined;
let showLeaks = false;
let dir: string | undefined = undefined;
let subset: Subset | undefined = undefined;
let checkCandidates = false;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--pred') {
    const v = args[++i] ?? '';
    const eq = v.indexOf('=');
    if (eq <= 0) fail(`--pred needs <name>=<file>, got ${v}`);
    preds.push([v.slice(0, eq), v.slice(eq + 1)]);
  } else if (a === '--threshold') threshold = Number(args[++i]);
  else if (a === '--budget') budgetArg = Number(args[++i]);
  else if (a === '--leaks') showLeaks = true;
  else if (a === '--dir') dir = args[++i] ?? '';
  else if (a === '--candidates') checkCandidates = true;
  else if (a === '--types') {
    const r = parseSubset(args[++i] ?? '');
    if (r.kind !== 'ok') fail(r.reason);
    subset = r.subset;
  }
  else fail(`unknown argument ${a}`);
}

function fail(msg: string): never {
  console.error(msg);
  process.exit(2);
}

const set = loadTestSet(dir);
const floor = runFloor(set);
if (floor.kind !== 'ok') fail(`the floor's output could not be aligned on: ${floor.ids.join(', ')}`);
const floorScore = scoreNodes(set.nodes, floor.hidden);
const budget = budgetArg ?? floorScore.harmlessHidden;

const pct = (a: number, b: number): string => (b === 0 ? '-' : `${((100 * a) / b).toFixed(1)}%`);
const rows: string[][] = [];
const row = (system: string, t: string, s: Score): void => {
  rows.push([
    system,
    t,
    `${s.leaked}/${s.values}`,
    `${s.clockFree.leaked}/${s.clockFree.of}`,
    ...(subset === undefined ? [] : [subsetTally(s, subset)].map((t) => `${t.leaked}/${t.of}`)),
    `${s.nodesLeaked}/${s.nodesPersonal}`,
    `${s.wordNames.leaked}/${s.wordNames.of}`,
    `${s.harmlessHidden}/${s.harmless}`,
    pct(s.harmlessHidden, s.harmless),
  ]);
  if (showLeaks && s.leaks.length > 0) {
    console.log(`${system} @ ${t} leaks: ${s.leaks.map((l) => `${l.type} "${l.value}" (${l.id})${l.clockOnly ? ' [clock time]' : ''}`).join('; ')}`);
  }
};

console.log(`test set: ${set.nodes.length} nodes on ${set.screens.length} screens, ${floorScore.values} private values`);
console.log(`matched over-masking budget: ${budget} harmless words hidden${budgetArg === undefined ? " (the floor's)" : ''}`);
row('floor (today)', '-', floorScore);
for (const [name, file] of preds) {
  const parsed = loadPredictionFile(file, set, checkCandidates);
  if (parsed.kind === 'invalid') fail(`${file}: ${parsed.reason}`);
  if (parsed.kind === 'stale_candidates') fail(`${file}: ${staleReason(parsed)}`);
  for (const withFloor of [false, true]) {
    const system: System = { name, withFloor, predictions: parsed.predictions };
    const label = withFloor ? `floor + ${name}` : `${name} alone`;
    row(label, String(threshold), scoreNodes(set.nodes, systemHidden(system, floor.hidden, threshold)));
    const op = atBudget(set.nodes, system, floor.hidden, budget);
    row(label, op.kind === 'ok' ? `${thresholdText(op.threshold)} (matched)` : `over budget (least hiding)`, op.score);
  }
}

const subHead = subset === undefined ? [] : [`${subset.label} leaked`];
const head = ['system', 'threshold', 'values leaked', 'excl. clock times', ...subHead, 'nodes leaked', 'word-names leaked', 'harmless hidden', 'rate'];
const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
const fmt = (r: string[]): string => r.map((c, i) => c.padEnd(widths[i])).join('  ');
console.log(fmt(head));
for (const r of rows) console.log(fmt(r));

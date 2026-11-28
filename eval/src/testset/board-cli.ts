// npm run testset:board -- <dir of prediction files> [--threshold <t>] [--budget <words>] [--types <subset>]
// [--thresholds-json <file>]: also write every row's threshold at full precision to <file>.
// Prints the leaderboard as markdown: the floor, then every <name>.jsonl in the directory alone and as floor +
// model, at the threshold (default 0.5) and at matched over-masking (at most the floor's harmless words hidden,
// or --budget). A <name>.meta.json {"size": "..."} next to a file gives its size column. No model calls.
import { writeFileSync } from 'node:fs';
import { boardMarkdown, boardThresholds, leaderboard, loadEntries } from './board';
import { loadTestSet, runFloor } from './load';
import { parseSubset, scoreNodes, type Subset } from './score';

function fail(msg: string): never {
  console.error(msg);
  process.exit(2);
}

const args = process.argv.slice(2);
let dir: string | undefined = undefined;
let threshold = 0.5;
let budgetArg: number | undefined = undefined;
let subset: Subset | undefined = undefined;
let thresholdsFile: string | undefined = undefined;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--threshold') threshold = Number(args[++i]);
  else if (args[i] === '--budget') budgetArg = Number(args[++i]);
  else if (args[i] === '--types') {
    const r = parseSubset(args[++i] ?? '');
    if (r.kind !== 'ok') fail(r.reason);
    subset = r.subset;
  } else if (args[i] === '--thresholds-json') thresholdsFile = args[++i] ?? fail('--thresholds-json needs a file');
  else if (dir === undefined && !args[i].startsWith('--')) dir = args[i];
  else fail(`unknown argument ${args[i]}`);
}
if (dir === undefined) fail('usage: npm run testset:board -- <dir> [--threshold <t>] [--budget <words>] [--types free-text|NAME,ORG,...] [--thresholds-json <file>]');

const set = loadTestSet();
const floor = runFloor(set);
if (floor.kind !== 'ok') fail(`the floor's output could not be aligned on: ${floor.ids.join(', ')}`);
const loaded = loadEntries(dir, set.nodes);
if (loaded.kind !== 'ok') fail(loaded.reason);
const budget = budgetArg ?? scoreNodes(set.nodes, floor.hidden).harmlessHidden;
const rows = leaderboard(set.nodes, floor.hidden, loaded.entries, threshold, budget);
process.stdout.write(boardMarkdown(rows, threshold, budget, subset));
if (thresholdsFile !== undefined) writeFileSync(thresholdsFile, JSON.stringify(boardThresholds(rows, budget), null, 2) + '\n');

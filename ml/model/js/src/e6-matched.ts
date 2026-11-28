// The floor + model operating point at a harmless budget, with the threshold at full precision (masker's scorer
// prints it rounded to 3 decimals, which can change the result when passed back). Uses the scorer's own atBudget
// through threshold.ts; a budget the floor alone breaks has no threshold and exits non-zero.
//
// cd eval && npx tsx ../ml/model/js/src/e6-matched.ts <set dir, e.g. realdev> <pred.jsonl> <budget, floor or floor+N>
// Prints one JSON line: threshold (repr), values leaked (all, and excluding DATE clock times), word-names leaked,
// harmless hidden.
import { readFileSync } from 'node:fs';
import { loadTestSet, parsePredictions, runFloor } from '../../../../eval/src/testset/load';
import { scoreNodes } from '../../../../eval/src/testset/score';
import { thresholdAt } from './threshold';

const [dir, file, budgetText] = process.argv.slice(2);
const set = loadTestSet(dir);
const floor = runFloor(set);
if (floor.kind !== 'ok') {
  throw new Error(`floor not aligned on ${floor.ids.join(', ')}`);
}
const parsed = parsePredictions(readFileSync(file, 'utf8'), set.nodes);
if (parsed.kind !== 'ok') {
  throw new Error(parsed.reason);
}
const r = thresholdAt(set, floor.hidden, parsed.predictions, budgetText ?? '');
if (r.kind === 'invalid_budget') {
  console.error(`budget must be a count, floor or floor+N: ${r.arg}`);
  process.exit(1);
}
if (r.kind === 'over_budget') {
  console.error(`budget ${r.budget} is below the floor's own ${r.floorHarmlessHidden} harmless words: no threshold`);
  process.exit(1);
}
const w = r.row;
const totals = scoreNodes(set.nodes, floor.hidden);
console.log(JSON.stringify({
  budget: w.budget, threshold: w.threshold, threshold_repr: w.threshold === null ? 'Infinity' : String(w.threshold),
  values_leaked: `${w.valuesLeaked}/${w.values}`,
  values_leaked_excl_clock_times: `${w.exclClockLeaked}/${w.exclClockValues}`,
  word_names_leaked: `${w.wordNamesLeaked}/${totals.wordNames.of}`, harmless_hidden: `${w.harmlessHidden}/${totals.harmless}`,
}));

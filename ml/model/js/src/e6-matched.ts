// The floor + model operating point at a harmless budget, with the threshold at full precision (masker's scorer
// prints it rounded to 3 decimals, which can change the result when passed back). Uses the scorer's own atBudget.
//
// cd eval && npx tsx ../ml/model/js/src/e6-matched.ts <set dir, e.g. realdev> <pred.jsonl> <budget>
// Prints one JSON line: threshold (repr), values leaked (all, and excluding DATE clock times), word-names leaked,
// harmless hidden.
import { readFileSync } from 'node:fs';
import { loadTestSet, parsePredictions, runFloor } from '../../../../eval/src/testset/load';
import { atBudget, type System } from '../../../../eval/src/testset/score';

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
const system: System = { name: 'model', withFloor: true, predictions: parsed.predictions };
const op = atBudget(set.nodes, system, floor.hidden, Number(budgetText));
const s = op.score;
console.log(JSON.stringify({
  budget: Number(budgetText), threshold: op.threshold === Infinity ? null : op.threshold,
  threshold_repr: String(op.threshold), values_leaked: `${s.leaked}/${s.values}`,
  values_leaked_excl_clock_times: `${s.clockFree.leaked}/${s.clockFree.of}`,
  word_names_leaked: `${s.wordNames.leaked}/${s.wordNames.of}`, harmless_hidden: `${s.harmlessHidden}/${s.harmless}`,
}));

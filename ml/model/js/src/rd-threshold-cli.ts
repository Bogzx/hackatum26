// The threshold of floor + model at a harmless-words budget on a set in the frozen set's format, at full precision
// (the scorer prints 3 decimals; a threshold rounded to 1.000 can give a different row). Uses the scorer's own
// atBudget, so the number is the one `npm run realdev:score -- --pred <n>=<file> --budget <b>` picks.
//   tsx src/rd-threshold-cli.ts <pred.jsonl> <budget, floor or floor+N> [<set dir>, default eval/realdev]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TESTSET_DIR } from '../../../../eval/src/testset/build';
import { loadTestSet, parsePredictions, runFloor } from '../../../../eval/src/testset/load';
import { atBudget, scoreNodes } from '../../../../eval/src/testset/score';
import { parseBudget } from './budget';

const [file, budgetArg, dirArg] = process.argv.slice(2);
const set = loadTestSet(dirArg ?? join(TESTSET_DIR, '..', 'realdev'));
const floor = runFloor(set);
if (floor.kind !== 'ok') throw new Error(`floor not aligned: ${floor.ids.join(', ')}`);
const floorHidden = scoreNodes(set.nodes, floor.hidden).harmlessHidden;
const parsedBudget = parseBudget(budgetArg ?? '', floorHidden);
if (parsedBudget.kind !== 'ok') throw new Error(`budget must be a count, floor or floor+N: ${parsedBudget.arg}`);
const budget = parsedBudget.budget;
const parsed = parsePredictions(readFileSync(file, 'utf8'), set.nodes);
if (parsed.kind !== 'ok') throw new Error(`${file}: ${parsed.reason}`);
const op = atBudget(set.nodes, { name: 'model', withFloor: true, predictions: parsed.predictions }, floor.hidden, budget);
console.log(JSON.stringify({
  floorHarmlessHidden: floorHidden, budget, threshold: op.threshold === Infinity ? null : op.threshold,
  valuesLeaked: op.score.leaked, values: op.score.values,
  exclClockLeaked: op.score.clockFree.leaked, exclClockValues: op.score.clockFree.of,
  wordNamesLeaked: op.score.wordNames.leaked,
  harmlessHidden: op.score.harmlessHidden,
}));

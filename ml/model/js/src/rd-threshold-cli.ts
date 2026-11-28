// The threshold of floor + model at a harmless-words budget on a set in the frozen set's format, at full precision
// (the scorer prints 3 decimals; a threshold rounded to 1.000 can give a different row). Uses the scorer's own
// atBudget, so the number is the one `npm run realdev:score -- --pred <n>=<file> --budget <b>` picks. A budget the
// floor alone breaks has no threshold and exits non-zero.
//   tsx src/rd-threshold-cli.ts <pred.jsonl> <budget, floor or floor+N> [<set dir>, default eval/realdev]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TESTSET_DIR } from '../../../../eval/src/testset/build';
import { loadTestSet, parsePredictions, runFloor } from '../../../../eval/src/testset/load';
import { thresholdAt } from './threshold';

const [file, budgetArg, dirArg] = process.argv.slice(2);
const set = loadTestSet(dirArg ?? join(TESTSET_DIR, '..', 'realdev'));
const floor = runFloor(set);
if (floor.kind !== 'ok') throw new Error(`floor not aligned: ${floor.ids.join(', ')}`);
const parsed = parsePredictions(readFileSync(file, 'utf8'), set.nodes);
if (parsed.kind !== 'ok') throw new Error(`${file}: ${parsed.reason}`);
const r = thresholdAt(set, floor.hidden, parsed.predictions, budgetArg ?? '');
if (r.kind === 'invalid_budget') throw new Error(`budget must be a count, floor or floor+N: ${r.arg}`);
if (r.kind === 'over_budget') {
  throw new Error(`budget ${r.budget} is below the floor's own ${r.floorHarmlessHidden} harmless words: no threshold`);
}
console.log(JSON.stringify(r.row));

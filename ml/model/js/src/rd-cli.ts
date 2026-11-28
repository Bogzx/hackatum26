// masker's realdev scorer for one prediction file, with the thresholds at full precision (the CLI prints three
// decimals, which is not enough to repeat a row).
//
// tsx rd-cli.ts <eval dir at the candidates' core commit> <extra words> <pred.jsonl>...
// The budget is the floor's own harmless-hidden count on realdev at that commit plus <extra words>. One JSON line per
// file: floor + model at the lowest threshold within the budget, and at 0.5, each with the leaks excluding
// clock-time-only DATE values (clock.ts; the primary column) and with all types. Run it from <eval dir>'s tsx.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { clockOnly } from './clock';

async function main(): Promise<void> {
  const [evalArg, extraArg, ...files] = process.argv.slice(2);
  const evalDir = resolve(evalArg);
  const from = (f: string) => import(pathToFileURL(join(evalDir, 'src/testset', f)).href);
  const load = await from('load.ts');
  const scoring = await from('score.ts');
  const set = load.loadTestSet(join(evalDir, 'realdev'));
  const floor = load.runFloor(set);
  if (floor.kind !== 'ok') {
    throw new Error(`the floor's output could not be aligned on: ${floor.ids.join(', ')}`);
  }
  const base = scoring.scoreNodes(set.nodes, floor.hidden);
  const budget = base.harmlessHidden + Number(extraArg);
  const isTime = (g: { type: string; value: string }) => g.type === 'DATE' && clockOnly(g.value);
  const times = set.nodes.flatMap((n: any) => n.spans).filter(isTime).length;
  const tally = (s: any) => ({ leaked: s.leaked - s.leaks.filter(isTime).length, values: s.values - times,
    all_leaked: s.leaked, all_values: s.values, word_leaked: s.wordNames.leaked, word_names: s.wordNames.of,
    harmless_hidden: s.harmlessHidden, harmless: s.harmless });
  for (const file of files) {
    const parsed = load.parsePredictions(readFileSync(file, 'utf8'), set.nodes);
    if (parsed.kind !== 'ok') {
      throw new Error(`${file}: ${parsed.reason}`);
    }
    const system = { name: 'model', withFloor: true, predictions: parsed.predictions };
    const matched = scoring.atBudget(set.nodes, system, floor.hidden, budget);
    const half = scoring.scoreNodes(set.nodes, scoring.systemHidden(system, floor.hidden, 0.5));
    console.log(JSON.stringify({ file, floor: tally(base), budget,
      threshold: Number.isFinite(matched.threshold) ? matched.threshold : 'none',
      matched: tally(matched.score), at_half: tally(half) }));
  }
}

void main();

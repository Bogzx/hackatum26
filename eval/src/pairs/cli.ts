// npm run pairs:score -- [--pred <name>=<file>]... [--dir <dir of prediction files>] [--threshold <name>=<t>]...
// Prints the pairs set's leaderboard as markdown: the floor, then every system alone and as floor + model.
// Prediction files have the frozen test set's format. A system's threshold comes from --threshold, else from
// "threshold" in its <name>.meta.json, else 0.5 (marked "default"). No model calls.
import { runFloor } from '../testset/load';
import { entryFiles, loadEntry, type PairEntry, pairsBoard, pairsMarkdown } from './board';
import { loadPairs } from './load';

function fail(msg: string): never {
  console.error(msg);
  process.exit(2);
}

const files: [string, string][] = [];
const thresholds = new Map<string, number>();
const args = process.argv.slice(2);
const pairArg = (s: string | undefined, flag: string): [string, string] => {
  const i = s?.indexOf('=') ?? -1;
  if (s === undefined || i <= 0) fail(`${flag} needs <name>=<value>`);
  return [s.slice(0, i), s.slice(i + 1)];
};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--pred') files.push(pairArg(args[++i], '--pred'));
  else if (args[i] === '--dir') files.push(...entryFiles(args[++i] ?? fail('--dir needs a directory')));
  else if (args[i] === '--threshold') {
    const [name, t] = pairArg(args[++i], '--threshold');
    if (!(Number(t) >= 0 && Number(t) <= 1)) fail(`--threshold ${name}: ${t} is not in [0, 1]`);
    thresholds.set(name, Number(t));
  } else fail(`unknown argument ${args[i]}`);
}

const set = loadPairs();
const floor = runFloor(set);
if (floor.kind !== 'ok') fail(`the floor's output could not be aligned on: ${floor.ids.join(', ')}`);
const entries: PairEntry[] = [];
for (const [name, file] of files) {
  const r = loadEntry(name, file, set.nodes, thresholds.get(name));
  if (r.kind !== 'ok') fail(r.reason);
  entries.push(r.entry);
}
for (const name of thresholds.keys()) if (!entries.some((e) => e.name === name)) fail(`--threshold ${name}: no such system`);
process.stdout.write(pairsMarkdown(pairsBoard(set.nodes, floor.hidden, entries)));

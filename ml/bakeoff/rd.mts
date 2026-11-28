// The realdev-format numbers of a bake-off row, computed with eval's own loader, floor and scorer (imported from
// --eval-dir, so they follow the scoring commit) and printed as one JSON object with full-precision thresholds.
//   tsx rd.mts --eval-dir <eval> --set <set dir> --pred <file.jsonl> (--budget <words> | --extra <words>)
//              [--threshold <t>] [--loao] [--view <file.json>]
// Budget: harmless words floor + model may hide; --extra means the floor's own count plus that many. A floor
// over the budget is "infeasible": no threshold can meet it. --loao picks each app's threshold on the other apps'
// rows, at their floor count plus the same share of their harmless words. --view gives, per node id, the value spans
// of a second reading of the labels (here: clock times excluded). Its counts come next to the all-labels ones under
// "view"; harmless words and therefore every threshold stay those of the labels as they are.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type * as Load from '../../eval/src/testset/load';
import type * as Scorer from '../../eval/src/testset/score';
import type { TestNode } from '../../eval/src/testset/types';

function fail(msg: string): never {
  console.error(msg);
  process.exit(2);
}

const args = new Map<string, string>();
const argv = process.argv.slice(2);
let loao = false;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--loao') loao = true;
  else args.set(argv[i], argv[++i] ?? '');
}
const need = (k: string): string => args.get(k) ?? fail(`rd.mts needs ${k}`);
const evalDir = resolve(need('--eval-dir'));
const from = async <T,>(file: string): Promise<T> => (await import(pathToFileURL(join(evalDir, 'src/testset', file)).href)) as T;
const load = await from<typeof Load>('load.ts');
const scorer = await from<typeof Scorer>('score.ts');

const set = load.loadTestSet(resolve(need('--set')));
const floor = load.runFloor(set);
if (floor.kind !== 'ok') fail(`the floor's output could not be aligned on: ${floor.ids.slice(0, 5).join(', ')}`);
const known = new Set(set.nodes.map((n) => n.id));
const view = args.has('--view')
  ? (JSON.parse(readFileSync(need('--view'), 'utf8')) as Record<string, TestNode['spans']>)
  : {};
const viewed = (n: TestNode): TestNode => (view[n.id] === undefined ? n : { ...n, spans: view[n.id] });
const lines = readFileSync(need('--pred'), 'utf8')
  .split('\n')
  .filter((l) => l.trim() !== '' && known.has((JSON.parse(l) as { id: string }).id));
const parsed = load.parsePredictions(lines.join('\n'), set.nodes);
if (parsed.kind !== 'ok') fail(parsed.reason);
const system: Scorer.System = { name: 'pred', withFloor: true, predictions: parsed.predictions };
const all = scorer.thresholds(system); // Infinity first, then falling: hiding only grows along the list
const score = (nodes: TestNode[], t: number): Scorer.Score =>
  scorer.scoreNodes(nodes, scorer.systemHidden(system, floor.hidden, t));
const floorScore = (nodes: TestNode[]): Scorer.Score => score(nodes, Infinity);

// The lowest threshold hiding at most `budget` harmless words of `nodes`; undefined when even the floor hides more.
function operating(nodes: TestNode[], budget: number): number | undefined {
  if (floorScore(nodes).harmlessHidden > budget) return undefined;
  let lo = 0;
  let hi = all.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (score(nodes, all[mid]).harmlessHidden <= budget) lo = mid;
    else hi = mid - 1;
  }
  return all[lo];
}

const values = (s: Scorer.Score): { values: number; leaked: number; wordNames: number; wordNamesLeaked: number } => ({
  values: s.values,
  leaked: s.leaked,
  wordNames: s.wordNames.of,
  wordNamesLeaked: s.wordNames.leaked,
});
function counts(nodes: TestNode[], t: number): object {
  const s = score(nodes, t);
  return {
    ...values(s),
    harmless: s.harmless,
    harmlessHidden: s.harmlessHidden,
    view: values(score(nodes.map(viewed), t)),
  };
}
// JSON has no Infinity: the threshold at which the model hides nothing is the string "Infinity" (Number() reads it).
const exact = (t: number): number | string => (Number.isFinite(t) ? t : 'Infinity');

const base = floorScore(set.nodes);
const budget = args.has('--budget') ? Number(need('--budget')) : base.harmlessHidden + Number(need('--extra'));
if (!Number.isInteger(budget)) fail('--budget and --extra take a whole number of words');
const t = operating(set.nodes, budget);
const out: Record<string, unknown> = {
  floor: counts(set.nodes, Infinity),
  budget,
  matched: t === undefined ? { kind: 'infeasible' } : { kind: 'ok', threshold: exact(t), ...counts(set.nodes, t) },
};
if (args.has('--threshold')) out.fixed = counts(set.nodes, Number(need('--threshold')));
if (loao) {
  const extraShare = Math.max(budget - base.harmlessHidden, 0) / base.harmless;
  const total = { leaked: 0, wordNamesLeaked: 0, harmlessHidden: 0, viewLeaked: 0 };
  const folds: object[] = [];
  let feasible = t !== undefined;
  for (const app of [...new Set(set.nodes.map((n) => n.app))].sort()) {
    if (!feasible) break;
    const others = set.nodes.filter((n) => n.app !== app);
    const mine = set.nodes.filter((n) => n.app === app);
    const f = floorScore(others);
    const foldBudget = f.harmlessHidden + Math.floor(extraShare * f.harmless);
    const ft = operating(others, foldBudget);
    if (ft === undefined) {
      feasible = false;
      break;
    }
    const s = score(mine, ft);
    total.leaked += s.leaked;
    total.wordNamesLeaked += s.wordNames.leaked;
    total.harmlessHidden += s.harmlessHidden;
    total.viewLeaked += score(mine.map(viewed), ft).leaked;
    folds.push({ app, budget: foldBudget, threshold: exact(ft), ...counts(mine, ft) });
  }
  out.loao = feasible
    ? {
        kind: 'ok',
        values: base.values,
        viewValues: score(set.nodes.map(viewed), Infinity).values,
        wordNames: base.wordNames.of,
        harmless: base.harmless,
        ...total,
        folds,
      }
    : { kind: 'infeasible' };
}
console.log(JSON.stringify(out));

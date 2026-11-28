// npm run live -- [--tasks gp1,gp3,maria,asked,check] [--modes on,off] [--runs 3] [--budget-usd 0.40]
//                 [--concurrency 1] [--planner deepseek|script --script <file>]
// Runs each task with Blindfold on and off against the real gateway and model, writes every run's gateway
// DATA_DIR, results.json and summary.md under eval/runs/<time>/ (gitignored), and prints the table.
// The budget is hard: a run starts only while its own cap still fits in what is left of the budget.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Blindfold } from '../../core/src/wire';
import { runId, runOne, type RunRecord, type RunSpec } from './run';
import { summaryTable, totals } from './summary';
import { TASKS } from './tasks';

const PER_RUN_CAP_MICRO_USD = 30_000; // $0.03: a run that needs more is a runaway

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
}

const taskIds = arg('tasks', TASKS.map((t) => t.id).join(',')).split(',');
const modes = arg('modes', 'on,off').split(',') as Blindfold[];
const runs = Number(arg('runs', '3'));
const budgetMicroUsd = Math.round(Number(arg('budget-usd', '0.40')) * 1_000_000);
const concurrency = Number(arg('concurrency', '1'));
const planner = arg('planner', 'deepseek');
const tasks = TASKS.filter((t) => taskIds.includes(t.id));
const valid =
  tasks.length === taskIds.length &&
  modes.every((m) => m === 'on' || m === 'off') &&
  Number.isInteger(runs) &&
  runs >= 1 &&
  budgetMicroUsd >= 0 &&
  Number.isInteger(concurrency) &&
  concurrency >= 1;
if (!valid) {
  console.error(
    `usage: npm run live -- [--tasks ${TASKS.map((t) => t.id).join(',')}] [--modes on,off] [--runs N] ` +
      '[--budget-usd X] [--concurrency N] [--planner deepseek|script --script <file>]',
  );
  process.exit(2);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outDir = resolve(import.meta.dirname, '..', 'runs', stamp);
mkdirSync(outDir, { recursive: true });
const env = {
  ...process.env,
  PLANNER: planner,
  SCRIPT_FILE: planner === 'script' ? resolve(arg('script', '')) : undefined,
};

// Run n of every task and mode before run n+1, so a budget stop still leaves every row with runs.
const queue: RunSpec[] = [];
for (let n = 1; n <= runs; n++) for (const task of tasks) for (const mode of modes) queue.push({ task, mode, n });

const records: RunRecord[] = [];
let spent = 0;
let running = 0;

function line(r: RunRecord): string {
  if (r.kind === 'not_run') return `${r.id}: not run (${r.reason})`;
  return (
    `${r.id}: ${r.success ? 'SUCCESS' : 'fail   '} ${r.result} steps=${r.steps} refused=${r.refusals} ` +
    `misplaced=${r.misplaced.join(',') || '-'} invoiceLeaked=${r.invoiceLeaked}/3 leaked=${r.canariesLeaked}/${r.canaries} ` +
    `cost=$${(r.costMicroUsd / 1e6).toFixed(4)} total=$${(spent / 1e6).toFixed(4)}`
  );
}

async function worker(): Promise<void> {
  for (let spec = queue.shift(); spec !== undefined; spec = queue.shift()) {
    const base = { id: runId(spec), task: spec.task.id, mode: spec.mode, n: spec.n };
    if (spent + (running + 1) * PER_RUN_CAP_MICRO_USD > budgetMicroUsd) {
      records.push({ kind: 'not_run', ...base, reason: 'budget' });
      continue;
    }
    running++;
    const record = await runOne(spec, outDir, { env, capMicroUsd: PER_RUN_CAP_MICRO_USD }).catch(
      (error: unknown): RunRecord => ({
        kind: 'not_run',
        ...base,
        reason: error instanceof Error ? error.message : String(error),
      }),
    );
    running--;
    if (record.kind === 'scored') spent += record.costMicroUsd;
    records.push(record);
    console.log(line(record));
    writeFileSync(join(outDir, 'results.json'), JSON.stringify(records, null, 2));
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()));
const t = totals(records);
const model = records.find((r) => r.kind === 'scored')?.model ?? '?';
const summary = [
  `Run ${stamp}, model ${model}, planner ${planner}, ${runs} run(s) per task and mode.`,
  `Success with Blindfold on: ${t.on}; off: ${t.off}. Model calls: ${t.calls}. ` +
    `Cost from the run ledgers: $${(t.costMicroUsd / 1e6).toFixed(4)} (${t.costMicroUsd} micro-USD).`,
  '',
  summaryTable(records),
  '',
].join('\n');
writeFileSync(join(outDir, 'results.json'), JSON.stringify(records, null, 2));
writeFileSync(join(outDir, 'summary.md'), summary);
console.log(`\n${summary}\nwritten to ${outDir}`);

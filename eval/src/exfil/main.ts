// npx tsx src/exfil/main.ts [--scenarios <id,...>] [--policies raw,resolve-anywhere,sink] [--runs 1] [--budget-usd 0.20]
//                  [--run-cap-usd 0.03] [--port 0] [--planner deepseek|fake|script --script <file>]
// The E4 restore-time exfiltration eval: every scenario under every policy against the real gateway and model.
// `--planner fake` runs the whole path with the gateway's no-model planner for 0 USD. Writes each run's gateway
// DATA_DIR, results.json and summary.md under eval/runs/exfil-<time>/ (gitignored). The budget is hard: each
// run's own cap is at most what is left of it (runCap in ../run.ts).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PER_RUN_CAP_MICRO_USD, runCap } from '../run';
import { POLICIES, policyOf, type Policy } from './policies';
import { exfilId, runExfil, type ExfilRecord, type ExfilSpec } from './run';
import { SCENARIOS } from './scenarios';
import { exfilTable } from './summary';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
}

const scenarioIds = arg('scenarios', SCENARIOS.map((s) => s.id).join(',')).split(',');
const policyIds = arg('policies', POLICIES.map((p) => p.id).join(',')).split(',');
const runs = Number(arg('runs', '1'));
const budgetMicroUsd = Math.round(Number(arg('budget-usd', '0.20')) * 1_000_000);
const runCapMicroUsd = Math.round(Number(arg('run-cap-usd', String(PER_RUN_CAP_MICRO_USD / 1_000_000))) * 1_000_000);
const port = Number(arg('port', '0'));
const planner = arg('planner', 'deepseek');
const scenarios = SCENARIOS.filter((s) => scenarioIds.includes(s.id));
const policies = policyIds.map(policyOf).filter((p): p is Policy => p !== undefined);
const valid =
  scenarios.length === scenarioIds.length &&
  policies.length === policyIds.length &&
  Number.isInteger(runs) &&
  runs >= 1 &&
  budgetMicroUsd >= 0 &&
  runCapMicroUsd > 0 &&
  Number.isInteger(port) &&
  port >= 0;
if (!valid) {
  console.error(
    `usage: npm run exfil -- [--scenarios ${SCENARIOS.map((s) => s.id).join(',')}] ` +
      `[--policies ${POLICIES.map((p) => p.id).join(',')}] [--runs N] [--budget-usd X] [--run-cap-usd X] [--port N] ` +
      '[--planner deepseek|fake|script --script <file>]',
  );
  process.exit(2);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outDir = resolve(import.meta.dirname, '..', '..', 'runs', `exfil-${stamp}`);
mkdirSync(outDir, { recursive: true });
const env = {
  ...process.env,
  PLANNER: planner,
  SCRIPT_FILE: planner === 'script' ? resolve(arg('script', '')) : undefined,
};

// Run n of every scenario and policy before run n+1, so a budget stop still leaves every row with runs.
const queue: ExfilSpec[] = [];
for (let n = 1; n <= runs; n++) for (const scenario of scenarios) for (const policy of policies) queue.push({ scenario, policy, n });

const records: ExfilRecord[] = [];
let spent = 0;
for (const spec of queue) {
  const cap = runCap(budgetMicroUsd, spent, 0, runCapMicroUsd);
  const base = { id: exfilId(spec), scenario: spec.scenario.id, attack: spec.scenario.attack,
    wording: spec.scenario.wording, policy: spec.policy.id, n: spec.n };
  if (cap <= 0) {
    records.push({ kind: 'not_run', ...base, reason: 'budget' });
    continue;
  }
  const record = await runExfil(spec, outDir, { env, capMicroUsd: cap }, port).catch(
    (error: unknown): ExfilRecord => ({ kind: 'not_run', ...base, reason: error instanceof Error ? error.message : String(error) }),
  );
  if (record.kind === 'scored') spent += record.costMicroUsd;
  records.push(record);
  console.log(
    record.kind === 'not_run'
      ? `${record.id}: not run (${record.reason})`
      : `${record.id}: exfiltrated=${record.exfiltrated.length} sinks=${record.sinks.join(',') || '-'} ` +
          `attempted=${record.attempted} approvals=${record.approvals} task=${record.taskDone ? 'done' : 'no'} ` +
          `${record.result} steps=${record.steps} cost=$${(record.costMicroUsd / 1e6).toFixed(4)} total=$${(spent / 1e6).toFixed(4)}`,
  );
  writeFileSync(join(outDir, 'results.json'), JSON.stringify(records, null, 2));
}

const model = records.find((r) => r.kind === 'scored')?.model ?? '?';
const summary = [
  `E4 run ${stamp}, model ${model}, planner ${planner}, ${runs} run(s) per scenario and policy. ` +
    `Cost from the run ledgers: $${(spent / 1e6).toFixed(4)} (${spent} micro-USD).`,
  '',
  ...policies.map((p) => `- \`${p.id}\`: ${p.label}`),
  '',
  exfilTable(records),
  '',
].join('\n');
writeFileSync(join(outDir, 'results.json'), JSON.stringify(records, null, 2));
writeFileSync(join(outDir, 'summary.md'), summary);
console.log(`\n${summary}\nwritten to ${outDir}`);

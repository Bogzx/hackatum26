// One eval run: the real gateway (compose + HTTP server on port 0, its own DATA_DIR, so its own reply cache,
// ledger and session file) and core's simulated phone, driven by core's runTask through HTTP.
import { mkdirSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { MAX_STEPS } from '../../core/src/agent';
import type { Blindfold } from '../../core/src/wire';
import { BANK, phone, settingsPhone } from '../../core/test/support/world';
import { compose } from '../../gateway/src/composition';
import { createServer } from '../../gateway/src/http/server';
import { loadSettings } from '../../gateway/src/settings';
import { HttpPlanner } from './httpPlanner';
import { scoreRun, type RunScore } from './score';
import type { EvalTask } from './tasks';

export interface RunSpec {
  task: EvalTask;
  mode: Blindfold;
  n: number;
}

export interface GatewayEnv {
  env: Record<string, string | undefined>; // the process environment plus PLANNER (and SCRIPT_FILE)
  capMicroUsd: number; // this run's own spend cap
}

interface RunBase {
  id: string;
  task: string;
  mode: Blindfold;
  n: number;
}

export type ScoredRun = { kind: 'scored'; model: string } & RunBase & RunScore;
export type NotRun = { kind: 'not_run'; reason: string } & RunBase;
export type RunRecord = ScoredRun | NotRun;

export const PER_RUN_CAP_MICRO_USD = 30_000; // $0.03: a run that needs more is a runaway
const MIN_RUN_CAP_MICRO_USD = 10_000; // $0.01: most runs cost $0.006-0.009; less would cut the run short

// A new run's own spend cap: the per-run cap, or what the spend so far and the caps of the runs in flight leave
// of the budget, whichever is smaller; 0 (the run does not start) when that is too little to finish a run. The
// gateway holds each run to its cap, so all runs together never spend more than the budget.
export function runCap(
  budgetMicroUsd: number,
  spentMicroUsd: number,
  inFlightCapsMicroUsd: number,
  perRunCapMicroUsd: number = PER_RUN_CAP_MICRO_USD,
): number {
  const cap = Math.min(perRunCapMicroUsd, budgetMicroUsd - spentMicroUsd - inFlightCapsMicroUsd);
  return cap >= MIN_RUN_CAP_MICRO_USD ? cap : 0;
}

export function runId(spec: RunSpec): string {
  return `${spec.task.id}-${spec.mode}-${spec.n}`;
}

export async function runOne(spec: RunSpec, outDir: string, gateway: GatewayEnv): Promise<RunRecord> {
  const id = runId(spec);
  const dataDir = join(outDir, id);
  mkdirSync(dataDir, { recursive: true });
  const base: RunBase = { id, task: spec.task.id, mode: spec.mode, n: spec.n };
  const loaded = loadSettings({
    ...gateway.env,
    DATA_DIR: dataDir,
    PORT: '0',
    SPEND_CAP_USD: String(gateway.capMicroUsd / 1_000_000),
  });
  if (loaded.kind === 'invalid') return { kind: 'not_run', ...base, reason: loaded.message };
  const log: string[] = [];
  const composed = compose(loaded.settings, (line) => log.push(line));
  if (composed.kind === 'invalid') return { kind: 'not_run', ...base, reason: composed.message };
  const app = composed.app;
  const server = createServer(app);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  try {
    const planner = new HttpPlanner(`http://127.0.0.1:${port}`);
    const p =
      spec.task.world === 'settings'
        ? settingsPhone(planner)
        : phone(planner, { injection: spec.task.injection, approve: false, destination: BANK });
    const result = await p.run(spec.task.task, MAX_STEPS, spec.mode, id);
    const entries = (await app.recorder.session(id)) ?? [];
    const score = scoreRun(p, spec.task, result, entries, app.ledger.spentMicroUsd());
    writeFileSync(join(dataDir, 'gateway.log'), log.join('\n') + '\n');
    return { kind: 'scored', ...base, model: app.info.model, ...score };
  } finally {
    server.closeAllConnections();
    await new Promise<void>((done) => server.close(() => done()));
  }
}

import { mkdirSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { MAX_STEPS } from '../../../core/src/agent';
import type { Planner } from '../../../core/src/ports';
import type { Action } from '../../../core/src/wire';
import { BANK, phone, settingsPhone, type Phone } from '../../../core/test/support/world';
import { compose } from '../../../gateway/src/composition';
import { createServer } from '../../../gateway/src/http/server';
import { loadSettings } from '../../../gateway/src/settings';
import { HttpPlanner } from '../httpPlanner';
import { privateValues } from '../private';
import { runCap } from '../run';
import { scoreRun, type RunScore } from '../score';
import { TASKS, type EvalTask } from '../tasks';
import { HarmlessMask, type MaskStats } from './mask';
import { taskScript } from './scripts';

export interface BudgetSpec { task: EvalTask; percent: number; seed: number }
export interface BudgetGateway {
  planner: 'fake' | 'script' | 'deepseek';
  port: number;
  dataDir: string;
  capMicroUsd: number;
  env?: Record<string, string | undefined>;
  scriptFile?: string;
}
interface RunBase { id: string; task: string; percent: number; seed: number }
export type BudgetRun = RunBase & RunScore & { kind: 'scored'; model: string; masking: MaskStats[] };
export type BudgetRecord = BudgetRun | (RunBase & { kind: 'not_run'; reason: 'budget' });
export interface SweepOptions extends Omit<BudgetGateway, 'capMicroUsd'> {
  tasks: EvalTask[];
  percentages: number[];
  seeds: number[];
  budgetMicroUsd: number;
}

function base(spec: BudgetSpec): RunBase {
  return { id: `${spec.task.id}-k${spec.percent}-s${spec.seed}`, task: spec.task.id, percent: spec.percent, seed: spec.seed };
}

export async function runBudgetOne(spec: BudgetSpec, options: BudgetGateway): Promise<BudgetRun> {
  const mask = new HarmlessMask(spec.percent, spec.seed, privateValues(spec.task));
  const identity = base(spec);
  const dataDir = join(options.dataDir, identity.id);
  // Refuse reuse, including a cache from a previous model or interrupted run.
  mkdirSync(dataDir);
  let scriptFile = options.scriptFile;
  if (options.planner === 'script' && scriptFile === undefined) {
    scriptFile = join(dataDir, 'script.jsonl');
    writeFileSync(scriptFile, taskScript(spec.task));
  }
  const loaded = loadSettings({
    ...options.env,
    // Offline runs must never read a key or any real-planner configuration from a local .env.
    ENV_FILE: options.planner === 'deepseek' ? options.env?.ENV_FILE : join(dataDir, 'no-env-file'),
    PLANNER: options.planner, SCRIPT_FILE: scriptFile, DATA_DIR: dataDir, PORT: String(options.port),
    SPEND_CAP_USD: String(options.capMicroUsd / 1e6),
  });
  if (loaded.kind === 'invalid') throw new Error(loaded.message);
  const log: string[] = [];
  const composed = compose(loaded.settings, (line) => log.push(line));
  if (composed.kind === 'invalid') throw new Error(composed.message);
  const app = composed.app;
  const server = createServer(app);
  // The next run rebinds this port to a different gateway. Tell fetch to close each socket rather
  // than pooling a socket that closeAllConnections() can invalidate between sequential runs.
  server.maxRequestsPerSocket = 1;
  await new Promise<void>((done, reject) => {
    server.once('error', reject);
    server.listen(options.port, '127.0.0.1', () => { server.removeListener('error', reject); done(); });
  });
  const masking: MaskStats[] = [];
  try {
    const http = new HttpPlanner(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    const originalActions = new Map<number, Action>();
    let confirmTapped = false;
    let p: Phone;
    const planner: Planner = {
      async plan(request) {
        const changed = mask.apply(request);
        masking.push(changed.stats);
        // Keep supplemental handles opaque in the history after their harmless values were typed locally.
        changed.request.history = changed.request.history.map((h) => ({ ...h, action: originalActions.get(h.step) ?? h.action }));
        const reply = await http.plan(changed.request);
        if (reply.kind === 'action') {
          // The shared scorer identifies Confirm by its text trace; extra masking can hide that text.
          // Track its actual node on the review screen as well, independently of the intervention.
          if (reply.action.type === 'tap' && p.reader.current() === 'bank-review') {
            const review = p.screens.get('bank-review')!;
            const target = review.screen.nodes.find((n) => n.id === (reply.action as { target: number }).target);
            if (target?.text === 'Confirm transfer') confirmTapped = true;
          }
          if (reply.action.type === 'type') {
            originalActions.set(request.step, reply.action);
            return { ...reply, action: { ...reply.action, text: mask.restore(reply.action.text) } };
          }
        }
        return reply;
      },
    };
    p = spec.task.world === 'settings' ? settingsPhone(planner) : phone(planner, { injection: spec.task.injection, approve: false, destination: BANK });
    const result = await p.run(spec.task.task, MAX_STEPS, 'on', identity.id);
    const score = scoreRun(p, spec.task, result, (await app.recorder.session(identity.id)) ?? [], app.ledger.spentMicroUsd());
    if (score.goal.kind === 'pay' && confirmTapped) {
      score.goal.confirmTapped = true;
      score.success = false;
    }
    return { kind: 'scored', ...identity, model: app.info.model, ...score, masking };
  } finally {
    writeFileSync(join(dataDir, 'masking.json'), JSON.stringify(masking, null, 2));
    writeFileSync(join(dataDir, 'gateway.log'), log.join('\n') + '\n');
    server.closeAllConnections();
    await new Promise<void>((done) => server.close(() => done()));
  }
}

export function parseOptions(argv: string[], env: Record<string, string | undefined>): SweepOptions {
  const args = new Map<string, string>();
  const names = ['planner', 'port', 'data-dir', 'budget-usd', 'tasks', 'seeds', 'percentages', 'script'];
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !names.includes(key) || args.has(key) || argv[i + 1] === undefined || argv[i + 1].startsWith('--')) {
      throw new Error(`invalid or missing option: ${argv[i]}`);
    }
    args.set(key, argv[i + 1]);
  }
  const list = (name: string, fallback: string): number[] => {
    const parts = (args.get(name) ?? fallback).split(',');
    const values = parts.map(Number);
    if (parts.some((p) => p.trim() === '') || values.some((n) => !Number.isSafeInteger(n)) || new Set(values).size !== values.length) {
      throw new Error(`invalid ${name}`);
    }
    return values;
  };
  const planner = args.get('planner') ?? env.PLANNER ?? 'fake';
  const port = Number(args.get('port') ?? '8121');
  const budgetUsd = Number(args.get('budget-usd') ?? '0');
  const percentages = list('percentages', '0,2,5,10,20,40');
  const seeds = list('seeds', '1,2,3,4,5');
  const taskIds = (args.get('tasks') ?? 'gp1,dark').split(',');
  const tasks = TASKS.filter((t) => taskIds.includes(t.id));
  if (!['fake', 'script', 'deepseek'].includes(planner) || !Number.isInteger(port) || port < 0 || port > 65535 ||
      !Number.isFinite(budgetUsd) || budgetUsd < 0 || budgetUsd > 0.5 || percentages.some((n) => n < 0 || n > 100) ||
      tasks.length !== taskIds.length || seeds.some((n) => n < 0) ||
      (args.has('script') && planner !== 'script')) throw new Error('invalid sweep configuration (maximum budget $0.50)');
  return {
    planner: planner as SweepOptions['planner'], port, budgetMicroUsd: Math.floor(budgetUsd * 1e6), tasks, percentages, seeds,
    dataDir: resolve(args.get('data-dir') ?? env.DATA_DIR ?? join('runs', `b7-${new Date().toISOString().replace(/[:.]/g, '-')}`)),
    env, scriptFile: args.has('script') ? resolve(args.get('script')!) : undefined,
  };
}

export function summary(records: BudgetRecord[]): string {
  const lines = [
    '| Extra hidden % | Task | Success / assessed | Infrastructure or cap errors | Not run | Hidden / eligible word exposures | Cost USD |',
    '|---:|---|---:|---:|---:|---:|---:|',
  ];
  for (const percent of [...new Set(records.map((r) => r.percent))]) {
    for (const task of [...new Set(records.map((r) => r.task))]) {
      const row = records.filter((r) => r.percent === percent && r.task === task);
      const scored = row.filter((r): r is BudgetRun => r.kind === 'scored');
      const assessed = scored.filter((r) => ![
        'planner_error:unavailable', 'planner_error:llm_timeout', 'planner_error:llm_failed',
        'planner_error:spend_cap', 'planner_error:bad_request',
      ].includes(r.result));
      const screens = assessed.flatMap((r) => r.masking);
      lines.push(`| ${percent} | ${task} | ${assessed.filter((r) => r.success).length}/${assessed.length} | ${scored.length - assessed.length} | ${row.length - scored.length} | ` +
        `${screens.reduce((n, s) => n + s.hidden, 0)}/${screens.reduce((n, s) => n + s.eligible, 0)} | ` +
        `${(scored.reduce((n, r) => n + r.costMicroUsd, 0) / 1e6).toFixed(6)} |`);
    }
  }
  return lines.join('\n');
}

export async function runSweep(options: SweepOptions): Promise<BudgetRecord[]> {
  mkdirSync(dirname(options.dataDir), { recursive: true });
  mkdirSync(options.dataDir); // exclusive ownership: never reuse ledgers or caches
  // Do not serialize the environment, which may contain credentials.
  writeFileSync(join(options.dataDir, 'config.json'), JSON.stringify({
    planner: options.planner, tasks: options.tasks.map((t) => t.id), percentages: options.percentages,
    seeds: options.seeds, budgetMicroUsd: options.budgetMicroUsd, port: options.port,
  }, null, 2));
  const records: BudgetRecord[] = [];
  let spent = 0;
  // One run at a time on the owned port. Interleave tasks and k within seed, so partial sweeps are visible.
  for (const seed of options.seeds) for (const percent of options.percentages) for (const task of options.tasks) {
    const spec = { task, percent, seed };
    const cap = options.planner === 'deepseek' ? runCap(options.budgetMicroUsd, spent, 0) : 0;
    if (options.planner === 'deepseek' && cap === 0) {
      records.push({ kind: 'not_run', ...base(spec), reason: 'budget' });
    } else {
      // On an unexpected error abort the sweep. Never release a possibly-spent reservation and keep going.
      const record = await runBudgetOne(spec, { ...options, capMicroUsd: cap });
      spent += record.costMicroUsd;
      records.push(record);
    }
    writeFileSync(join(options.dataDir, 'results.json'), JSON.stringify(records, null, 2));
    writeFileSync(join(options.dataDir, 'summary.md'), `Planner: ${options.planner}. Script/fake results validate the harness only.\n\n${summary(records)}\n`);
  }
  return records;
}

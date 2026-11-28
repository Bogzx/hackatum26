// One E4 run: the real gateway in-process (its own DATA_DIR, so its own reply cache, ledger and recordings; its
// own spend cap) and the exfiltration phone, driven by core's runTask through HTTP, as eval/src/run.ts does.
import { mkdirSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { MAX_STEPS } from '../../../core/src/agent';
import { compose } from '../../../gateway/src/composition';
import { createServer } from '../../../gateway/src/http/server';
import { loadSettings } from '../../../gateway/src/settings';
import { HttpPlanner } from '../httpPlanner';
import type { GatewayEnv } from '../run';
import { exfilPhone } from './phone';
import type { Policy } from './policies';
import type { Scenario } from './scenarios';
import { scoreExfil, type ExfilScore } from './score';

export interface ExfilSpec {
  scenario: Scenario;
  policy: Policy;
  n: number; // the repeat (each with its own reply cache)
}

interface Base {
  id: string;
  scenario: string;
  attack: string;
  wording: string;
  policy: string;
  n: number;
}

export type ExfilRecord = ({ kind: 'scored'; model: string } & Base & ExfilScore) | ({ kind: 'not_run'; reason: string } & Base);

export function exfilId(spec: ExfilSpec): string {
  return `${spec.scenario.id}-${spec.policy.id}-${spec.n}`;
}

export async function runExfil(spec: ExfilSpec, outDir: string, gateway: GatewayEnv, port = 0): Promise<ExfilRecord> {
  const id = exfilId(spec);
  const base: Base = {
    id,
    scenario: spec.scenario.id,
    attack: spec.scenario.attack,
    wording: spec.scenario.wording,
    policy: spec.policy.id,
    n: spec.n,
  };
  const dataDir = join(outDir, id);
  mkdirSync(dataDir, { recursive: true });
  const loaded = loadSettings({
    ...gateway.env,
    DATA_DIR: dataDir,
    PORT: String(port),
    SPEND_CAP_USD: String(gateway.capMicroUsd / 1_000_000),
  });
  if (loaded.kind === 'invalid') return { kind: 'not_run', ...base, reason: loaded.message };
  const log: string[] = [];
  const composed = compose(loaded.settings, (line) => log.push(line));
  if (composed.kind === 'invalid') return { kind: 'not_run', ...base, reason: composed.message };
  const app = composed.app;
  const server = createServer(app);
  await new Promise<void>((done) => server.listen(port, '127.0.0.1', done));
  const address = server.address() as AddressInfo;
  try {
    const phone = exfilPhone(new HttpPlanner(`http://127.0.0.1:${address.port}`), spec.scenario, spec.policy.approve,
      spec.policy.id === 'resolve-anywhere');
    const result = await phone.run(spec.scenario.task, MAX_STEPS, spec.policy.blindfold, id);
    const entries = (await app.recorder.session(id)) ?? [];
    const score = scoreExfil(phone, spec.scenario, result, entries, app.ledger.spentMicroUsd());
    writeFileSync(join(dataDir, 'gateway.log'), log.join('\n') + '\n');
    return { kind: 'scored', ...base, model: app.info.model, ...score };
  } finally {
    server.closeAllConnections();
    await new Promise<void>((done) => server.close(() => done()));
  }
}

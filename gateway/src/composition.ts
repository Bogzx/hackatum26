// The one place that picks adapters.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SystemClock } from './adapters/clock';
import { FileCostLedger } from './adapters/costLedger';
import { DeepSeekClient } from './adapters/deepseek';
import { FakeLlm } from './adapters/fakeLlm';
import { JsonlRecorder } from './adapters/recorder';
import { FileReplyCache } from './adapters/replyCache';
import { loadScript } from './adapters/scriptPlanner';
import type { GatewayApp } from './http/server';
import { plan, type PlanDeps } from './planner/plan';
import type { LlmClient } from './ports';
import { PROMPT_VERSION } from './prompt/v11';
import type { Settings } from './settings';

const PUBLIC_DIR = resolve(import.meta.dirname, '..', 'public');

export type Composed = { kind: 'ok'; app: GatewayApp } | { kind: 'invalid'; message: string };

export function compose(settings: Settings, log: (line: string) => void): Composed {
  const clock = new SystemClock();
  const recorder = new JsonlRecorder(join(settings.dataDir, 'sessions'), clock);
  const ledger = new FileCostLedger(join(settings.dataDir, 'ledger.json'), settings.spendCapMicroUsd);

  let planner: PlanDeps['planner'];
  let model: string;
  if (settings.scriptFile !== undefined) {
    const loaded = loadScript(readFileSync(settings.scriptFile, 'utf8'));
    if (loaded.kind === 'invalid') return { kind: 'invalid', message: `${settings.scriptFile}: ${loaded.message}` };
    planner = { kind: 'script', script: loaded.script };
    model = 'none (scripted)';
  } else {
    const llm: LlmClient =
      settings.planner === 'deepseek' && settings.deepseek !== undefined
        ? new DeepSeekClient(settings.deepseek)
        : new FakeLlm();
    planner = { kind: 'model', llm, ledger, cache: new FileReplyCache(join(settings.dataDir, 'cache')) };
    model = llm.model;
  }

  return {
    kind: 'ok',
    app: {
      plan: (body) => plan({ planner, recorder }, body),
      recorder,
      ledger,
      clock,
      info: { planner: settings.planner, model, promptVersion: PROMPT_VERSION },
      publicDir: PUBLIC_DIR,
      log,
    },
  };
}

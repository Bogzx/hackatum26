// The one place that picks adapters.
import { join, resolve } from 'node:path';
import { SystemClock } from './adapters/clock';
import { FileCostLedger } from './adapters/costLedger';
import { DeepSeekClient } from './adapters/deepseek';
import { FakeLlm } from './adapters/fakeLlm';
import { JsonlRecorder } from './adapters/recorder';
import { FileReplyCache } from './adapters/replyCache';
import type { GatewayApp } from './http/server';
import { plan } from './planner/plan';
import type { LlmClient } from './ports';
import { PROMPT_VERSION } from './prompt/v1';
import type { Settings } from './settings';

const PUBLIC_DIR = resolve(import.meta.dirname, '..', 'public');

export function compose(settings: Settings, log: (line: string) => void): GatewayApp {
  const clock = new SystemClock();
  const llm: LlmClient =
    settings.planner === 'deepseek' && settings.deepseek !== undefined
      ? new DeepSeekClient(settings.deepseek)
      : new FakeLlm();
  const recorder = new JsonlRecorder(join(settings.dataDir, 'sessions'), clock);
  const ledger = new FileCostLedger(join(settings.dataDir, 'ledger.json'), settings.spendCapMicroUsd);
  const cache = new FileReplyCache(join(settings.dataDir, 'cache'));
  return {
    plan: (body) => plan({ llm, cache, ledger, recorder }, body),
    recorder,
    ledger,
    clock,
    info: { planner: settings.planner, model: llm.model, promptVersion: PROMPT_VERSION },
    publicDir: PUBLIC_DIR,
    log,
  };
}

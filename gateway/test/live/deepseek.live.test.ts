// Opt-in live check (npm run test:live): ONE planning step against the configured DeepSeek model.
// Spend goes into the gateway's real ledger (DATA_DIR/ledger.json), so it counts against the cap.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import type { PlanRequest } from '../../../core/src/wire';
import { SystemClock } from '../../src/adapters/clock';
import { FileCostLedger } from '../../src/adapters/costLedger';
import { DeepSeekClient } from '../../src/adapters/deepseek';
import { MemoryRecorder } from '../../src/adapters/recorder';
import { MemoryReplyCache } from '../../src/adapters/replyCache';
import { plan } from '../../src/planner/plan';
import { loadSettings } from '../../src/settings';

const REQUEST: PlanRequest = {
  protocol: 1,
  sessionId: 'live-check',
  step: 1,
  task: 'open the bank app',
  blindfold: 'on',
  screen: {
    app: 'org.example.launcher',
    nodes: [
      { id: 0, role: 'Grid', text: '', hint: '', bounds: [0, 0, 720, 1280], flags: ['scrollable'], parent: -1 },
      { id: 1, role: 'Text', text: 'Chat', hint: '', bounds: [40, 200, 200, 260], flags: ['clickable'], parent: 0 },
      { id: 2, role: 'Text', text: 'Bank', hint: '', bounds: [260, 200, 420, 260], flags: ['clickable'], parent: 0 },
    ],
  },
  apps: [
    { app: 'org.example.chat', label: 'Chat' },
    { app: 'org.example.bank', label: 'Bank' },
  ],
  history: [],
  handles: [],
};

describe('live DeepSeek', () => {
  it('plans one step with the real model and charges the ledger', async () => {
    const loaded = loadSettings({ ...process.env, PLANNER: 'deepseek' });
    if (loaded.kind !== 'ok') throw new Error(loaded.message);
    const settings = loaded.settings;
    const deepseek = settings.deepseek;
    if (deepseek === undefined) throw new Error('no DeepSeek settings');
    const ledger = new FileCostLedger(join(settings.dataDir, 'ledger.json'), settings.spendCapMicroUsd);
    const before = ledger.spentMicroUsd();
    const recorder = new MemoryRecorder(new SystemClock());
    const llm = new DeepSeekClient(deepseek);
    const outcome = await plan(
      { planner: { kind: 'model', llm, cache: new MemoryReplyCache(), ledger }, recorder },
      { kind: 'ok', bytes: Buffer.from(JSON.stringify(REQUEST)) },
    );
    const provider = recorder.data.get('live-check')?.filter((r) => r.kind === 'provider') ?? [];
    console.log(
      JSON.stringify({
        status: outcome.status,
        response: outcome.body,
        providerResults: provider.map((r) => r.result),
        providerMessages: provider.map((r) => r.message),
        finishReasons: provider.map((r) =>
          (r.exchanges as { responseText: string }[] | undefined)?.map(
            (e) => (JSON.parse(e.responseText) as { choices?: { finish_reason?: string }[] }).choices?.[0]?.finish_reason,
          ),
        ),
        ledgerBeforeMicroUsd: before,
        ledgerAfterMicroUsd: ledger.spentMicroUsd(),
      }),
    );
    expect(outcome.body.kind).toBe('action');
  });
});

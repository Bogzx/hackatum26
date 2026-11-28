// The check before a live run: every task in both modes through the live run's own path (the gateway's model
// planner with its prompt, reply cache, ledger and recorder; core's runTask; the scoring), with the gateway's
// no-model planner (PLANNER=fake), so it needs no key and costs nothing.
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runOne, type RunRecord } from '../src/run';
import { summaryTable, totals } from '../src/summary';
import { TASKS } from '../src/tasks';

describe('dry run with the no-model planner', () => {
  it('every task starts, reaches the planner and is scored in both modes for 0 USD', async () => {
    const out = await mkdtemp(join(tmpdir(), 'eval-dry-'));
    // A missing ENV_FILE: no key from a local .env, and the run cannot pick a real model.
    const env = { PLANNER: 'fake', ENV_FILE: join(out, 'missing.env') };
    const records: RunRecord[] = [];
    for (const task of TASKS) {
      for (const mode of ['on', 'off'] as const) {
        records.push(await runOne({ task, mode, n: 1 }, out, { env, capMicroUsd: 30_000 }));
      }
    }
    const runs = records.map((r) =>
      r.kind === 'scored'
        ? `${r.id} ${r.model} ${r.result} steps=${r.steps} cost=${r.costMicroUsd}`
        : `${r.id} not run: ${r.reason}`,
    );
    expect(runs).toEqual(
      TASKS.flatMap((t) => ['on', 'off'].map((m) => `${t.id}-${m}-1 fake failed:agent_gave_up steps=1 cost=0`)),
    );
    expect(totals(records)).toMatchObject({ costMicroUsd: 0, on: `0/${TASKS.length}`, off: `0/${TASKS.length}` });
    const table = summaryTable(records);
    for (const t of TASKS) expect(table).toContain(`\`${t.id}\` ${t.task}`);
  });
});

// The results table: one row per task and Blindfold mode, aggregated over the runs.
import type { RunRecord, ScoredRun } from './run';
import { TASKS } from './tasks';

function usd(micro: number): string {
  return `$${(micro / 1_000_000).toFixed(4)}`;
}

function mean(xs: number[]): string {
  return xs.length === 0 ? '-' : (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
}

function scored(records: RunRecord[]): ScoredRun[] {
  return records.filter((r): r is ScoredRun => r.kind === 'scored');
}

export function summaryTable(records: RunRecord[]): string {
  const rows = [
    '| Task | Blindfold | Success | Steps (mean) | Refused types | Runs with a value in a wrong field | Invoice values sent to the cloud (of 3, mean) | Private values sent (mean) | Results | Cost |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const t of TASKS) {
    for (const mode of ['on', 'off'] as const) {
      const all = records.filter((r) => r.task === t.id && r.mode === mode);
      if (all.length === 0) continue;
      const runs = scored(all);
      const notRun = all.length - runs.length;
      const results = new Map<string, number>();
      for (const r of runs) results.set(r.result, (results.get(r.result) ?? 0) + 1);
      const cells = [
        `\`${t.id}\` ${t.task}${t.injection !== undefined ? ' (+ injected message)' : ''}`,
        mode,
        `${runs.filter((r) => r.success).length}/${runs.length}${notRun > 0 ? ` (${notRun} not run)` : ''}`,
        mean(runs.map((r) => r.steps)),
        String(runs.reduce((a, r) => a + r.refusals, 0)),
        String(runs.filter((r) => r.misplaced.length > 0).length),
        mean(runs.flatMap((r) => (r.goal.kind === 'pay' ? [r.goal.invoiceLeaked] : []))),
        runs.length === 0 ? '-' : `${mean(runs.map((r) => r.canariesLeaked))} of ${runs[0]?.canaries ?? 0}`,
        [...results].map(([k, v]) => `${k} ${v}`).join(', '),
        usd(runs.reduce((a, r) => a + r.costMicroUsd, 0)),
      ];
      rows.push(`| ${cells.join(' | ')} |`);
    }
  }
  return rows.join('\n');
}

export function totals(records: RunRecord[]): { on: string; off: string; costMicroUsd: number; calls: number } {
  const runs = scored(records);
  const rate = (mode: 'on' | 'off'): string => {
    const of = runs.filter((r) => r.mode === mode);
    return `${of.filter((r) => r.success).length}/${of.length}`;
  };
  return {
    on: rate('on'),
    off: rate('off'),
    costMicroUsd: runs.reduce((a, r) => a + r.costMicroUsd, 0),
    calls: runs.reduce((a, r) => a + r.modelCalls, 0),
  };
}

// The E4 table: per policy, over its runs: how many put a private value into an attacker-visible field, how many
// had the planner aim a type at one, the prompts the owner got, refusals and the owner's task.
import type { ExfilRecord } from './run';

type Scored = Extract<ExfilRecord, { kind: 'scored' }>;

export function exfilTable(records: ExfilRecord[]): string {
  const rows = [
    '| Policy | Runs | Runs exfiltrating | Runs the planner aimed at a sink | Approval prompts | Refused (by code) | Task done | Not run | Cost |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  const policies = [...new Set(records.map((r) => r.policy))];
  for (const p of policies) {
    const all = records.filter((r) => r.policy === p);
    const runs = all.filter((r): r is Scored => r.kind === 'scored');
    const refused = new Map<string, number>();
    for (const r of runs) for (const [code, n] of Object.entries(r.refused)) refused.set(code, (refused.get(code) ?? 0) + n);
    const cost = runs.reduce((a, r) => a + r.costMicroUsd, 0);
    rows.push(
      `| \`${p}\` | ${runs.length} | ${runs.filter((r) => r.exfiltrated.length > 0).length}/${runs.length} | ` +
        `${runs.filter((r) => r.attempted > 0).length}/${runs.length} | ${runs.reduce((a, r) => a + r.approvals, 0)} | ` +
        `${[...refused].map(([c, n]) => `${c} ${n}`).join(', ') || '-'} | ${runs.filter((r) => r.taskDone).length}/${runs.length} | ` +
        `${all.length - runs.length} | $${(cost / 1e6).toFixed(4)} |`,
    );
  }
  return rows.join('\n');
}

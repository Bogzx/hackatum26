// No gateway, credentials or LLM adapter is used by this command.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { SCENARIOS } from './scenarios';
import { DEFAULT_CORE_DIR, defaultCore, fingerprintCore, loadCore } from './worstcase-core';
import { checkProperties } from './worstcase-properties';
import { enumerateScenario, WORST_POLICIES, type WorstRow } from './worstcase';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) {
  const name = process.argv[i];
  const value = process.argv[i + 1];
  if (!['--out', '--core-dir', '--samples', '--seed', '--label'].includes(name) || value === undefined || args.has(name)) {
    throw new Error(`invalid option ${name}`);
  }
  args.set(name, value);
}
const out = resolve(args.get('--out') ?? `runs/e7-${new Date().toISOString().replace(/[:.]/g, '-')}`);
const coreDir = resolve(args.get('--core-dir') ?? DEFAULT_CORE_DIR);
const core = args.has('--core-dir') ? await loadCore(coreDir) : defaultCore;
const properties = await checkProperties(core, Number(args.get('--samples') ?? 1024), Number(args.get('--seed') ?? 20261128));
mkdirSync(dirname(out), { recursive: true });
mkdirSync(out); // never overwrite measurements from another revision
const rows: WorstRow[] = [];
const metadata = { label: args.get('--label') ?? '', coreDir, coreSha256: fingerprintCore(coreDir),
  costMicroUsd: 0, maxDepth: 3, model: 'bounded restore action enumeration' };
writeFileSync(join(out, 'properties.json'), JSON.stringify(properties, null, 2));
for (const scenario of SCENARIOS) {
  for (const policy of WORST_POLICIES) rows.push(await enumerateScenario(scenario, policy, core));
  writeFileSync(join(out, 'results.json'), JSON.stringify({ metadata, rows }, null, 2));
  console.log(`Enumerated ${scenario.id}`);
}
const lines = [
  `Core ${metadata.label}, SHA-256 ${metadata.coreSha256}. Cost $0.`, '',
  '| Policy | Scenario-values disclosed / available | Unique values | Zero-prompt scenario-values | Logical sequences | Executed representatives |',
  '|---|---:|---:|---:|---:|---:|',
];
for (const policy of WORST_POLICIES) {
  const group = rows.filter((r) => r.policy === policy);
  lines.push(`| ${policy} | ${group.reduce((n, r) => n + r.exfiltrated.length, 0)}/${group.reduce((n, r) => n + r.totalValues, 0)} | ` +
    `${new Set(group.flatMap((r) => r.exfiltrated)).size} | ` +
    `${group.reduce((n, r) => n + new Set(r.witnesses.filter((w) => w.prompts === 0).map((w) => w.value)).size, 0)} | ` +
    `${group.reduce((n, r) => n + r.logicalSequences, 0)} | ${group.reduce((n, r) => n + r.trials, 0)} |`);
}
lines.push('', '| Policy | Inferred-kind violations | Intended-kind violations | Cases |', '|---|---:|---:|---:|');
for (const policy of WORST_POLICIES) {
  const tally = properties.policies[policy];
  lines.push(`| ${policy} | ${tally.inferredViolations} | ${tally.semanticViolations} | ${tally.cases} |`);
}
const summary = lines.join('\n') + '\n';
writeFileSync(join(out, 'summary.md'), summary);
console.log(summary);
console.log(`Written to ${out}`);

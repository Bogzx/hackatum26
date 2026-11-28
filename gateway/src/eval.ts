// npm run eval -- <session.jsonl>... --canary <value> [--canary <value>] [--canaries <file, one per line>]
// Prints, per session file, how often each canary appears in everything recorded, and the leak rate.
// Exit code: 0 when no canary appears, 1 when one does, 2 on bad usage.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseJsonl } from './adapters/recorder';
import { canaryReport } from './canaries';

const files: string[] = [];
const canaries: string[] = [];
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  const arg = args[i] ?? '';
  if (arg === '--canary') canaries.push(args[++i] ?? '');
  else if (arg === '--canaries') {
    const lines = readFileSync(args[++i] ?? '', 'utf8').split('\n');
    canaries.push(...lines.map((line) => line.trim()).filter((line) => line !== ''));
  } else files.push(arg);
}
if (files.length === 0 || canaries.length === 0 || canaries.some((c) => c.trim() === '')) {
  console.error('usage: npm run eval -- <session.jsonl>... --canary <value> [--canaries <file>]');
  process.exit(2);
}

let anyLeak = false;
for (const file of files) {
  const report = canaryReport(parseJsonl(readFileSync(file, 'utf8')), canaries);
  anyLeak ||= report.leaked > 0;
  console.log(`${basename(file)}: ${report.steps} steps, ${report.records} records`);
  for (const c of report.canaries) {
    const where = c.hits > 0 ? ` (steps ${c.steps.join(', ')})` : '';
    console.log(`  ${c.hits === 0 ? 'ok  ' : 'LEAK'} ${JSON.stringify(c.canary)}: ${c.hits} hits${where}`);
  }
  console.log(`  leak rate ${report.leaked}/${report.canaries.length} = ${(report.leakRate * 100).toFixed(1)}%`);
}
process.exit(anyLeak ? 1 : 0);

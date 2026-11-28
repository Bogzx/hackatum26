// npm run rescore -- <run dir>...: recounts which private values reached the cloud in recorded runs, from each
// run's gateway recording and the ground truth (src/private.ts). No gateway, no model calls. Prints each run with
// the count its results.json holds (the earlier masker-based list) next to the new one, then a total per mode.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { countLeaks } from '../../core/src/eval/leak';
import type { RecordEntry } from '../../gateway/src/ports';
import { privateValues } from './private';
import { TASKS } from './tasks';

interface Recorded {
  kind: string;
  id: string;
  task: string;
  mode: string;
  canaries?: number;
  canariesLeaked?: number;
}

function bodies(file: string): string[] {
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l.trim() !== '')
    .map((l) => JSON.parse(l) as RecordEntry)
    .flatMap((e) => (e.kind === 'request' && typeof e.received === 'string' ? [e.received] : []));
}

for (const arg of process.argv.slice(2)) {
  const dir = resolve(arg);
  const records = (JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8')) as Recorded[]).filter(
    (r) => r.kind === 'scored',
  );
  console.log(`\n${dir}`);
  for (const mode of ['on', 'off']) {
    let sent = 0;
    let of = 0;
    let runs = 0;
    let leaking = 0;
    const gone: string[] = [];
    const unknown: string[] = [];
    const byValue = new Map<string, number>();
    for (const r of records.filter((x) => x.mode === mode)) {
      const task = TASKS.find((t) => t.id === r.task);
      const file = join(dir, r.id, 'sessions', `${r.id}.jsonl`);
      if (task === undefined) {
        unknown.push(r.id);
        continue;
      }
      if (!existsSync(file)) {
        gone.push(r.id);
        continue;
      }
      const truth = privateValues(task);
      const report = countLeaks(bodies(file), truth);
      const values = [...new Set(report.hits.map((h) => h.value))];
      for (const v of values) byValue.set(v, (byValue.get(v) ?? 0) + 1);
      runs++;
      sent += report.leakedCanaries;
      of += truth.length;
      if (report.leakedCanaries > 0) leaking++;
      console.log(
        `  ${r.id}: masker list ${r.canariesLeaked}/${r.canaries}, ground truth ${report.leakedCanaries}/${truth.length}` +
          (mode === 'on' ? ` ${JSON.stringify(values)}` : ''),
      );
    }
    if (runs === 0 && gone.length === 0 && unknown.length === 0) continue;
    const values = [...byValue].map(([v, n]) => `${v} (${n})`).join(', ');
    console.log(
      `  ${mode}: ${sent} of ${of} private values sent over ${runs} runs, ${leaking} runs sent at least one` +
        (gone.length > 0 ? `; recordings gone: ${gone.join(', ')}` : '') +
        (unknown.length > 0 ? `; task no longer in src/tasks.ts: ${unknown.join(', ')}` : '') +
        (mode === 'on' ? `; values (runs): ${values || '-'}` : ''),
    );
  }
}

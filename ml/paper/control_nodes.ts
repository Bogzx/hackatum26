// The node ids (`<screen>:<node>`) of core's control labels on a set's screens: the nodes whose words the phone
// never sends to the PII detector (core's `controlLabels`), so a baseline's predictions there must not count.
//
//   ml/model/js/node_modules/.bin/tsx ml/paper/control_nodes.ts eval/realdev/screens.jsonl > control.txt
import { readFileSync } from 'node:fs';
import { controlLabels } from '../../core/src/pii-encode';
import { RawScreen } from '../../core/src/result';

const lines = readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => l.trim() !== '');
let n = 0;
for (const line of lines) {
  const s = JSON.parse(line) as { kind?: string; screen: string; raw: RawScreen };
  if (s.kind !== undefined && s.kind !== 'screen') continue;
  for (const id of [...controlLabels(s.raw)].sort((a, b) => a - b)) {
    process.stdout.write(`${s.screen}:${id}\n`);
    n++;
  }
}
process.stderr.write(`control_nodes: ${n} control-label nodes on ${lines.length} lines\n`);

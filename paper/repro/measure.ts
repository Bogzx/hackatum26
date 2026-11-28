// Fixed CPU-only measurements used by check.py. Never accepts a dataset path from NUMBERS.md.
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { controlLabels } from '../../core/src/pii-encode';
import { analyze, loadStudy } from '../../eval/src/keys/analyze';
import { loadTestSet, runFloor } from '../../eval/src/testset/load';
import { scoreNodes } from '../../eval/src/testset/score';
import { floorOf, wordRecords, pools, rates, recurAll } from '../../eval/src/recur/measure';

const root = join(import.meta.dirname, '..', '..');
if (process.argv[2] === 'control') {
  const set = loadTestSet(join(root, 'eval/realdev'));
  const ids = set.screens.flatMap((s) => [...controlLabels(s.raw)].map((id) => `${s.screen}:${id}`));
  const scored = set.nodes.filter((n) => ids.includes(n.id));
  console.log(JSON.stringify({ ids, scored: scored.length, private: scored.filter((n) => n.personal).length }));
} else if (process.argv[2] === 'recur') {
  // Do not import recur/main.ts: its coherent-run section opens private dumps.
  const set = loadTestSet(join(root, 'eval/realdev'));
  const train = readFileSync(join(root, 'eval/train-real/screens.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const records = wordRecords(set, floorOf(set));
  const candidates = records.filter((r) => r.kind === 'cand');
  const history = pools(set.screens, train);
  console.log(JSON.stringify({ candidates: candidates.length,
    harmless: candidates.filter((r) => r.value === '').length,
    private: candidates.filter((r) => r.value !== '').length,
    rates: rates(records, recurAll(records, history.other), 'text') }));
} else if (process.argv[2] === 'keys') {
  console.log(JSON.stringify(analyze(loadStudy(join(root, 'eval')))));
} else if (process.argv[2] === 'realdev' || process.argv[2] === 'devhard') {
  const set = loadTestSet(join(root, 'eval', process.argv[2]));
  const floor = runFloor(set);
  if (floor.kind !== 'ok') throw new Error(`Floor alignment failed: ${floor.ids.join(', ')}`);
  console.log(JSON.stringify({ nodes: set.nodes.length, screens: set.screens.length,
    apps: new Set(set.screens.map((s) => s.raw.app)).size, score: scoreNodes(set.nodes, floor.hidden) }));
} else {
  throw new Error('Unregistered paper measurement');
}

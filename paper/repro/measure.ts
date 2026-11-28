// Fixed CPU-only measurements used by check.py. Never accepts a dataset path from NUMBERS.md.
import { join } from 'node:path';
import { analyze, loadStudy } from '../../eval/src/keys/analyze';
import { loadTestSet, runFloor } from '../../eval/src/testset/load';
import { scoreNodes } from '../../eval/src/testset/score';

const root = join(import.meta.dirname, '..', '..');
if (process.argv[2] === 'keys') {
  console.log(JSON.stringify(analyze(loadStudy(join(root, 'eval')))));
} else if (process.argv[2] === 'realdev' || process.argv[2] === 'devhard') {
  const set = loadTestSet(join(root, 'eval', process.argv[2]));
  const floor = runFloor(set);
  if (floor.kind !== 'ok') throw new Error(`Floor alignment failed: ${floor.ids.join(', ')}`);
  console.log(JSON.stringify({ nodes: set.nodes.length, screens: set.screens.length,
    apps: new Set(set.screens.map((s) => s.raw.app)).size, score: scoreNodes(set.nodes, floor.hidden) }));
} else {
  throw new Error('Only realdev, devhard and keys measurements are registered');
}

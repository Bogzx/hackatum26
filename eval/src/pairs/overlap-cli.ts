// npm run pairs:overlap -- <training file>...: lists the hard set's identifying values each file holds and
// exits 1 when any file holds one (README.md, "Disjointness"). Matching ignores case and JSON escapes, as a
// substring: "Rosa" is found inside "Rosario", so check the hits by hand before dropping examples.
import { readFileSync } from 'node:fs';
import { overlapping } from '../testset/overlap';
import { pairsIdentifying } from './overlap';

const values = pairsIdentifying();
let any = false;
for (const file of process.argv.slice(2)) {
  const found = overlapping(readFileSync(file, 'utf8'), values);
  any ||= found.length > 0;
  const list = found.length > 0 ? `: ${found.join(', ')}` : '';
  console.log(`${file}: ${found.length} of ${values.length} identifying pairs-set values${list}`);
}
process.exit(any ? 1 : 0);

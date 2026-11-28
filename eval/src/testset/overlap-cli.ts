// npm run testset:overlap -- <training file>...: lists the test set's identifying values each file holds and
// exits 1 when any file holds one (README.md, "Disjointness").
import { readFileSync } from 'node:fs';
import { loadTestSet } from './load';
import { identifying, overlapping } from './overlap';

const values = identifying(loadTestSet().nodes.flatMap((n) => n.spans));
let any = false;
for (const file of process.argv.slice(2)) {
  const found = overlapping(readFileSync(file, 'utf8'), values);
  any ||= found.length > 0;
  const list = found.length > 0 ? `: ${found.join(', ')}` : '';
  console.log(`${file}: ${found.length} of ${values.length} identifying test-set values${list}`);
}
process.exit(any ? 1 : 0);

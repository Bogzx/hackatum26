// npm run testset:overlap -- [--dir <set dir>] <training file>...: lists the test set's identifying values each
// file holds and exits 1 when any file holds one (README.md, "Disjointness"). --dir checks another set in this
// format (the dev set: --dir realdev).
import { readFileSync } from 'node:fs';
import { loadTestSet } from './load';
import { identifying, overlapping } from './overlap';

const args = process.argv.slice(2);
const at = args.indexOf('--dir');
const dir = at >= 0 ? args.splice(at, 2)[1] : undefined;
const values = identifying(loadTestSet(dir).nodes.flatMap((n) => n.spans));
let any = false;
for (const file of args) {
  const found = overlapping(readFileSync(file, 'utf8'), values);
  any ||= found.length > 0;
  const list = found.length > 0 ? `: ${found.join(', ')}` : '';
  console.log(`${file}: ${found.length} of ${values.length} identifying test-set values${list}`);
}
process.exit(any ? 1 : 0);

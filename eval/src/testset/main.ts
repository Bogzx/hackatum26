// npm run testset:build: writes eval/testset/nodes.jsonl, screens.jsonl and values.txt from the spec. Only for
// changing the test set before its freeze (README.md); after it, the files stay as committed.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build, serialize, TESTSET_DIR } from './build';
import { liveWordList } from './wordlist';

const result = build(liveWordList());
if (result.kind !== 'ok') {
  for (const err of result.errors) console.error(err);
  process.exit(1);
}
const files = serialize(result.built);
writeFileSync(join(TESTSET_DIR, 'nodes.jsonl'), files.nodes);
writeFileSync(join(TESTSET_DIR, 'screens.jsonl'), files.screens);
writeFileSync(join(TESTSET_DIR, 'values.txt'), files.values);
const m = result.built.meta;
console.log(`${m.screens} screens, ${m.nodes} nodes, ${m.privateValues} private values`);

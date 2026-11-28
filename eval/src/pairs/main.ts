// npm run pairs:build: writes eval/pairs/nodes.jsonl, screens.jsonl and values.txt. Only before the freeze
// (README.md); after it, the files stay as committed.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { liveWordList } from '../testset/wordlist';
import { buildPairs, PAIRS_DIR, serializePairs } from './build';

const result = buildPairs(liveWordList());
if (result.kind !== 'ok') {
  for (const err of result.errors) console.error(err);
  process.exit(1);
}
const files = serializePairs(result.built);
writeFileSync(join(PAIRS_DIR, 'nodes.jsonl'), files.nodes);
writeFileSync(join(PAIRS_DIR, 'screens.jsonl'), files.screens);
writeFileSync(join(PAIRS_DIR, 'values.txt'), files.values);
console.log(`${result.built.meta.pairs} pairs, ${result.built.meta.decisions} decisions, ${result.built.screens.length} screens`);

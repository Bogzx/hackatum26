// npm run realdev:build: writes eval/train-real/screens.jsonl from the spec (src/realdev). The test suite checks
// the committed files are exactly what the spec builds.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildScreens } from '../testset/build';
import { TRAIN_REAL_DIR, TRAIN_REAL_SET } from './sets';

const train = buildScreens(TRAIN_REAL_SET);
if (train.kind !== 'ok') {
  for (const err of train.errors) console.error(err);
  process.exit(1);
}
writeFileSync(join(TRAIN_REAL_DIR, 'screens.jsonl'), train.screens.map((s) => JSON.stringify(s)).join('\n') + '\n');
console.log(`train-real: ${train.screens.length} screens`);

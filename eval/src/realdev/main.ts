// npm run realdev:build: writes eval/realdev/{nodes,screens}.jsonl and values.txt, and eval/train-real/ and
// eval/train-mate/screens.jsonl,
// from the specs (src/realdev). The test suite checks the committed files are exactly what the specs build.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build, buildScreens, serialize } from '../testset/build';
import { liveWordList } from '../testset/wordlist';
import { REALDEV_DIR, REALDEV_SET, TRAIN_MATE_DIR, TRAIN_MATE_SET, TRAIN_REAL_DIR, TRAIN_REAL_SET } from './sets';

const dev = build(liveWordList(), REALDEV_SET);
if (dev.kind !== 'ok') {
  for (const err of dev.errors) console.error(err);
  process.exit(1);
}
const files = serialize(dev.built);
writeFileSync(join(REALDEV_DIR, 'nodes.jsonl'), files.nodes);
writeFileSync(join(REALDEV_DIR, 'screens.jsonl'), files.screens);
writeFileSync(join(REALDEV_DIR, 'values.txt'), files.values);
const m = dev.built.meta;
console.log(`realdev: ${m.screens} screens, ${m.nodes} nodes, ${m.privateValues} private values`);

const train = buildScreens(TRAIN_REAL_SET);
if (train.kind !== 'ok') {
  for (const err of train.errors) console.error(err);
  process.exit(1);
}
writeFileSync(join(TRAIN_REAL_DIR, 'screens.jsonl'), train.screens.map((s) => JSON.stringify(s)).join('\n') + '\n');
console.log(`train-real: ${train.screens.length} screens`);

const mate = buildScreens(TRAIN_MATE_SET);
if (mate.kind !== 'ok') {
  for (const err of mate.errors) console.error(err);
  process.exit(1);
}
writeFileSync(join(TRAIN_MATE_DIR, 'screens.jsonl'), mate.screens.map((s) => JSON.stringify(s)).join('\n') + '\n');
console.log(`train-mate: ${mate.screens.length} screens`);

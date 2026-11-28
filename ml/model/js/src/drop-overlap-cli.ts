// Drops every training screen that holds an identifying value of the frozen test set, the pairs set or the realdev
// dev set (eval/testset/README.md, "Disjointness":
// "Drop those training examples"). Uses masker's own overlap check per line; this file never reads the test
// set itself. tsx src/drop-overlap-cli.ts <in.jsonl> <out.jsonl>

import { createReadStream, createWriteStream } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { TESTSET_DIR } from '../../../../eval/src/testset/build';
import { loadTestSet } from '../../../../eval/src/testset/load';
import { pairsIdentifying } from '../../../../eval/src/pairs/overlap';
import { identifying, overlapping } from '../../../../eval/src/testset/overlap';

async function main(input: string, output: string): Promise<void> {
  const realdev = loadTestSet(join(TESTSET_DIR, '..', 'realdev'));
  const values = identifying(loadTestSet().nodes.flatMap((n) => n.spans))
    .concat(pairsIdentifying())
    .concat(identifying(realdev.nodes.flatMap((n) => n.spans)));
  const out = createWriteStream(output);
  let kept = 0;
  let dropped = 0;
  for await (const line of createInterface({ input: createReadStream(input), crlfDelay: Infinity })) {
    if (line.trim().length === 0) {
      continue;
    }
    if (overlapping(line, values).length > 0) {
      dropped++;
      continue;
    }
    kept++;
    if (!out.write(line + '\n')) {
      await new Promise<void>((resolve) => out.once('drain', () => resolve()));
    }
  }
  await new Promise<void>((resolve) => out.end(() => resolve()));
  process.stdout.write(`${input}: kept ${kept}, dropped ${dropped} screens\n`);
}

void main(process.argv[2], process.argv[3]);

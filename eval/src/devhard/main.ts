// From eval/: npx tsx src/devhard/main.ts [--variants 20] [--seed 20261128]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { buildDevhard, readSource, serializeDevhard } from './build';

const args = parseArgs({ options: { variants: { type: 'string', default: '20' }, seed: { type: 'string', default: '20261128' } } });
const evalDir = join(import.meta.dirname, '..', '..');
const built = buildDevhard(readSource(join(evalDir, 'realdev')), { variants: Number(args.values.variants), seed: Number(args.values.seed) });
const files = serializeDevhard(built);
mkdirSync(join(evalDir, 'devhard'), { recursive: true });
for (const [file, contents] of Object.entries(files)) {
  writeFileSync(join(evalDir, 'devhard', `${file}.${file === 'values' ? 'txt' : 'jsonl'}`), contents);
}
console.log(JSON.stringify(built.meta));

// Checks grams.ts against bx.py's buckets (grams-golden.json): `npx tsx grams-check.ts` from ml/model/js's packages.
import { readFileSync } from 'node:fs';
import { keyGrams } from './grams';

interface Case {
  key: string;
  prefix: string;
  grams: number[];
}

const golden = JSON.parse(readFileSync(new URL('./grams-golden.json', import.meta.url), 'utf-8')) as {
  buckets: number;
  cases: Case[];
};
let bad = 0;
for (const c of golden.cases) {
  const k = keyGrams(c.key, golden.buckets);
  if (k.prefix !== c.prefix || k.grams.join(',') !== c.grams.join(',')) {
    bad++;
    if (bad <= 5) {
      process.stdout.write(`mismatch ${JSON.stringify(c.key)}: ${k.prefix} ${k.grams.join(',')}\n`);
    }
  }
}
process.stdout.write(`${golden.cases.length} keys, ${bad} mismatches\n`);
process.exit(bad === 0 ? 0 : 1);

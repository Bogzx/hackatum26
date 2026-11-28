// From eval/: npx tsx src/people/main.ts [dir ...]   (default: realdev). Prints the lexicon study per folder and
// the masker's time per screen for lexicons of 0 to 2000 names.
import { join } from 'node:path';
import { hiddenWith, load, study } from './analyze';

const dirs = process.argv.slice(2);
const evalDir = join(import.meta.dirname, '..', '..');
for (const dir of dirs.length > 0 ? dirs : [join(evalDir, 'realdev')]) {
  const set = load(dir);
  const s = study(set);
  console.log(`\n## ${dir}: ${set.nodes.length} nodes on ${set.screens.length} screens`);
  console.log('floor leaks by where the phone could know them from:', JSON.stringify(s.leakSources));
  console.log('| system | values leaked | harmless hidden |');
  console.log('|---|---|---|');
  for (const r of s.rows) console.log(`| ${r.system} | ${r.leaked}/${r.values} | ${r.harmlessHidden}/${r.harmless} |`);
  for (const r of s.rows.slice(0, 4)) {
    if (r.leaks.length <= 12) console.log(`${r.system} leaks: ${r.leaks.join('; ')}`);
  }
}

// Time: realdev's 33 screens, masked with a vault holding n two-word names, best of 5 passes.
const screens = load(join(evalDir, 'realdev')).screens;
console.log('\n| lexicon names | ms per screen (best of 5) |');
console.log('|---|---|');
for (const n of [0, 100, 500, 2000]) {
  const names = Array.from({ length: n }, (_, i) => `Given${i} Family${i}`);
  let best = Infinity;
  for (let pass = 0; pass < 5; pass++) {
    const t0 = performance.now();
    for (const s of screens) hiddenWith(s.raw, names);
    best = Math.min(best, (performance.now() - t0) / screens.length);
  }
  console.log(`| ${n} | ${best.toFixed(2)} |`);
}

// From eval/: npx tsx src/fieldread/main.ts [dir ...]   (default: realdev). Prints each rule alone and together
// against the floor, the harmless words each rule adds, and leave-one-app-out over all 16 rule subsets.
import { join } from 'node:path';
import { words } from '../testset/score';
import { hiddenSet, load, loao, nameOf, RULES, scoreVariant, variants } from './analyze';
import type { Hidden } from '../testset/score';

const dirs = process.argv.slice(2);
for (const dir of dirs.length > 0 ? dirs : [join(import.meta.dirname, '..', '..', 'realdev')]) {
  const set = load(dir);
  const hidden = new Map<string, Hidden>();
  for (const v of variants()) hidden.set(nameOf(v), hiddenSet(set, v));
  const floor = hidden.get('floor') as Hidden;
  console.log(`\n## ${dir}: ${set.nodes.length} nodes on ${set.screens.length} screens`);
  console.log('| rules | values leaked | word-names leaked | harmless hidden |');
  console.log('|---|---|---|---|');
  const shown = ['floor', ...RULES, nameOf(RULES)];
  for (const name of shown) {
    const s = scoreVariant(set.nodes, hidden.get(name) as Hidden);
    console.log(`| ${name} | ${s.leaked}/${s.values} | ${s.wordNames.leaked}/${s.wordNames.of} | ` +
      `${s.harmlessHidden}/${s.harmless} |`);
  }
  for (const rule of RULES) {
    const h = hidden.get(rule) as Hidden;
    const extra = new Map<string, number>();
    for (const n of set.nodes) {
      const a = h(n);
      const b = floor(n);
      for (const [x, y] of words(n.text)) {
        if (n.spans.some((g) => x < g.end && y > g.start)) continue;
        if (a.slice(x, y).some(Boolean) && !b.slice(x, y).some(Boolean)) {
          const key = `"${n.text.slice(x, y)}" in "${n.text.slice(0, 40)}"`;
          extra.set(key, (extra.get(key) ?? 0) + 1);
        }
      }
    }
    if (extra.size > 0) console.log(`${rule} hides: ${[...extra].slice(0, 12).map(([k, c]) => `${k} x${c}`).join('; ')}`);
  }
  const folds = loao(set.nodes, hidden);
  const sum = (f: (x: (typeof folds)[number]) => number) => folds.reduce((a, x) => a + f(x), 0);
  console.log('\nleave-one-app-out (chosen on the other apps at zero extra harmless words):');
  console.log('| held-out app | chosen | floor leaked | leaked | extra harmless |');
  console.log('|---|---|---|---|---|');
  for (const f of folds) {
    console.log(`| ${f.app} | ${f.chosen} | ${f.floorLeaked}/${f.values} | ${f.leaked}/${f.values} | ${f.extraHarmless} |`);
  }
  console.log(`| total | | ${sum((f) => f.floorLeaked)} | ${sum((f) => f.leaked)} | ${sum((f) => f.extraHarmless)} |`);
}

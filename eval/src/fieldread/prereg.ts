// The pre-registered candidate (PREREG.md): floor + people lexicon + form + clickable-prose, scored on one set.
// From eval/: npx tsx src/fieldread/prereg.ts --dir <set dir> [--leaks]
import { hiddenSet, load, type Rule } from './analyze';
import { autoLexicon } from './people';
import { scoreNodes, type Score } from '../testset/score';
import type { TestSet } from '../testset/load';

export const CANDIDATE_RULES: Rule[] = ['form', 'clickable-prose'];

export function scoreCandidate(set: TestSet): { floor: Score; candidate: Score } {
  const lex = autoLexicon(set);
  return {
    floor: scoreNodes(set.nodes, hiddenSet(set, [])),
    candidate: scoreNodes(set.nodes, hiddenSet(set, CANDIDATE_RULES, (s) => lex.get(s) ?? [])),
  };
}

function main(argv: string[]): void {
  const at = argv.indexOf('--dir');
  if (at < 0 || argv[at + 1] === undefined) {
    console.error('usage: prereg.ts --dir <set dir> [--leaks]');
    process.exit(2);
  }
  const set = load(argv[at + 1]);
  const r = scoreCandidate(set);
  console.log(`set: ${argv[at + 1]}: ${set.nodes.length} nodes on ${set.screens.length} screens`);
  console.log('system | values leaked | word-names leaked | harmless hidden | rate');
  for (const [name, s] of [['floor', r.floor], ['floor+B9+B10', r.candidate]] as [string, Score][]) {
    const rate = ((100 * s.harmlessHidden) / Math.max(1, s.harmless)).toFixed(1);
    console.log(`${name} | ${s.leaked}/${s.values} | ${s.wordNames.leaked}/${s.wordNames.of} | ` +
      `${s.harmlessHidden}/${s.harmless} | ${rate}%`);
    if (argv.indexOf('--leaks') >= 0) console.log(`  leaks: ${s.leaks.map((l) => `${l.type} "${l.value}" (${l.id})`).join('; ')}`);
  }
}

if (process.argv[1] !== undefined && process.argv[1].endsWith('prereg.ts')) main(process.argv.slice(2));

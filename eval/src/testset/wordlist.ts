// Whether every word of a value is on the masker's common-word list (the gold span's `onWordList`). It is a fact
// recorded at the freeze: the builders take it as a parameter, so a frozen set never changes with today's list.
import { defaultWords } from '../../../core/src/masker';
import { words } from './score';

export type OnWordList = (value: string) => boolean;

// Today's list, for building a set before its freeze.
export function liveWordList(): OnWordList {
  const common = defaultWords();
  return (v) => words(v).every(([a, b]) => common.has(v.slice(a, b)));
}

// The flags a frozen nodes.jsonl recorded, for checking the frozen files against their builder.
export function frozenWordList(nodesJsonl: string): OnWordList {
  const flags = new Map<string, boolean>();
  for (const line of nodesJsonl.split('\n')) {
    if (line.trim() === '') continue;
    const rec = JSON.parse(line) as { kind: string; spans?: { value: string; onWordList: boolean }[] };
    for (const s of rec.kind === 'node' ? (rec.spans ?? []) : []) flags.set(s.value, s.onWordList);
  }
  return (v) => {
    const f = flags.get(v);
    if (f === undefined) throw new Error(`"${v}" is not a value of the frozen set`);
    return f;
  };
}

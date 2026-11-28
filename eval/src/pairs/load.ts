// Reads the frozen pairs set, for the floor and the scorer.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type PairNode, type PairScreen, PAIRS_DIR } from './build';

function jsonl<T>(text: string): T[] {
  return text
    .split('\n')
    .filter((l) => l.trim() !== '')
    .map((l) => JSON.parse(l) as T);
}

export interface PairsSet {
  nodes: PairNode[];
  screens: PairScreen[];
}

export function loadPairs(dir: string = PAIRS_DIR): PairsSet {
  const nodes = jsonl<{ kind: string }>(readFileSync(join(dir, 'nodes.jsonl'), 'utf8')).filter(
    (x): x is PairNode => x.kind === 'node',
  );
  return { nodes, screens: jsonl<PairScreen>(readFileSync(join(dir, 'screens.jsonl'), 'utf8')) };
}

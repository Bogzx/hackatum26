// The PII detector's candidates on the frozen test set, with the ids the phone would feed the model: core's own
// candidateSet + encodeCandidate (the encoder core ships, so a model is scored on exactly what the phone sends).
// One JSON line per candidate in a scored node: {"id": "<screen>:<node>", "start", "end" (code points), "ids"}.
//
//   cd eval && npx tsx ../scripts/ml/frozen_candidates.ts > candidates.jsonl
import { readFileSync } from 'node:fs';
import { defaultWords } from '../../core/src/masker';
import { candidateSet, encodeCandidate, ENCODER_NAME, VOCAB } from '../../core/src/pii-encode';

const TESTSET = new URL('../../eval/testset/', import.meta.url);

function jsonLines(name: string): Record<string, unknown>[] {
  const lines = readFileSync(new URL(name, TESTSET), 'utf8').split('\n');
  return lines.filter((l) => l.trim() !== '').map((l) => JSON.parse(l));
}

const scored = new Set(jsonLines('nodes.jsonl').filter((n) => n.kind === 'node').map((n) => n.id as string));
const words = defaultWords();
let count = 0;
let skipped = 0;
for (const s of jsonLines('screens.jsonl')) {
  if (s.kind !== 'screen') continue;
  const set = candidateSet(s.raw as Parameters<typeof candidateSet>[0], words);
  set.candidates.forEach((c, i) => {
    const id = `${s.screen}:${set.nodes[i]}`;
    const e = encodeCandidate(c, words, VOCAB);
    if (!scored.has(id) || e.kind !== 'ok') {
      skipped++;
      return;
    }
    // The scorer counts offsets in code points; candidates count UTF-16 units.
    const start = Array.from(c.nodeText.slice(0, c.start)).length;
    const end = start + Array.from(c.text).length;
    console.log(JSON.stringify({ id, start, end, ids: e.ids }));
    count++;
  });
}
console.error(`frozen_candidates: ${ENCODER_NAME}, ${count} candidates in scored nodes (${skipped} outside them)`);

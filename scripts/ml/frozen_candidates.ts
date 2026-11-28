// The PII detector's candidates on the frozen test set, with the ids the phone would feed the model: core's own
// candidateSet + encodeCandidate (the encoder core ships, so a model is scored on exactly what the phone sends).
// Control labels (core's controlLabels) are left out, as the phone never asks the detector about them.
// One JSON line per candidate in a scored node: {"id": "<screen>:<node>", "start", "end" (code points), "ids"}.
//
//   cd eval && npx tsx ../scripts/ml/frozen_candidates.ts [<set dir>] > candidates.jsonl
// <set dir> defaults to eval/testset; any set in its format works (eval/realdev).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CommonWords, defaultWords } from '../../core/src/masker';
import { candidateSet, controlLabels, encodeCandidate, ENCODER_NAME, VOCAB } from '../../core/src/pii-encode';
import { RawScreen } from '../../core/src/result';

export interface FrozenCandidate {
  id: string;
  start: number;
  end: number;
  ids: number[];
}

export interface FrozenScreen {
  screen: string;
  raw: RawScreen;
}

// The candidates the phone sends to the detector for these screens, in the scored nodes only.
export function frozenCandidates(
  screens: FrozenScreen[],
  scored: Set<string>,
  words: CommonWords,
): { lines: FrozenCandidate[]; skipped: number } {
  const lines: FrozenCandidate[] = [];
  let skipped = 0;
  for (const s of screens) {
    const set = candidateSet(s.raw, words);
    const labels = controlLabels(s.raw);
    set.candidates.forEach((c, i) => {
      const id = `${s.screen}:${set.nodes[i]}`;
      const e = encodeCandidate(c, words, VOCAB);
      if (!scored.has(id) || labels.has(set.nodes[i]) || e.kind !== 'ok') {
        skipped++;
        return;
      }
      // The scorer counts offsets in code points; candidates count UTF-16 units.
      const start = Array.from(c.nodeText.slice(0, c.start)).length;
      const end = start + Array.from(c.text).length;
      lines.push({ id, start, end, ids: e.ids });
    });
  }
  return { lines, skipped };
}

function jsonLines(path: string): Record<string, unknown>[] {
  const lines = readFileSync(path, 'utf8').split('\n');
  return lines.filter((l) => l.trim() !== '').map((l) => JSON.parse(l));
}

function main(dir: string): void {
  const scored = new Set(
    jsonLines(resolve(dir, 'nodes.jsonl'))
      .filter((n) => n.kind === 'node')
      .map((n) => n.id as string),
  );
  const screens = jsonLines(resolve(dir, 'screens.jsonl'))
    .filter((s) => s.kind === 'screen')
    .map((s) => ({ screen: s.screen as string, raw: s.raw as RawScreen }));
  const { lines, skipped } = frozenCandidates(screens, scored, defaultWords());
  for (const l of lines) {
    console.log(JSON.stringify(l));
  }
  console.error(
    `frozen_candidates: ${ENCODER_NAME}, ${lines.length} candidates in scored nodes (${skipped} outside them or control labels)`,
  );
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv[2] ?? new URL('../../eval/testset/', import.meta.url).pathname);
}

// The clock-time cut of a DATE value: every clock time by core's own rule (core/src/masker.ts clockTimes, what the
// floor leaves readable), with an AM/PM word after it, the glue next to it ("um", "at", ", ") and a lone day word
// ("Today") come out; what is left is the value's date part. The same cut as ml-model's relabel.py, so a DATE
// value whose cut is empty is a clock time only in both.
import { clockTimes } from '../../../core/src/masker';

const MERIDIEM = /^\s[AaPp]\.?[Mm]\.?(?![\p{L}\p{N}_])/u;
const DAY_WORDS = new Set(['today', 'yesterday', 'tomorrow', 'tonight', 'now', 'heute', 'gestern', 'morgen', 'jetzt',
  'dziś', 'dzisiaj', 'wczoraj', 'jutro', 'teraz']);
const GLUE_WORDS = 'at|um|o|godz\\.?|gegen|ab|from|von|bis|to|until';
const GLUE = new RegExp(`^[\\s,·\\-–—|/]*(?:(?:${GLUE_WORDS})\\b[\\s,]*)?$`, 'i');
const EDGES = /^[\s,·\-–—|/]+|[\s,·\-–—|/]+$/g;
const TRAILING_GLUE = new RegExp(`(?:^|\\s)(${GLUE_WORDS})$`, 'i');
const ALNUM = /[\p{L}\p{N}]/u;

// The [start, end) parts of text[start, end) left once every clock time and its glue are taken out.
export function clockFree(text: string, start: number, end: number): [number, number][] {
  const cuts = clockTimes(text)
    .filter(([a, b]) => a >= start && b <= end)
    .map(([a, b]): [number, number] => [a, Math.min(end, b + (MERIDIEM.exec(text.slice(b, end))?.[0].length ?? 0))]);
  if (cuts.length === 0) return [[start, end]];
  const out: [number, number][] = [];
  let at = start;
  for (const [a, b] of [...cuts, [end, end] as [number, number]]) {
    let piece = text.slice(at, a);
    for (;;) {
      let stripped = piece.replace(EDGES, '');
      const m = TRAILING_GLUE.exec(stripped);
      if (m !== null) stripped = stripped.slice(0, m.index);
      if (stripped === piece) break;
      piece = stripped;
    }
    if (piece !== '' && !GLUE.test(piece) && ALNUM.test(piece) && !DAY_WORDS.has(piece.toLowerCase())) {
      const from = at + text.slice(at, a).indexOf(piece);
      out.push([from, from + piece.length]);
    }
    at = b;
  }
  return out;
}

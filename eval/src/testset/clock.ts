// The clock-time cut of a DATE value, the same rule as ml-model's relabel.py (ml/model/py/relabel.py): every clock
// time ("13:38", "2:30 PM"), the glue next to it ("um", "at", ", ") and a lone day word ("Today") come out; what
// is left is the value's date part. Core keeps clock times readable and dates masked (core/src/masker.ts
// clockEnd), so a DATE value whose cut is empty is a clock time only.

// relabel.py's TIME, with Python's Unicode \b and \w spelled out (JS's \b is ASCII-only).
const W = '[\\p{L}\\p{N}_]';
const TIME = new RegExp(`(?<!${W})[0-2]?[0-9]:[0-5][0-9](?::[0-5][0-9])?(?!${W})(?:\\s?(?:[AaPp]\\.?[Mm]\\.?)(?!${W}))?`, 'gu');
const DAY_WORDS = new Set(['today', 'yesterday', 'tomorrow', 'tonight', 'now', 'heute', 'gestern', 'morgen', 'jetzt',
  'dziś', 'dzisiaj', 'wczoraj', 'jutro', 'teraz']);
const GLUE_WORDS = 'at|um|o|godz\\.?|gegen|ab|from|von|bis|to|until';
const GLUE = new RegExp(`^[\\s,·\\-–—|/]*(?:(?:${GLUE_WORDS})\\b[\\s,]*)?$`, 'i');
const EDGES = /^[\s,·\-–—|/]+|[\s,·\-–—|/]+$/g;
const TRAILING_GLUE = new RegExp(`(?:^|\\s)(${GLUE_WORDS})$`, 'i');
const ALNUM = /[\p{L}\p{N}]/u;

// The [start, end) parts of text[start, end) left once every clock time and its glue are taken out.
export function clockFree(text: string, start: number, end: number): [number, number][] {
  const value = text.slice(start, end);
  const cuts = [...value.matchAll(TIME)].map((m): [number, number] => [start + m.index, start + m.index + m[0].length]);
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

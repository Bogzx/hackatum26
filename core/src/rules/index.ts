// Runs every rule over a text and keeps non-overlapping spans. On overlap the earlier rule in PRIORITY wins,
// then the longer span.

import { findCards } from './card';
import { findIbans } from './iban';
import { findAmounts, findDates, findDigitRuns, findEmails, findPhones, findUrls } from './patterns';
import { Span } from './span';

export { isValidIban, ibanCountry, compactIban } from './iban';
export { luhnValid } from './card';

export function findSpans(text: string): Span[] {
  const groups: Span[][] = [
    findEmails(text),
    findUrls(text),
    findIbans(text),
    findCards(text),
    findAmounts(text),
    findDates(text),
    findPhones(text),
    findDigitRuns(text),
  ];
  const chosen: Span[] = [];
  for (const group of groups) {
    const sorted = group.slice().sort((a: Span, b: Span) => (b.end - b.start) - (a.end - a.start));
    for (const s of sorted) {
      if (!overlapsAny(s, chosen)) {
        chosen.push(s);
      }
    }
  }
  return chosen.sort((a: Span, b: Span) => a.start - b.start);
}

function overlapsAny(s: Span, chosen: Span[]): boolean {
  for (const c of chosen) {
    if (s.start < c.end && c.start < s.end) {
      return true;
    }
  }
  return false;
}

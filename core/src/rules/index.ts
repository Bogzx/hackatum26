// Runs every rule over a text and keeps non-overlapping spans. On overlap the earlier rule in PRIORITY wins,
// then the longer span, with two exceptions so nothing private falls through to the word filter: a URL takes
// the place of the spans it contains (an email in its query), and a digit run keeps the part no span covers.

import { findAddresses } from './address';
import { findCards } from './card';
import { findIbans } from './iban';
import { findAmounts, findCodes, findDates, findDigitRuns, findEmails, findPhones, findUrls } from './patterns';
import { span, Span } from './span';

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
    findAddresses(text),
    findCodes(text),
    findDigitRuns(text),
  ];
  const chosen: Span[] = [];
  for (const group of groups) {
    const sorted = group.slice().sort((a: Span, b: Span) => (b.end - b.start) - (a.end - a.start));
    for (const s of sorted) {
      const hit = overlapping(s, chosen);
      if (hit.length === 0) {
        chosen.push(s);
      } else if (s.type === 'URL' && containsAll(s, hit)) {
        for (const c of hit) {
          chosen.splice(chosen.indexOf(c), 1);
        }
        chosen.push(s);
      } else if (s.type === 'NUM') {
        for (const part of uncovered(s, hit, text)) {
          chosen.push(part);
        }
      }
    }
  }
  return chosen.sort((a: Span, b: Span) => a.start - b.start);
}

function overlapping(s: Span, chosen: Span[]): Span[] {
  return chosen.filter((c: Span) => s.start < c.end && c.start < s.end);
}

function containsAll(s: Span, inner: Span[]): boolean {
  for (const c of inner) {
    if (c.start < s.start || c.end > s.end) {
      return false;
    }
  }
  return true;
}

// The pieces of s outside the given spans.
function uncovered(s: Span, cover: Span[], text: string): Span[] {
  const out: Span[] = [];
  let pos = s.start;
  for (const c of cover.slice().sort((a: Span, b: Span) => a.start - b.start)) {
    if (c.start > pos) {
      out.push(span(pos, c.start, s.type, text));
    }
    pos = Math.max(pos, c.end);
  }
  if (pos < s.end) {
    out.push(span(pos, s.end, s.type, text));
  }
  return out;
}

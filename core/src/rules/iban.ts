// IBAN: two letters, two check digits, a country-specific length, mod-97 check (ISO 13616).

import { isLetter, matchAll, Span, span } from './span';

// Quoted keys: ArkTS accepts a Record literal only with string-literal keys.
const LENGTHS: Record<string, number> = {
  'AD': 24, 'AE': 23, 'AL': 28, 'AT': 20, 'AZ': 28, 'BA': 20, 'BE': 16, 'BG': 22, 'BH': 22, 'BR': 29, 'CH': 21, 'CR': 22, 'CY': 28,
  'CZ': 24, 'DE': 22, 'DK': 18, 'DO': 28, 'EE': 20, 'EG': 29, 'ES': 24, 'FI': 18, 'FO': 18, 'FR': 27, 'GB': 22, 'GE': 22, 'GI': 23,
  'GL': 18, 'GR': 27, 'GT': 28, 'HR': 21, 'HU': 28, 'IE': 22, 'IL': 23, 'IS': 26, 'IT': 27, 'JO': 30, 'KW': 30, 'KZ': 20, 'LB': 28,
  'LC': 32, 'LI': 21, 'LT': 20, 'LU': 20, 'LV': 21, 'MC': 27, 'MD': 24, 'ME': 22, 'MK': 19, 'MR': 27, 'MT': 31, 'MU': 30, 'NL': 18,
  'NO': 15, 'PK': 24, 'PL': 28, 'PS': 29, 'PT': 25, 'QA': 29, 'RO': 24, 'RS': 22, 'SA': 24, 'SC': 31, 'SE': 24, 'SI': 19, 'SK': 24,
  'SM': 27, 'ST': 25, 'SV': 28, 'TL': 23, 'TN': 24, 'TR': 26, 'UA': 29, 'VA': 22, 'VG': 24, 'XK': 20,
};

// Letters/digits optionally grouped by single spaces; long enough for the shortest IBAN (15).
const CANDIDATE = '\\b[A-Za-z]{2}[0-9]{2}(?: ?[A-Za-z0-9]){11,30}';

export function compactIban(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value.charAt(i);
    if (ch !== ' ') {
      out += ch.toUpperCase();
    }
  }
  return out;
}

// True when `value` (spaces allowed) is a valid IBAN for a known country.
export function isValidIban(value: string): boolean {
  const iban = compactIban(value);
  const country = iban.substring(0, 2);
  const len = LENGTHS[country];
  if (len === undefined || iban.length !== len) {
    return false;
  }
  for (let i = 0; i < iban.length; i++) {
    if (!isAlnumUpper(iban.charCodeAt(i))) {
      return false;
    }
  }
  return mod97(iban.substring(4) + iban.substring(0, 4)) === 1;
}

export function ibanCountry(value: string): string {
  return compactIban(value).substring(0, 2);
}

function mod97(s: string): number {
  let rem = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 65 && c <= 90) {
      const v = c - 55; // A=10 .. Z=35
      rem = (rem * 100 + v) % 97;
    } else {
      rem = (rem * 10 + (c - 48)) % 97;
    }
  }
  return rem;
}

function isAlnumUpper(c: number): boolean {
  return (c >= 48 && c <= 57) || (c >= 65 && c <= 90);
}

// Valid IBANs in text. A candidate is cut to its country's length (counting non-space chars).
export function findIbans(text: string): Span[] {
  const out: Span[] = [];
  const m = matchAll(CANDIDATE, 'g', text);
  for (let k = 0; k < m.length; k += 2) {
    const start = m[k];
    const country = text.substring(start, start + 2).toUpperCase();
    const len = LENGTHS[country];
    if (len === undefined) {
      continue;
    }
    let count = 0;
    let end = start;
    while (end < m[k + 1] && count < len) {
      if (text.charAt(end) !== ' ') {
        count++;
      }
      end++;
    }
    if (count === len && !isAlnumUpper(text.toUpperCase().charCodeAt(end)) && isValidIban(text.substring(start, end))) {
      out.push(span(start, end, 'IBAN', text));
      continue;
    }
    const shaped = shapeEnd(text, start, len);
    if (shaped > start) {
      out.push(span(start, shaped, 'IBAN', text));
    }
  }
  return out;
}

// The end of an IBAN with a typo (bad checksum, a character missing or extra) starting at `start`, or `start` if
// the text there is not IBAN-shaped: an upper-case known country prefix, then upper-case letters and digits,
// compact or in groups of up to 4 split by single spaces, ending at the group where the country length is
// reached or at the last group, and 15 to 34 characters long. Privacy-safe: such a value goes only into IBAN
// fields; the bank app still checks the checksum.
function shapeEnd(text: string, start: number, len: number): number {
  if (!isUpperLetter(text.charCodeAt(start)) || !isUpperLetter(text.charCodeAt(start + 1))) {
    return start;
  }
  let end = groupEnd(text, start);
  let count = end - start;
  if (count < 2 || letterAt(text, end)) {
    return start;
  }
  if (count === 4) {
    while (count < len && text.charAt(end) === ' ') {
      const next = groupEnd(text, end + 1);
      const size = next - end - 1;
      if (size === 0 || size > 4 || letterAt(text, next)) {
        break;
      }
      count += size;
      end = next;
    }
  }
  return count >= 15 && count <= 34 ? end : start;
}

// The end of the run of upper-case letters and digits starting at i.
function groupEnd(text: string, i: number): number {
  let j = i;
  while (j < text.length && isAlnumUpper(text.charCodeAt(j))) {
    j++;
  }
  return j;
}

function letterAt(text: string, i: number): boolean {
  return i < text.length && isLetter(text.charCodeAt(i));
}

function isUpperLetter(c: number): boolean {
  return c >= 65 && c <= 90;
}

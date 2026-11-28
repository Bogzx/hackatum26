// Payment card numbers: 13-19 digits, optionally grouped by spaces or dashes, Luhn check.

import { digitsOf, matchAll, Span, span } from './span';

const CANDIDATE = '\\b[0-9](?:[ -]?[0-9]){12,18}\\b';

export function luhnValid(digits: string): boolean {
  let sum = 0;
  let doubled = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (doubled) {
      d = d * 2;
      if (d > 9) {
        d = d - 9;
      }
    }
    sum += d;
    doubled = !doubled;
  }
  return sum % 10 === 0;
}

export function findCards(text: string): Span[] {
  const out: Span[] = [];
  const m = matchAll(CANDIDATE, 'g', text);
  for (let k = 0; k < m.length; k += 2) {
    const digits = digitsOf(text.substring(m[k], m[k + 1]));
    if (digits.length >= 13 && digits.length <= 19 && luhnValid(digits)) {
      out.push(span(m[k], m[k + 1], 'CARD', text));
    }
  }
  return out;
}

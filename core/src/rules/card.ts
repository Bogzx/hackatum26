// Payment card numbers: 13-19 digits, optionally grouped by spaces or dashes, Luhn check. About one digit string in
// ten passes Luhn, so a phone number must not be read as a card: after a '+', starting with 0 (no card number does;
// 00 and 0 are dialling prefixes), or grouped otherwise than cards print (fours, Amex/Diners 4-6-5 and 4-6-4) it
// is not one.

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
    const found = text.substring(m[k], m[k + 1]);
    const digits = digitsOf(found);
    const dialled = (m[k] > 0 && text.charAt(m[k] - 1) === '+') || digits.charAt(0) === '0';
    if (digits.length >= 13 && digits.length <= 19 && !dialled && cardGrouping(found) && luhnValid(digits)) {
      out.push(span(m[k], m[k + 1], 'CARD', text));
    }
  }
  return out;
}

// Ungrouped, or in the groups a card prints: fours (the last one may be shorter), or 4-6-5 / 4-6-4.
function cardGrouping(found: string): boolean {
  const groups: number[] = [];
  let run = 0;
  for (let i = 0; i < found.length; i++) {
    const c = found.charCodeAt(i);
    if (c >= 48 && c <= 57) {
      run++;
    } else {
      groups.push(run);
      run = 0;
    }
  }
  groups.push(run);
  if (groups.length === 1) {
    return true;
  }
  if (groups.length === 3 && groups[0] === 4 && groups[1] === 6 && (groups[2] === 5 || groups[2] === 4)) {
    return true;
  }
  for (let g = 0; g < groups.length; g++) {
    if (groups[g] !== 4 && !(g === groups.length - 1 && groups[g] >= 1 && groups[g] < 4)) {
      return false;
    }
  }
  return true;
}

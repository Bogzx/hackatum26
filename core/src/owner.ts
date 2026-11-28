// The owner's saved values (OwnerSecrets.load) found in a text, however the screen spells them: an IBAN with or
// without spaces and in any letter case, a phone number with any separators and in its international (+49 151 ...,
// 0049 151 ...) or national (0151 ...) form, a name, address or email in any letter
// case and with any spacing or line breaks (commas count as spacing, so a two-line address matches the same
// address on one line). Only whole values count: no letter or digit may touch either end.

import { OwnerSecret, OwnerSecretKind } from './result';
import { isLetter, Span, ValueType } from './rules/span';

export function ownerType(kind: OwnerSecretKind): ValueType {
  switch (kind) {
    case 'name':
      return 'NAME';
    case 'address':
      return 'ADDRESS';
    case 'iban':
      return 'IBAN';
    case 'phone':
      return 'PHONE';
    case 'detail':
      return 'DETAIL';
    default:
      return 'EMAIL';
  }
}

// A text reduced to what a comparison of `kind` looks at. folded.charAt(i) came from text index at[i]. A character
// that may not sit inside a value of the kind becomes BREAK, so no match can span it.
class Folded {
  text: string = '';
  at: number[] = [];

  add(c: string, i: number): void {
    this.text += c;
    this.at.push(i);
  }
}

const BREAK = '\u0000';
const PLUS = '+';
const PHONE_SEPARATORS = ' -./() ';

function isDigit(c: number): boolean {
  return c >= 48 && c <= 57;
}

function isSpace(c: string): boolean {
  return c.trim().length === 0;
}

function fold(text: string, kind: OwnerSecretKind): Folded {
  const f = new Folded();
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    const code = text.charCodeAt(i);
    if (kind === 'iban') {
      if (isLetter(code) || isDigit(code)) {
        f.add(c.toUpperCase(), i);
      } else if (!isSpace(c)) {
        f.add(BREAK, i);
      }
    } else if (kind === 'phone') {
      if (isDigit(code) || c === PLUS) {
        f.add(c, i);
      } else if (PHONE_SEPARATORS.indexOf(c) < 0) {
        f.add(BREAK, i);
      }
    } else if (isSpace(c) || c === ',') {
      if (f.text.length > 0 && f.text.charAt(f.text.length - 1) !== ' ') {
        f.add(' ', i);
      }
    } else {
      const lower = c.toLowerCase();
      f.add(lower.length === 1 ? lower : c, i);
    }
  }
  return f;
}

// The saved value as a needle: folded, without spacing at either end.
function needleOf(secret: OwnerSecret): string {
  const t = fold(secret.value, secret.kind).text;
  let start = 0;
  let end = t.length;
  while (start < end && (t.charAt(start) === ' ' || t.charAt(start) === BREAK)) {
    start++;
  }
  while (end > start && (t.charAt(end - 1) === ' ' || t.charAt(end - 1) === BREAK)) {
    end--;
  }
  return t.substring(start, end);
}

// What is searched for: the folded value, or for a phone number its national significant number (without country
// code and trunk 0), with the country code when the saved value has one ('' when it does not).
class Needle {
  kind: OwnerSecretKind;
  text: string;
  value: string;
  country: string = '';

  constructor(secret: OwnerSecret) {
    this.kind = secret.kind;
    this.value = secret.value.trim();
    this.text = needleOf(secret);
    if (this.kind !== 'phone') {
      return;
    }
    const digits = this.text.split(BREAK).join('').split(PLUS).join('');
    const plus = this.value.charAt(0) === '+';
    if (plus || digits.startsWith('00')) {
      const rest = plus ? digits : digits.substring(2);
      this.country = rest.substring(0, countryCodeLength(rest));
      this.text = rest.substring(this.country.length);
    } else {
      this.text = digits.startsWith('0') ? digits.substring(1) : digits;
    }
  }
}

// E.164 country codes are a prefix code: 1 and 7 are the one-digit codes, these are the two-digit ones, and every
// other code has three digits.
const COUNTRY_CODES_2: string[] = ['20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45',
  '46', '47', '48', '49', '51', '52', '53', '54', '55', '56', '57', '58', '60', '61', '62', '63', '64', '65', '66',
  '81', '82', '84', '86', '90', '91', '92', '93', '94', '95', '98'];

function countryCodeLength(digits: string): number {
  const first = digits.charAt(0);
  if (first === '1' || first === '7') {
    return 1;
  }
  return COUNTRY_CODES_2.indexOf(digits.substring(0, 2)) >= 0 ? 2 : 3;
}

// Where a phone number whose national number starts at folded index i begins on the screen: at its trunk 0
// (national form), at its + or 00 and country code (international form, the saved country if known; the saved
// country also without + or 00), or at the national number itself. -1 when more digits run into it: separators
// do not end a phone number, so "+48 151 ..." is not "151 ...".
function phoneStart(f: Folded, i: number, country: string): number {
  if (i > 0 && f.text.charAt(i - 1) === '0' && !digitBefore(f, i - 1)) {
    return f.at[i - 1];
  }
  for (let len = 1; len <= 3 && len <= i; len++) {
    const cc = f.text.substring(i - len, i);
    if (cc.indexOf(BREAK) >= 0 || cc.charAt(0) === '0' || countryCodeLength(cc) !== len ||
      (country !== '' && cc !== country)) {
      continue;
    }
    const zeros = i - len - 2;
    if (digitBefore(f, i - len)) {
      if (zeros >= 0 && f.text.substring(zeros, i - len) === '00' && !digitBefore(f, zeros)) {
        return f.at[zeros];
      }
      continue;
    }
    if (i - len > 0 && f.text.charAt(i - len - 1) === PLUS) {
      return f.at[i - len - 1];
    }
    if (cc === country) {
      return f.at[i - len];
    }
  }
  return digitBefore(f, i) ? -1 : f.at[i];
}

// Whether a digit of the same number sits just before folded index k.
function digitBefore(f: Folded, k: number): boolean {
  return k > 0 && f.text.charAt(k - 1) !== BREAK && f.text.charAt(k - 1) !== PLUS;
}

// Whether the character at i (if any) would make a match there part of a longer word or number.
function touches(text: string, i: number, kind: OwnerSecretKind): boolean {
  if (i < 0 || i >= text.length) {
    return false;
  }
  const c = text.charCodeAt(i);
  return kind === 'phone' ? isDigit(c) : isLetter(c) || isDigit(c);
}

// Every whole occurrence of a saved value in the text, tagged by its kind, in text order. Longer values win where
// two overlap. A span's value is the value as saved, not as the screen spells it, so every spelling shares one
// handle and the phone types the owner's own spelling back.
export function ownerSpans(text: string, secrets: OwnerSecret[]): Span[] {
  const out: Span[] = [];
  const needles = secrets.map((s: OwnerSecret) => new Needle(s))
    .filter((n: Needle) => n.text.length > 0)
    .sort((a: Needle, b: Needle) => b.text.length - a.text.length);
  for (const n of needles) {
    const f = fold(text, n.kind);
    let from = f.text.indexOf(n.text);
    while (from >= 0) {
      const start = n.kind === 'phone' ? phoneStart(f, from, n.country) : f.at[from];
      const end = f.at[from + n.text.length - 1] + 1;
      const after = f.text.charAt(from + n.text.length);
      const runsOn = n.kind === 'phone' && after !== '' && after !== BREAK && after !== PLUS;
      const whole = start >= 0 && !runsOn && !touches(text, start - 1, n.kind) && !touches(text, end, n.kind);
      if (whole && out.filter((s: Span) => start < s.end && s.start < end).length === 0) {
        const found: Span = { start: start, end: end, type: ownerType(n.kind), value: n.value };
        out.push(found);
      }
      from = f.text.indexOf(n.text, from + 1);
    }
  }
  return out.sort((a: Span, b: Span) => a.start - b.start);
}

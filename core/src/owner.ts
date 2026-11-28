// The owner's saved values (OwnerSecrets.load) found in a text, however the screen spells them: an IBAN with or
// without spaces and in any letter case, a phone number with any separators, a name, address or email in any letter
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
      if (isDigit(code)) {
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

class Needle {
  kind: OwnerSecretKind;
  text: string;
  value: string;

  constructor(secret: OwnerSecret) {
    this.kind = secret.kind;
    this.text = needleOf(secret);
    this.value = secret.value.trim();
  }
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
      let start = f.at[from];
      const end = f.at[from + n.text.length - 1] + 1;
      if (n.kind === 'phone' && start > 0 && text.charAt(start - 1) === '+') {
        start--;
      }
      const whole = !touches(text, start - 1, n.kind) && !touches(text, end, n.kind);
      if (whole && out.filter((s: Span) => start < s.end && s.start < end).length === 0) {
        const found: Span = { start: start, end: end, type: ownerType(n.kind), value: n.value };
        out.push(found);
      }
      from = f.text.indexOf(n.text, from + 1);
    }
  }
  return out.sort((a: Span, b: Span) => a.start - b.start);
}

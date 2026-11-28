// A typed span found in a text by a rule. `start`/`end` are string indices, end exclusive.

// NAME and ADDRESS are free text (TEXT) with a tag from the field or label it was seen in; they only narrow where
// the value may be typed. Free text keeps one handle (<TEXT_n>) whatever tag it gets.
// DETAIL: an owner's saved detail (OwnerSecret kind 'detail'), typed only where a field's label names it.
export type ValueType = 'IBAN' | 'CARD' | 'EMAIL' | 'PHONE' | 'URL' | 'DATE' | 'AMOUNT' | 'NUM' | 'TEXT' | 'NAME' | 'ADDRESS' |
  'DETAIL';

export function isFreeText(type: ValueType): boolean {
  return type === 'TEXT' || type === 'NAME' || type === 'ADDRESS';
}

export interface Span {
  start: number;
  end: number;
  type: ValueType;
  value: string;
}

export function span(start: number, end: number, type: ValueType, text: string): Span {
  const s: Span = { start: start, end: end, type: type, value: text.substring(start, end) };
  return s;
}

// All matches of a global RegExp source in text, as [start, end) pairs flattened: [s0, e0, s1, e1, ...].
export function matchAll(source: string, flags: string, text: string): number[] {
  const re = new RegExp(source, flags.indexOf('g') < 0 ? flags + 'g' : flags);
  const out: number[] = [];
  let m = re.exec(text);
  while (m !== null) {
    if (m[0].length === 0) {
      re.lastIndex = re.lastIndex + 1;
    } else {
      out.push(m.index);
      out.push(m.index + m[0].length);
    }
    m = re.exec(text);
  }
  return out;
}

export function digitsOf(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c >= 48 && c <= 57) {
      out += value.charAt(i);
    }
  }
  return out;
}

// Letters of any script count as word characters. Letter-like symbols inside the punctuation blocks (super-
// and subscripts, letterlike symbols and number forms, enclosed alphanumerics such as "Ⓐ") are letters too.
export function isLetter(c: number): boolean {
  if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
    return true;
  }
  if (c < 0xc0 || c === 0xd7 || c === 0xf7) {
    return false;
  }
  if ((c >= 0x2070 && c <= 0x209f) || (c >= 0x2100 && c <= 0x218f) || (c >= 0x2460 && c <= 0x24ff)) {
    return true;
  }
  if ((c >= 0x2000 && c <= 0x2bff) || (c >= 0x3000 && c <= 0x303f) || c === 0xfeff) {
    return false;
  }
  return true;
}

// Characters that render as nothing (soft hyphen, zero-width space and joiners, directional marks, embeddings,
// overrides and isolates, word joiner, BOM). Inside a word they must not split it into harmless-looking pieces
// ("Rose\u200bmary", "Summer\u2066field").
export function isInvisible(c: number): boolean {
  return c === 0xad || (c >= 0x200b && c <= 0x200f) || (c >= 0x202a && c <= 0x202e) || c === 0x2060 ||
    (c >= 0x2066 && c <= 0x2069) || c === 0xfeff;
}

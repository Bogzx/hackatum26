// A typed span found in a text by a rule. `start`/`end` are string indices, end exclusive.

export type ValueType = 'IBAN' | 'CARD' | 'EMAIL' | 'PHONE' | 'URL' | 'DATE' | 'AMOUNT' | 'NUM' | 'TEXT';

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

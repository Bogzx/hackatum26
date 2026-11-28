// The hand-labelling markup of the test-set spec: "Pay [[AMOUNT:120.00]] EUR to [[NAME:Aino Virtanen]]" is the
// text "Pay 120.00 EUR to Aino Virtanen" with two private values.
import { GOLD_TYPES, type GoldType } from './types';

export interface MarkedSpan {
  start: number;
  end: number;
  type: GoldType;
  value: string;
}

export type Marked = { kind: 'ok'; text: string; spans: MarkedSpan[] } | { kind: 'invalid'; reason: string };

const TAG = /\[\[([A-Z]+):([^\]]+)\]\]/g;

export function parseMarkup(markup: string): Marked {
  let text = '';
  let pos = 0;
  const spans: MarkedSpan[] = [];
  for (const m of markup.matchAll(TAG)) {
    const type = m[1] as GoldType;
    if (!GOLD_TYPES.includes(type)) return { kind: 'invalid', reason: `unknown type ${m[1]} in ${markup}` };
    text += markup.slice(pos, m.index);
    spans.push({ start: text.length, end: text.length + m[2].length, type, value: m[2] });
    text += m[2];
    pos = m.index + m[0].length;
  }
  text += markup.slice(pos);
  if (text.includes('[[') || text.includes(']]')) return { kind: 'invalid', reason: `unclosed tag in ${markup}` };
  for (const s of spans) {
    if (isWordChar(text.charAt(s.start - 1)) || isWordChar(text.charAt(s.end))) {
      return { kind: 'invalid', reason: `span "${s.value}" does not sit on word boundaries in ${markup}` };
    }
  }
  return { kind: 'ok', text, spans };
}

export function isWordChar(c: string): boolean {
  return c.length > 0 && /[\p{L}\p{N}]/u.test(c);
}

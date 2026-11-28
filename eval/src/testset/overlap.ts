// Which of the test set's identifying values a training file holds (the disjointness rule, README.md). Matching
// ignores case, JSON escapes and the separators inside IBANs, phone and card numbers (core's leak counter).
import { type Canary, countLeaks } from '../../../core/src/eval/leak';
import type { GoldSpan } from './types';

// Values that pick out one person or account. Amounts, dates, single given names and short codes are left out:
// any text holds "640", "16:20" or "Rose", so finding them in training data says nothing.
export function identifying(spans: GoldSpan[]): Canary[] {
  const out = new Map<string, Canary>();
  for (const s of spans) {
    const keep =
      ['PHONE', 'EMAIL', 'IBAN', 'CARD', 'ADDRESS', 'ORG'].includes(s.type) ||
      (s.type === 'NAME' && s.value.trim().includes(' ')) ||
      (['ID', 'SECRET'].includes(s.type) && s.value.length >= 6);
    if (keep) out.set(s.value, { value: s.value, type: s.type });
  }
  return [...out.values()];
}

export function overlapping(text: string, values: Canary[]): string[] {
  return [...new Set(countLeaks([text], values).hits.map((h) => h.value))];
}

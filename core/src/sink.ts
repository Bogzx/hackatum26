// Sink policy: may a vault value of this type be typed into a field of this kind?
// allow: the field takes exactly this kind of value (an address field: free text and the numbers of an address).
// ask: free-text, search, password and unknown fields take
// vault values only after the user approves on the phone. refuse: a typed field of another kind.

import { FieldKind } from './fieldkind';
import { ValueType } from './rules/span';

export type SinkVerdict = 'allow' | 'ask' | 'refuse';

// An owner detail goes on its own only into a field whose hint or visible label holds the detail's label as whole
// words, ignoring case, punctuation and spacing ("Document number" fits "Document number *"); any other field asks.
export function detailVerdict(label: string, fieldTexts: string[]): SinkVerdict {
  const want = words(label);
  if (want.length === 0) {
    return 'ask';
  }
  for (const t of fieldTexts) {
    const have = words(t);
    for (let i = 0; i + want.length <= have.length; i++) {
      let all = true;
      for (let k = 0; k < want.length && all; k++) {
        all = have[i + k] === want[k];
      }
      if (all) {
        return 'allow';
      }
    }
  }
  return 'ask';
}

// Lower-case runs of letters and digits.
function words(text: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    const lower = c.toLowerCase();
    if (lower !== c.toUpperCase() || (c >= '0' && c <= '9')) {
      cur += lower;
    } else if (cur.length > 0) {
      out.push(cur);
      cur = '';
    }
  }
  if (cur.length > 0) {
    out.push(cur);
  }
  return out;
}

export function sinkVerdict(type: ValueType, field: FieldKind): SinkVerdict {
  switch (field) {
    case 'iban':
      return type === 'IBAN' ? 'allow' : 'refuse';
    case 'name':
      return type === 'TEXT' || type === 'NAME' ? 'allow' : 'refuse';
    case 'address':
      return type === 'TEXT' || type === 'ADDRESS' || type === 'NUM' ? 'allow' : 'refuse';
    case 'amount':
      return type === 'AMOUNT' || type === 'NUM' ? 'allow' : 'refuse';
    case 'email':
      return type === 'EMAIL' ? 'allow' : 'refuse';
    case 'phone':
      return type === 'PHONE' ? 'allow' : 'refuse';
    case 'date':
      return type === 'DATE' ? 'allow' : 'refuse';
    default:
      return 'ask';
  }
}

// Sink policy: may a vault value of this type be typed into a field of this kind?
// allow: the field takes exactly this kind of value (an address field: free text and the numbers of an address).
// ask: a free-text, search, password or unknown field: no field kind vouches for the value, so restore decides by
// where the value came from (restore.ts verdictFor). refuse: a typed field of another kind.

import { FieldKind } from './fieldkind';
import { ValueType } from './rules/span';

export type SinkVerdict = 'allow' | 'ask' | 'refuse';

// Words a form adds to a field's label that say nothing about what goes in it ("Document number (optional)").
const LABEL_NOISE: string[] = ['optional', 'required'];

// Words a form puts before a field's label to say whose or which it is, not what it holds ("Home address").
const OWNER_WORDS: string[] = ['home', 'your', 'my', 'full', 'current', 'legal', 'permanent', 'residential', 'main', 'primary'];

// An owner detail goes only into a field that is not a search, message or password field and whose hint or visible
// label is the detail's label, ignoring case, punctuation, spacing, LABEL_NOISE and text in brackets ("Document
// number" fits "Document number *", "Given names" fits "Given names (as in passport)"), or is the detail's label
// with OWNER_WORDS added ("Address" fits "Home address"). A field label naming something else does not fit ("Number"
// does not fit "Phone number"), nor a shorter one ("Home address" does not fit "Address"); any other field is
// refused.
export function detailVerdict(label: string, field: FieldKind, fieldTexts: string[]): SinkVerdict {
  const want = words(label);
  if (want.length === 0 || field === 'search' || field === 'message' || field === 'password') {
    return 'refuse';
  }
  for (const t of fieldTexts) {
    const have: string[] = [];
    for (const w of words(withoutBrackets(t))) {
      if (LABEL_NOISE.indexOf(w) < 0) {
        have.push(w);
      }
    }
    const content: string[] = have.filter((w: string) => OWNER_WORDS.indexOf(w) < 0);
    if (have.join(' ') === want.join(' ') || content.join(' ') === want.join(' ')) {
      return 'allow';
    }
  }
  return 'refuse';
}

// The text with every part in round brackets left out.
function withoutBrackets(text: string): string {
  let out = '';
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === '(') {
      depth++;
    } else if (c === ')') {
      depth = depth > 0 ? depth - 1 : 0;
    } else if (depth === 0) {
      out += c;
    }
  }
  return out;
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

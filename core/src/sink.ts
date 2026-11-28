// Sink policy: may a vault value of this type be typed into a field of this kind?
// allow: the field takes exactly this kind of value (an address field: free text and the numbers of an address).
// ask: free-text, search, password and unknown fields take
// vault values only after the user approves on the phone. refuse: a typed field of another kind.

import { FieldKind } from './fieldkind';
import { ValueType } from './rules/span';

export type SinkVerdict = 'allow' | 'ask' | 'refuse';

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

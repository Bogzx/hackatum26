// The pairs set's values a training file must not hold: every multi-word value and every value of the unseen
// split (one ordinary English word like "Rose" is in any text, so finding it says nothing).
import type { Canary } from '../../../core/src/eval/leak';
import { PAIR_VALUES } from './values';

export function pairsIdentifying(): Canary[] {
  return PAIR_VALUES.filter((v) => v.value.includes(' ') || v.cls === 'unseen').map((v) => ({
    value: v.value,
    type: v.cls === 'business' ? 'ORG' : 'NAME',
  }));
}

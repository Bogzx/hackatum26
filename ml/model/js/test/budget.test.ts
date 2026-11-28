import { describe, expect, it } from 'vitest';
import { parseBudget } from '../src/budget';

describe('the harmless budget for a realdev threshold', () => {
  it('"floor" is the floor\'s own count (the matched threshold R2 ships at), not an unbounded budget', () => {
    expect(parseBudget('floor', 72)).toEqual({ kind: 'ok', budget: 72 });
    expect(parseBudget('floor+0', 72)).toEqual({ kind: 'ok', budget: 72 });
    expect(parseBudget('floor+17', 72)).toEqual({ kind: 'ok', budget: 89 });
    expect(parseBudget('105', 72)).toEqual({ kind: 'ok', budget: 105 });
  });

  it('a budget that is not a count is refused instead of picking some threshold', () => {
    for (const arg of ['', 'flor', 'floor+x', 'floor-3', '1e3', 'floor+']) {
      expect(parseBudget(arg, 72).kind).toBe('invalid');
    }
  });
});

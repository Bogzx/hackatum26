import { describe, expect, it } from 'vitest';
import { runCap } from '../src/run';

// Runs one after another (concurrency 1), each spending the given amount or its cap, whichever is less.
function spend(budget: number, costs: number[]): { started: number; spent: number } {
  let spent = 0;
  let started = 0;
  for (const cost of costs) {
    const cap = runCap(budget, spent, 0);
    if (cap <= 0) break;
    started++;
    spent += Math.min(cost, cap);
  }
  return { started, spent };
}

describe('the eval budget', () => {
  it('runs that each burn their whole cap never take the total past the budget', () => {
    expect(spend(50_000, [99_999, 99_999, 99_999]).spent).toBe(50_000);
    expect(runCap(50_000, 20_000, 30_000)).toBeLessThanOrEqual(0);
  });

  it('six $0.007 runs fit in $0.05, though six runaway caps would not', () => {
    expect(spend(50_000, Array.from({ length: 6 }, () => 7_000)).started).toBe(6);
  });

  it('a lower per-run cap holds every run to it, so six runs that loop cannot spend more than the cap each', () => {
    expect(runCap(50_000, 0, 0, 10_000)).toBe(10_000);
    expect(runCap(50_000, 45_000, 0, 10_000)).toBe(0);
  });

  it('no run starts on a remainder too small to finish one, so no run is cut short by the budget', () => {
    expect(spend(50_000, Array.from({ length: 8 }, () => 7_000)).started).toBe(6);
  });
});

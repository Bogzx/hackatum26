import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { FileCostLedger, MemoryCostLedger } from '../src/adapters/costLedger';
import { tempDir } from './helpers';

describe('cost ledger', () => {
  it('refuses a call whose worst case would cross the cap', async () => {
    const ledger = new MemoryCostLedger(1000);
    const first = ledger.reserve(600);
    expect(first.kind).toBe('reserved');
    if (first.kind === 'reserved') await ledger.settle(first.id, 600);
    expect(ledger.reserve(500).kind).toBe('refused');
    expect(ledger.reserve(400).kind).toBe('reserved');
  });

  it('does not let two parallel calls cross the cap together', () => {
    const ledger = new MemoryCostLedger(1000);
    expect(ledger.reserve(600).kind).toBe('reserved');
    expect(ledger.reserve(600).kind).toBe('refused');
  });

  it('keeps the money spent across a gateway restart', async () => {
    const path = join(await tempDir(), 'ledger.json');
    const before = new FileCostLedger(path, 1000);
    const reservation = before.reserve(900);
    if (reservation.kind === 'reserved') await before.settle(reservation.id, 900);
    const after = new FileCostLedger(path, 1000);
    expect(after.spentMicroUsd()).toBe(900);
    expect(after.reserve(200).kind).toBe('refused');
  });
});

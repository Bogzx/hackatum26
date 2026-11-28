// Cost ledger with a hard cap: every call reserves its worst case first, so parallel calls can't
// cross the cap together. Amounts are integer micro-USD.
import { existsSync, readFileSync } from 'node:fs';
import type { CostLedger, Reservation } from '../ports';
import { writeFileAtomic } from './atomicFile';

export class MemoryCostLedger implements CostLedger {
  protected spent: number;
  protected calls: number;
  private readonly reservations = new Map<number, number>();
  private nextId = 1;

  constructor(
    readonly capMicroUsd: number,
    spentMicroUsd = 0,
    calls = 0,
  ) {
    this.spent = spentMicroUsd;
    this.calls = calls;
  }

  spentMicroUsd(): number {
    return this.spent;
  }

  reserve(worstCaseMicroUsd: number): Reservation {
    let reserved = 0;
    for (const amount of this.reservations.values()) reserved += amount;
    if (this.spent + reserved + worstCaseMicroUsd > this.capMicroUsd) {
      return { kind: 'refused', spentMicroUsd: this.spent };
    }
    const id = this.nextId++;
    this.reservations.set(id, worstCaseMicroUsd);
    return { kind: 'reserved', id };
  }

  async settle(reservationId: number, actualMicroUsd: number): Promise<void> {
    this.reservations.delete(reservationId);
    this.spent += actualMicroUsd;
    this.calls += 1;
    await this.persist();
  }

  protected async persist(): Promise<void> {}
}

interface LedgerFile {
  spentMicroUsd: number;
  calls: number;
}

export class FileCostLedger extends MemoryCostLedger {
  private writes: Promise<void> = Promise.resolve();

  constructor(
    private readonly path: string,
    capMicroUsd: number,
  ) {
    const saved: LedgerFile = existsSync(path)
      ? (JSON.parse(readFileSync(path, 'utf8')) as LedgerFile)
      : { spentMicroUsd: 0, calls: 0 };
    super(capMicroUsd, saved.spentMicroUsd, saved.calls);
  }

  protected override async persist(): Promise<void> {
    const snapshot: LedgerFile = { spentMicroUsd: this.spent, calls: this.calls };
    this.writes = this.writes.then(() => writeFileAtomic(this.path, JSON.stringify(snapshot)));
    await this.writes;
  }
}

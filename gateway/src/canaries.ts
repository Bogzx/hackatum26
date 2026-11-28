// Leak check for recorded sessions: how often each canary (a planted private value) appears in what
// the cloud received. Uses the same matching as the panel's search (case and whitespace ignored).
import type { RecordEntry } from './ports';
import { countMatches } from './search';

export interface CanaryHits {
  canary: string;
  hits: number;
  steps: number[];
}

export interface CanaryReport {
  records: number;
  steps: number;
  canaries: CanaryHits[];
  leaked: number;
  leakRate: number;
}

export function canaryReport(entries: RecordEntry[], canaries: string[]): CanaryReport {
  const steps = new Set(entries.filter((e) => e.kind === 'request').map((e) => e.step));
  const results = canaries.map((canary) => {
    let hits = 0;
    const where = new Set<number>();
    for (const entry of entries) {
      const count = countMatches(entry, canary);
      if (count === 0) continue;
      hits += count;
      where.add(entry.step);
    }
    return { canary, hits, steps: [...where].sort((a, b) => a - b) };
  });
  const leaked = results.filter((r) => r.hits > 0).length;
  return {
    records: entries.length,
    steps: steps.size,
    canaries: results,
    leaked,
    leakRate: canaries.length === 0 ? 0 : leaked / canaries.length,
  };
}

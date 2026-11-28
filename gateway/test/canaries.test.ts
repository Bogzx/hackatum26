import { describe, expect, it } from 'vitest';
import type { RecordEntry } from '../src/ports';
import { canaryReport } from '../src/canaries';

function request(step: number, received: string): RecordEntry {
  return { seq: step, at: '2026-11-28T06:00:00.000Z', kind: 'request', step, blindfold: 'on', received };
}

describe('canaryReport', () => {
  it('counts a canary as leaked even when the device spaced it differently', () => {
    const entries = [
      request(1, '{"task":"pay","screen":{"nodes":[{"text":"IBAN <IBAN_1>"}]}}'),
      request(2, '{"task":"pay","screen":{"nodes":[{"text":"IBAN PL61 1090 1014 0000 0712 1981 2874"}]}}'),
    ];
    const report = canaryReport(entries, ['PL61109010140000071219812874', 'Anna Kowalska']);
    expect(report.canaries[0]).toMatchObject({ hits: 1, steps: [2] });
    expect(report.canaries[1]).toMatchObject({ hits: 0 });
    expect(report).toMatchObject({ steps: 2, leaked: 1, leakRate: 0.5 });
  });
});

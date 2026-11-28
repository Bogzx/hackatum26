import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TESTSET_DIR } from '../../../../eval/src/testset/build';

const realdev = join(TESTSET_DIR, '..', 'realdev');

describe("E6's matched-budget row on realdev", () => {
  const empty = join(mkdtempSync(join(tmpdir(), 'e6m-')), 'none.jsonl');
  writeFileSync(empty, '');
  const run = (budget: string): string =>
    execFileSync('npx', ['tsx', 'src/e6-matched.ts', realdev, empty, budget], { stdio: 'pipe' }).toString();

  it('prints a row with its threshold at a budget the floor fits', () => {
    const row = JSON.parse(run('floor'));
    expect(row).toHaveProperty('threshold');
    expect(typeof row.threshold_repr).toBe('string');
    expect(row.harmless_hidden).toMatch(/^\d+\/\d+$/);
  });

  it('exits non-zero and names the budget when the floor alone breaks it, instead of a row with no threshold', () => {
    let stderr = '';
    try {
      run('1');
    } catch (e) {
      stderr = String((e as { stderr?: Buffer }).stderr ?? '');
    }
    expect(stderr).toContain('budget 1');
  });
});

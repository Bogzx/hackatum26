import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TESTSET_DIR } from '../../../../eval/src/testset/build';
import { loadTestSet, runFloor } from '../../../../eval/src/testset/load';
import { thresholdAt } from '../src/threshold';

const set = loadTestSet(join(TESTSET_DIR, '..', 'realdev'));
const floor = runFloor(set);

describe('the shipping threshold on realdev', () => {
  it('is refused for a budget the floor alone breaks, instead of a row with no threshold in it', () => {
    if (floor.kind !== 'ok') throw new Error('floor not aligned');
    const at = thresholdAt(set, floor.hidden, new Map(), 'floor');
    expect(at.kind).toBe('ok');
    const below = at.kind === 'ok' ? at.row.floorHarmlessHidden - 1 : 0;
    expect(thresholdAt(set, floor.hidden, new Map(), String(below))).toEqual({
      kind: 'over_budget', budget: below, floorHarmlessHidden: below + 1,
    });
  });

  it('makes the CLI exit non-zero for such a budget, so no script can take a missing threshold for a number', () => {
    const empty = join(mkdtempSync(join(tmpdir(), 'thr-')), 'none.jsonl');
    writeFileSync(empty, '');
    const run = (budget: string): string =>
      execFileSync('npx', ['tsx', 'src/rd-threshold-cli.ts', empty, budget], { stdio: 'pipe' }).toString();
    expect(JSON.parse(run('floor')).budget).toBeGreaterThan(0);
    expect(() => run('1')).toThrow();
  });
});

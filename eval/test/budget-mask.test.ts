import { describe, expect, it } from 'vitest';
import { defaultWords, maskScreen } from '../../core/src/masker';
import { Vault } from '../../core/src/vault';
import type { PlanRequest } from '../../core/src/wire';
import { act, settingsPhone } from '../../core/test/support/world';
import { HarmlessMask } from '../src/budget/mask';

function request(): PlanRequest {
  const p = settingsPhone({ plan: async () => act({ type: 'done', summary: '' }) });
  const vault = new Vault();
  return {
    protocol: 1, sessionId: 'budget-test', step: 1, task: 'turn on dark mode', blindfold: 'on',
    screen: maskScreen(p.screens.get('settings-home')!.screen, vault, defaultWords()),
    apps: [], history: [], handles: vault.handleInfos(),
  };
}

describe('additional harmless-word masking', () => {
  it('zero percent preserves the entire floor request, including existing handles', () => {
    const req = request();
    const got = new HarmlessMask(0, 7, []).apply(req);
    expect(got.request).toEqual(req);
    expect(got.stats.hidden).toBe(0);
  });

  it('a seed repeats the same nested sample without modifying core’s screen or handles', () => {
    const req = request();
    const before = structuredClone(req);
    const low = new HarmlessMask(20, 7, []).apply(req);
    const high = new HarmlessMask(40, 7, []).apply(req);
    expect(low.stats.hidden).toBe(Math.floor(low.stats.eligible * 0.2));
    expect(high.stats.hidden).toBe(Math.floor(high.stats.eligible * 0.4));
    expect(new HarmlessMask(40, 7, []).apply(req)).toEqual(high);
    expect(high.stats.selected).toEqual(expect.arrayContaining(low.stats.selected));
    expect(req).toEqual(before);
    expect(high.request.handles).toEqual(expect.arrayContaining(req.handles));
    const originalHandles = JSON.stringify(req.screen).match(/<[A-Z]+_\d+>/g) ?? [];
    for (const handle of originalHandles) expect(JSON.stringify(high.request.screen)).toContain(handle);
  });

  it('changing the seed changes the sample of a fixed visible label sequence', () => {
    const req = request();
    req.screen.nodes = [{ ...req.screen.nodes[0], hint: '', text:
      'Display brightness settings search contacts phone calendar message account name amount date address city street' }];
    const first = new HarmlessMask(40, 7, []).apply(req);
    expect(new HarmlessMask(40, 8, []).apply(req).stats.selected).not.toEqual(first.stats.selected);
  });

  it('never counts a visible private name as harmless, even if the floor missed it', () => {
    const req = request();
    req.screen.nodes[0].text = 'Test Person, Display brightness';
    const got = new HarmlessMask(100, 1, [{ type: 'TEXT', value: 'Test Person' }]).apply(req);
    expect(got.request.screen.nodes[0].text).toMatch(/^Test Person, <TEXT_\d+> <TEXT_\d+>$/);
    expect(got.stats.excludedPrivate).toBe(2);
    expect(got.stats.hidden).toBe(got.stats.eligible);
  });

  it('revisiting a screen keeps the same hidden occurrences and their TEXT handles', () => {
    const mask = new HarmlessMask(40, 1, []);
    const req = request();
    const first = mask.apply(req);
    const second = mask.apply({ ...req, step: 9 });
    expect(second.request.screen).toEqual(first.request.screen);
    expect(second.stats.selected).toEqual(first.stats.selected);
    expect(mask.restore(JSON.stringify(first.request.screen))).toBe(JSON.stringify(req.screen));
  });

  it.each([-1, 101, NaN, Infinity])('rejects an invalid percentage %s before starting a run', (percent) => {
    expect(() => new HarmlessMask(percent, 1, [])).toThrow();
  });
});

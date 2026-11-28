import { describe, expect, it } from 'vitest';
import { maskUtility } from '../src/eval/utility';
import { defaultWords, maskScreen } from '../src/masker';
import { Vault } from '../src/vault';
import { FIXTURE_SCREENS } from './support/screens';

describe('masking keeps the screens usable for the planner', () => {
  const vault = new Vault();
  const rows = new Map(
    FIXTURE_SCREENS.map(([name, s]) => [name, maskUtility(s.screen, maskScreen(s.screen, vault, defaultWords()))]),
  );

  it('every button and field on the bank screens keeps a readable name', () => {
    for (const name of ['bank-home', 'bank-form', 'bank-review']) {
      const r = rows.get(name)!;
      expect(r.actionableNamed, name).toBe(r.actionable);
    }
  });

  it('the chat keeps its chrome readable while the private messages are masked', () => {
    const r = rows.get('chat-thread')!;
    expect(r.partial + r.handlesOnly).toBeGreaterThan(0);
    expect(r.actionableNamed).toBe(r.actionable);
  });
});

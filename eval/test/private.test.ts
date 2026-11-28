// The leak count's ground truth against the simulated phones it describes.
import { describe, expect, it } from 'vitest';
import { FakePlanner } from '../../core/src/fakes/others';
import { defaultWords, maskScreen } from '../../core/src/masker';
import { Vault } from '../../core/src/vault';
import { phone, settingsPhone, type Phone } from '../../core/test/support/world';
import { CHAT_BANK_PRIVATE, NOT_PRIVATE } from '../src/private';

function texts(p: Phone): string[] {
  return [...p.screens.values()].flatMap((s) => (s.screen.kind === 'ok' ? s.screen.nodes.map((n) => n.text) : []));
}

function maskerFinds(p: Phone): string[] {
  const vault = new Vault();
  for (const s of p.screens.values()) maskScreen(s.screen, vault, defaultWords());
  const values = vault.values();
  return vault
    .handleInfos()
    .map((h, i) => ({ type: h.type, value: values[i] ?? '' }))
    .filter((c) => c.type !== 'NUM')
    .map((c) => c.value);
}

describe('private values', () => {
  it('every listed private value is on the chat and bank screens, so a fixture change cannot drop it from the leak count unseen', () => {
    const shown = texts(phone(new FakePlanner([])));
    const missing = CHAT_BANK_PRIVATE.filter((c) => !shown.some((t) => t.includes(c.value)));
    expect(missing).toEqual([]);
  });

  it('every value the masker hides on the simulated phones is a listed private value or listed as not private, so a new fixture value is counted', () => {
    const found = [phone(new FakePlanner([])), settingsPhone(new FakePlanner([]))].flatMap(maskerFinds);
    const unlisted = found.filter((v) => !NOT_PRIVATE.includes(v) && !CHAT_BANK_PRIVATE.some((c) => v.includes(c.value)));
    expect(unlisted).toEqual([]);
  });
});

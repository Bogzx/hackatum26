// Names made only of common words ("Test Person", "Corner Market") pass the word filter. In running text a run of
// two or more capitalised words that does not open a sentence is masked as one value. All data is synthetic.
import { describe, expect, it } from 'vitest';
import { defaultWords, maskScreen, maskText } from '../src/masker';
import { RawScreen } from '../src/result';
import { Origin, Vault } from '../src/vault';
import bankHome from './fixtures/bank-home.json';
import chatThread from './fixtures/chat-thread.json';
import settingsHome from './fixtures/settings-home.json';
import settingsDisplay from './fixtures/settings-display.json';
import { Dump, loadDump } from './support/dump';

function wire(raw: RawScreen, vault: Vault = new Vault()): string {
  return JSON.stringify(maskScreen(raw, vault, defaultWords()));
}

const origin: Origin = { app: 'org.example.chat', node: 3, fieldKind: 'unknown' };

describe('names made of common words', () => {
  it('a recipient named with common words in a chat message does not reach the cloud, and is a NAME after "to"', () => {
    const vault = new Vault();
    const out = wire(loadDump(chatThread as Dump).screen, vault);
    expect(out).not.toContain('Test Person');
    const i = vault.values().indexOf('Test Person');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(vault.handleInfos()[i].type).toBe('NAME');
  });

  it('transaction counterparties made of common words on the bank home screen do not reach the cloud', () => {
    const out = wire(loadDump(bankHome as Dump).screen);
    expect(out).not.toContain('Corner Market');
    expect(out).not.toContain('Example Studio');
    expect(out).toContain('Groceries');
    expect(out).toContain('Salary');
  });

  it('screen titles, buttons and sentence openings stay readable, so the agent can still find its way', () => {
    const home = wire(loadDump(bankHome as Dump).screen);
    for (const label of ['Demo Bank', 'Current account balance', 'New transfer', 'Monthly transit pass']) {
      expect(home).toContain(label);
    }
    const settings = new Vault();
    for (const dump of [settingsHome, settingsDisplay]) {
      wire(loadDump(dump as Dump).screen, settings);
    }
    const texts = settings.values().filter((_v, i) => settings.handleInfos()[i].type !== 'NUM');
    expect(texts).toEqual(['Oniro Emulator']); // the stock device name, masked before this rule too
    expect(maskText('Thanks. Good Morning to you', new Vault(), defaultWords(), origin)).toBe('Thanks. Good Morning to you');
  });
});

describe('a value masked once stays masked for the session', () => {
  it('a name masked in a chat message is masked with the same handle when a later screen shows it as a button', () => {
    const vault = new Vault();
    wire(loadDump(chatThread as Dump).screen, vault);
    const handle = vault.handles()[vault.values().indexOf('Test Person')];
    const contacts: RawScreen = {
      kind: 'ok',
      app: 'org.example.contacts',
      nodes: [
        { id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 360, 720], flags: [], parent: -1 },
        { id: 1, role: 'Button', text: 'Call Test Person', hint: '', bounds: [0, 40, 360, 80], flags: ['clickable'], parent: 0 },
        { id: 2, role: 'Text', text: 'test person', hint: '', bounds: [0, 80, 360, 120], flags: [], parent: 0 },
      ],
    };
    const out = maskScreen(contacts, vault, defaultWords());
    expect(out.nodes[1].text).toBe('Call ' + handle);
    expect(out.nodes[2].text).toBe(handle);
  });

  it('common words that were never part of a masked value stay readable on later screens', () => {
    const vault = new Vault();
    wire(loadDump(chatThread as Dump).screen, vault);
    expect(maskText('Person of the year: test results', vault, defaultWords(), origin)).toBe('Person of the year: test results');
  });
});

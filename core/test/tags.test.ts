// Free-text tags (NAME, ADDRESS) come from the field or label a value sits in. They only narrow where a value
// may be typed, never widen it, and a value keeps one handle whatever tag it gets on a later screen.
import { describe, expect, it } from 'vitest';
import { defaultWords, maskScreen } from '../src/masker';
import { RawNode, RawScreen } from '../src/result';
import { sinkVerdict } from '../src/sink';
import { Vault } from '../src/vault';
import bankReview from './fixtures/bank-review.json';
import chatThread from './fixtures/chat-thread.json';
import { Dump, loadDump } from './support/dump';

function typeOf(vault: Vault, value: string): string {
  const values = vault.values();
  const i = values.indexOf(value);
  return i < 0 ? 'missing' : vault.handleInfos()[i].type;
}

function handleOf(vault: Vault, value: string): string {
  const i = vault.values().indexOf(value);
  return i < 0 ? 'missing' : vault.handles()[i];
}

function node(id: number, role: string, text: string, hint: string, y: number, flags: string[]): RawNode {
  const n: RawNode = { id: id, role: role, text: text, hint: hint, bounds: [0, y, 360, y + 40], flags: flags, parent: 0 };
  return n;
}

// A delivery form as a shop app shows it: a label above each field, the fields filled in.
function deliveryForm(name: string, address: string): RawScreen {
  return {
    kind: 'ok',
    app: 'org.example.shop',
    nodes: [
      node(0, 'root', '', '', 0, []),
      node(1, 'Text', 'Full name', '', 40, []),
      node(2, 'TextInput', name, 'Full name', 80, ['clickable', 'editable']),
      node(3, 'Text', 'Delivery address', '', 120, []),
      node(4, 'TextInput', address, 'Street and house number', 160, ['clickable', 'editable']),
    ],
  };
}

describe('free-text tags narrow where a value may go', () => {
  it('a name shown under a "Recipient name" label is a NAME and keeps the handle it got in the chat, so the planner sees one person', () => {
    const vault = new Vault();
    maskScreen(loadDump(chatThread as Dump).screen, vault, defaultWords());
    const before = handleOf(vault, 'Maria Nowak');
    expect(typeOf(vault, 'Maria Nowak')).toBe('TEXT');
    maskScreen(loadDump(bankReview as Dump).screen, vault, defaultWords());
    expect(handleOf(vault, 'Maria Nowak')).toBe(before);
    expect(typeOf(vault, 'Maria Nowak')).toBe('NAME');
  });

  it('a value in an address field is an ADDRESS, and the field policy refuses it in a name field', () => {
    const vault = new Vault();
    maskScreen(deliveryForm('Anna Kowalska', 'Lindenstraße'), vault, defaultWords());
    expect(typeOf(vault, 'Anna Kowalska')).toBe('NAME');
    expect(typeOf(vault, 'Lindenstraße')).toBe('ADDRESS');
    expect(sinkVerdict('ADDRESS', 'name')).toBe('refuse');
  });

  it('a name field still takes a plain TEXT value and a NAME, so golden path 1 works whether or not a tag was found', () => {
    expect(sinkVerdict('TEXT', 'name')).toBe('allow');
    expect(sinkVerdict('NAME', 'name')).toBe('allow');
    expect(sinkVerdict('NAME', 'iban')).toBe('refuse');
  });

  it('a tag never widens: an ADDRESS shown later under a name label stays an ADDRESS', () => {
    const vault = new Vault();
    maskScreen(deliveryForm('', 'Lindenstraße'), vault, defaultWords());
    maskScreen(deliveryForm('Lindenstraße', ''), vault, defaultWords());
    expect(typeOf(vault, 'Lindenstraße')).toBe('ADDRESS');
  });

  it('a long text above a value is not a label: a chat message never tags the next one', () => {
    const vault = new Vault();
    const screen: RawScreen = {
      kind: 'ok',
      app: 'org.example.chat',
      nodes: [
        node(0, 'root', '', '', 0, []),
        node(1, 'Text', 'What is the name of your landlord again?', '', 40, []),
        node(2, 'Text', 'Krzysztof', '', 80, []),
      ],
    };
    maskScreen(screen, vault, defaultWords());
    expect(typeOf(vault, 'Krzysztof')).toBe('TEXT');
  });
});

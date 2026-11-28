import { describe, expect, it } from 'vitest';
import { ActionScope, findHandles, validateAction, validateActionJson } from '../src/validate';
import { Screen, WireNode } from '../src/wire';
import { defaultWords, maskScreen } from '../src/masker';
import { Vault } from '../src/vault';
import dialerNumber from './fixtures/dialer-number.json';
import { Dump, loadDump } from './support/dump';

function node(id: number, role: string, text: string, flags: string[]): WireNode {
  return { id: id, role: role, text: text, hint: '', bounds: [0, 0, 100, 50], flags: flags, parent: id === 0 ? -1 : 0 };
}

const screen: Screen = {
  app: 'com.example.bank',
  nodes: [
    node(0, 'Column', '', []),
    node(4, 'TextInput', '', ['editable', 'clickable']),
    node(7, 'Button', '<TEXT_1>', ['clickable']),
    node(9, 'List', '', ['scrollable']),
  ],
};

const scope: ActionScope = {
  screen: screen,
  handles: ['<IBAN_1>', '<TEXT_1>'],
  apps: [{ app: 'com.example.bank', label: 'Bank' }],
};

function code(raw: Object | null | undefined): string {
  const r = validateAction(raw, scope);
  return r.kind === 'ok' ? 'ok' : r.code;
}

describe('validateAction accepts every well-formed action on the current screen', () => {
  it('builds a fresh typed action for each of the ten action types', () => {
    const good: Object[] = [
      { type: 'tap', target: 7 },
      { type: 'long_press', target: 7 },
      { type: 'type', target: 4, text: 'rent <IBAN_1>' },
      { type: 'scroll', target: 9, direction: 'down' },
      { type: 'scroll', target: -1, direction: 'up' },
      { type: 'back' },
      { type: 'home' },
      { type: 'open_app', app: 'com.example.bank' },
      { type: 'wait', ms: 3000 },
      { type: 'done', summary: 'filled the form' },
      { type: 'fail', reason: 'no transfer screen' },
    ];
    for (const raw of good) {
      const r = validateAction(raw, scope);
      expect(r.kind, JSON.stringify(raw)).toBe('ok');
      if (r.kind === 'ok') {
        expect(r.action).toEqual(raw);
      }
    }
  });

  it('parses model output text', () => {
    const r = validateActionJson('{"type":"tap","target":4}', scope);
    expect(r.kind).toBe('ok');
  });
});

describe('validateAction rejects model output the device must not act on', () => {
  it('a tap on a node id that is not on the screen (hallucinated target)', () => {
    expect(code({ type: 'tap', target: 99 })).toBe('unknown_target');
    expect(code({ type: 'type', target: 5, text: 'x' })).toBe('unknown_target');
  });

  it('-1 is the whole screen only for scroll, not a tap target', () => {
    expect(code({ type: 'tap', target: -1 })).toBe('unknown_target');
  });

  it('a handle the vault never issued (invented placeholder)', () => {
    expect(code({ type: 'type', target: 4, text: '<IBAN_2>' })).toBe('unknown_handle');
    expect(code({ type: 'type', target: 4, text: 'pay <PERSON_1> now' })).toBe('unknown_handle');
  });

  it('a scroll direction outside up/down/left/right', () => {
    expect(code({ type: 'scroll', target: 9, direction: 'sideways' })).toBe('bad_direction');
    expect(code({ type: 'scroll', target: 9, direction: 'DOWN' })).toBe('bad_direction');
  });

  it('a wait longer than 3000 ms or negative', () => {
    expect(code({ type: 'wait', ms: 3001 })).toBe('wait_out_of_range');
    expect(code({ type: 'wait', ms: -5 })).toBe('wait_out_of_range');
  });

  it('missing required fields', () => {
    expect(code({ type: 'tap' })).toBe('missing_field');
    expect(code({ type: 'type', target: 4 })).toBe('missing_field');
    expect(code({ type: 'scroll', target: 9 })).toBe('missing_field');
    expect(code({ target: 4 })).toBe('missing_field');
    expect(code({ type: 'tap', target: null })).toBe('missing_field');
  });

  it('extra fields the action type does not have (junk or smuggled data)', () => {
    expect(code({ type: 'tap', target: 7, text: '<IBAN_1>' })).toBe('unexpected_field');
    expect(code({ type: 'back', target: 7 })).toBe('unexpected_field');
    expect(code({ type: 'done', summary: 'ok', thought: 'x' })).toBe('unexpected_field');
  });

  it('wrong JSON types for fields', () => {
    expect(code({ type: 'tap', target: '7' })).toBe('wrong_type');
    expect(code({ type: 'tap', target: 7.5 })).toBe('wrong_type');
    expect(code({ type: 'type', target: 4, text: 42 })).toBe('wrong_type');
    expect(code({ type: 'wait', ms: '100' })).toBe('wrong_type');
    expect(code({ type: 7 })).toBe('wrong_type');
    expect(code({ type: 'open_app', app: ['com.example.bank'] })).toBe('wrong_type');
  });

  it('an action that is not an object', () => {
    expect(code(null)).toBe('not_object');
    expect(code(undefined)).toBe('not_object');
    expect(code('tap 7')).toBe('not_object');
    expect(code([{ type: 'tap', target: 7 }])).toBe('not_object');
    expect(code(7)).toBe('not_object');
  });

  it('an unknown action type', () => {
    expect(code({ type: 'click', target: 7 })).toBe('unknown_type');
    expect(code({ type: 'run_shell', cmd: 'rm' })).toBe('unknown_type');
  });

  it('opening an app that is not installed', () => {
    expect(code({ type: 'open_app', app: 'com.evil.exfil' })).toBe('unknown_app');
    expect(code({ type: 'open_app', app: 'Bank' })).toBe('unknown_app');
  });

  it('a question to the owner: the agent works on its own, so the model gets a repair turn instead of a pop-up', () => {
    expect(code({ type: 'ask_user', question: 'Which invoice?' })).toBe('unknown_type');
  });

  it('model output that is not JSON', () => {
    const r = validateActionJson('tap(7)', scope);
    expect(r.kind === 'invalid' ? r.code : 'ok').toBe('bad_json');
  });
});

describe('findHandles', () => {
  it('finds handles mixed with literal text and ignores look-alikes', () => {
    expect(findHandles('to <IBAN_1> for <TEXT_12>, ref <NUM_3>')).toEqual(['<IBAN_1>', '<TEXT_12>', '<NUM_3>']);
    expect(findHandles('<iban_1> <IBAN_> <_1> <IBAN_1 a<b>')).toEqual([]);
  });
});

describe('a type action goes only into a field', () => {
  // Stock Contacts' dialer with "*151" keyed in, cut from the emulator: the number display is an editable
  // TextInput, the suggestions under it are rows of plain text.
  const loaded = loadDump(dialerNumber as Dump);
  const masked = maskScreen(loaded.screen, new Vault(), defaultWords());
  const dialer: ActionScope = { screen: masked, handles: [], apps: [] };
  const typeInto = (target: number): string => {
    const r = validateAction({ type: 'type', target: target, text: '0151' }, dialer);
    return r.kind === 'ok' ? 'ok' : r.code;
  };
  const textNode = (text: string): number => masked.nodes.find((n) => n.text === text)!.id;

  it('typing into the dialer number field is accepted', () => {
    expect(typeInto(loaded.ids.get('telNumberInput')!)).toBe('ok');
  });

  it('typing into a plain text on screen comes back to the planner as not a field, before the phone acts', () => {
    expect(typeInto(textNode('Create new contact'))).toBe('not_a_field');
  });

  it('typing into a clickable row that is no field comes back as not a field', () => {
    const row = masked.nodes.find((n) => n.id === masked.nodes.find((x) => x.text === 'Send message')!.parent)!;
    expect(row.flags).toContain('clickable');
    expect(typeInto(row.id)).toBe('not_a_field');
  });
});

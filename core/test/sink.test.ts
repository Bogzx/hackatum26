import { describe, expect, it } from 'vitest';
import { classifyField, nearestLabel } from '../src/fieldkind';
import { FakeUserChannel } from '../src/fakes/others';
import { defaultWords, maskText } from '../src/masker';
import { RawScreen } from '../src/result';
import { restoreType } from '../src/restore';
import { Vault } from '../src/vault';
import bankForm from './fixtures/bank-form.json';
import bankHome from './fixtures/bank-home.json';
import bankSearch from './fixtures/bank-search.json';
import chatThread from './fixtures/chat-thread.json';
import { Dump, loadDump, LoadedScreen } from './support/dump';

const form = loadDump(bankForm as Dump);
const home = loadDump(bankHome as Dump);
const chat = loadDump(chatThread as Dump);
const search = loadDump(bankSearch as Dump);

function seeded(): Vault {
  const vault = new Vault();
  maskText(
    'transfer 850.00 EUR to Maria Nowak, IBAN DE89 3704 0044 0532 0130 00',
    vault,
    defaultWords(),
    { app: 'org.example.chat', node: 7, fieldKind: 'unknown' },
  );
  return vault; // <AMOUNT_1>, <TEXT_1> = Maria Nowak, <IBAN_1>
}

function id(s: LoadedScreen, name: string): number {
  const v = s.ids.get(name);
  if (v === undefined) throw new Error('no ' + name);
  return v;
}

async function typeInto(s: LoadedScreen, field: string, text: string, user: FakeUserChannel, screen?: RawScreen) {
  return restoreType({ type: 'type', target: id(s, field), text }, screen ?? s.screen, seeded(), user);
}

describe('field kinds on the real fixture trees', () => {
  it('classifies the transfer form, the search box and the chat composer', () => {
    const kinds = ['field_name', 'field_iban', 'field_amount', 'field_reference'].map((f) =>
      classifyField(form.screen.nodes[id(form, f)], form.screen),
    );
    expect(kinds).toEqual(['name', 'iban', 'amount', 'message']);
    expect(classifyField(home.screen.nodes[id(home, 'home_search')], home.screen)).toBe('search');
    expect(classifyField(chat.screen.nodes[id(chat, 'composer_input')], chat.screen)).toBe('message');
  });
});

describe('sink policy: real values go only where that kind of value belongs', () => {
  it('an IBAN handle typed into the IBAN field types the real IBAN', async () => {
    const user = new FakeUserChannel([], false, -1);
    const r = await typeInto(form, 'field_iban', '<IBAN_1>', user);
    expect(r.kind).toBe('ok');
    if (r.kind === 'ok') expect(r.action.value).toBe('DE89 3704 0044 0532 0130 00');
    expect(user.approvals).toEqual([]);
  });

  it('the recipient name and the amount go into their fields; literal words stay as typed', async () => {
    const user = new FakeUserChannel([], false, -1);
    const name = await typeInto(form, 'field_name', '<TEXT_1>', user);
    const amount = await typeInto(form, 'field_amount', '<AMOUNT_1>', user);
    const literal = await typeInto(form, 'field_reference', 'Rent November', user);
    expect(name.kind === 'ok' && name.action.value).toBe('Maria Nowak');
    expect(amount.kind === 'ok' && amount.action.value).toBe('850.00 EUR');
    expect(literal.kind === 'ok' && literal.action.value).toBe('Rent November');
  });

  it('an IBAN into a search box is refused unless the user approves, and the phone shows the refusal', async () => {
    const user = new FakeUserChannel([], false, -1);
    const r = await typeInto(home, 'home_search', 'find <IBAN_1>', user);
    expect(r.kind === 'refused' && r.code).toBe('denied');
    expect(user.approvals.map((a) => a.fieldKind)).toEqual(['search']);
    expect(user.refusals.map((n) => n.handle)).toEqual(['<IBAN_1>']);
  });

  it('an IBAN into a chat message is refused unless approved', async () => {
    const user = new FakeUserChannel([], false, -1);
    const r = await typeInto(chat, 'composer_input', 'my IBAN is <IBAN_1>', user);
    expect(r.kind === 'refused' && r.code).toBe('denied');
  });

  it('with the user approval on the phone, the value goes into the message', async () => {
    const user = new FakeUserChannel([], true, -1);
    const r = await typeInto(chat, 'composer_input', 'my IBAN is <IBAN_1>', user);
    expect(r.kind === 'ok' && r.action.value).toBe('my IBAN is DE89 3704 0044 0532 0130 00');
  });

  it('a value of the wrong kind for a typed field is refused without asking', async () => {
    const user = new FakeUserChannel([], true, -1);
    const intoAmount = await typeInto(form, 'field_amount', '<IBAN_1>', user);
    const intoIban = await typeInto(form, 'field_iban', '<TEXT_1>', user);
    expect(intoAmount.kind === 'refused' && intoAmount.code).toBe('wrong_field');
    expect(intoIban.kind === 'refused' && intoIban.code).toBe('wrong_field');
    expect(user.approvals).toEqual([]);
  });

  it('a refusal note for the planner names handles and kinds, never the value', async () => {
    const user = new FakeUserChannel([], false, -1);
    const r = await typeInto(home, 'home_search', '<IBAN_1>', user);
    expect(r.kind).toBe('refused');
    expect(JSON.stringify(r)).not.toContain('3704');
    expect(JSON.stringify(user.refusals)).not.toContain('3704');
  });
});

describe('the approval on the phone names the field the value would go into', () => {
  it('an IBAN for the bank\'s search box asks about "Search transactions", not the "New transfer" button above it', async () => {
    const user = new FakeUserChannel([], false, -1);
    const r = await typeInto(search, 'home_search', '<IBAN_1>', user);
    expect(user.approvals.map((a) => [a.fieldKind, a.fieldLabel])).toEqual([['search', 'Search transactions']]);
    expect(r.kind === 'refused' && r.code).toBe('denied');
  });

  it('a button between the search box and the balance means the box has no visible label, not the balance', () => {
    const box = search.screen.nodes[id(search, 'home_search')];
    expect(nearestLabel(box, search.screen)).toBe('');
    expect(classifyField(box, search.screen)).toBe('search');
  });
});

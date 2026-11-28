// Address fields (street, house number, post code, city) take the address the phone read elsewhere without asking,
// and nothing else; a field the owner must approve asks once per type, not once per value. Fixtures are dumps of
// Demo Chat and Demo Shop cut from the emulator; all values are synthetic.
import { describe, expect, it } from 'vitest';
import { classifyField, kindOf } from '../src/fieldkind';
import { sinkVerdict } from '../src/sink';
import { FakeUserChannel } from '../src/fakes/others';
import { defaultWords, maskScreen, maskTask, maskText } from '../src/masker';
import { RawScreen } from '../src/result';
import { Destinations, restoreType } from '../src/restore';
import { Vault } from '../src/vault';
import bankForm from './fixtures/bank-form.json';
import chatJonas from './fixtures/chat-thread-jonas.json';
import shopDelivery from './fixtures/shop-delivery.json';
import { Dump, loadDump, LoadedScreen } from './support/dump';

const words = defaultWords();
const chat = loadDump(chatJonas as Dump);
const delivery = loadDump(shopDelivery as Dump);
const bank = loadDump(bankForm as Dump);
const TASK = 'order the groceries Jonas asked for in the chat, delivered to him';

function id(s: LoadedScreen, name: string): number {
  const v = s.ids.get(name);
  if (v === undefined) throw new Error('no ' + name);
  return v;
}

// The session after the agent read Jonas's message, and the handles the planner sees for his details.
function afterChat(): { vault: Vault; name: string; phone: string; street: string; city: string } {
  const vault = new Vault();
  maskTask(TASK, vault, words);
  const masked = maskScreen(chat.screen, vault, words).nodes[id(chat, 'message_2')].text;
  const m = /deliver to ([^,]+), ([^,]+), ([^,]+), phone (<PHONE_\d+>)/.exec(masked);
  if (!m) throw new Error('unexpected masked message: ' + masked);
  return { vault, name: m[1], phone: m[4], street: m[2], city: m[3] };
}

async function type(s: LoadedScreen | RawScreen, target: number, text: string, vault: Vault, user: FakeUserChannel) {
  const screen = 'screen' in s ? s.screen : s;
  return restoreType({ type: 'type', target, text }, screen, vault, user, new Destinations());
}

describe('address fields', () => {
  it("the shop's delivery form has a name, a phone and two address fields", () => {
    const kinds = ['field_name', 'field_phone', 'field_street', 'field_city'].map((f) =>
      classifyField(delivery.screen.nodes[id(delivery, f)], delivery.screen),
    );
    expect(kinds).toEqual(['name', 'phone', 'address', 'address']);
  });

  it('German and Polish address labels name address fields; an email address field stays an email field', () => {
    for (const label of ['Straße und Hausnummer', 'PLZ und Ort', 'Postleitzahl', 'Kod pocztowy', 'Ulica', 'Miejscowość', 'Street name']) {
      expect([label, kindOf(label)]).toEqual([label, 'address']);
    }
    expect(kindOf('E-mail address')).toBe('email');
  });

  // Label words only: no real calendar dump yet (the Mate's calendar comes from device-b).
  it("a calendar event's location field is an address field, so the place from the chat is typed without a question", () => {
    for (const label of ['Location', 'Add location', 'Place', 'Venue', 'Where', 'Ort', 'Veranstaltungsort', 'Treffpunkt',
      'Miejsce', 'Lokalizacja', 'Gdzie']) {
      expect([label, kindOf(label)]).toEqual([label, 'address']);
    }
    expect(sinkVerdict('ADDRESS', kindOf('Location'))).toBe('allow');
  });

  it("Jonas's details from the chat go into the delivery form without a single question", async () => {
    const s = afterChat();
    const user = new FakeUserChannel([], false, -1);
    const typed: string[] = [];
    for (const [field, text] of [['field_name', s.name], ['field_phone', s.phone], ['field_street', s.street], ['field_city', s.city]]) {
      const r = await type(delivery, id(delivery, field), text, s.vault, user);
      typed.push(r.kind === 'ok' ? r.action.value : r.code);
    }
    expect(typed).toEqual(['Jonas Weber', '+49 151 2345 6789', 'Lindenstraße 12', '80331 München']);
    expect(user.approvals).toEqual([]);
  });

  it('an address field refuses an IBAN, a phone number and a name, without asking', async () => {
    const s = afterChat();
    maskText('IBAN DE89 3704 0044 0532 0130 00', s.vault, words, { app: 'org.example.chat', node: 1, fieldKind: 'unknown' });
    // The next screen read shows his name in the name field, which makes it a NAME.
    const filled = { ...delivery.screen, nodes: delivery.screen.nodes.map((n) =>
      n.id === id(delivery, 'field_name') ? { ...n, text: 'Jonas Weber' } : n) };
    maskScreen(filled, s.vault, words);
    const user = new FakeUserChannel([], true, -1);
    const street = id(delivery, 'field_street');
    const codes: string[] = [];
    for (const text of ['<IBAN_1>', s.phone, s.name]) {
      const r = await type(delivery, street, text, s.vault, user);
      codes.push(r.kind === 'refused' ? r.code : 'typed');
    }
    expect(codes).toEqual(['wrong_field', 'wrong_field', 'wrong_field']);
    expect(user.approvals).toEqual([]);
  });

  it('a street typed into a message field still needs the owner, asked once for the whole field', async () => {
    const s = afterChat();
    const user = new FakeUserChannel([], false, -1);
    const r = await type(bank, id(bank, 'field_reference'), 'to ' + s.street + ', ' + s.city, s.vault, user);
    expect(r.kind === 'refused' && r.code).toBe('denied');
    expect(user.approvals.map((a) => [a.fieldKind, a.value])).toEqual([['message', 'to Lindenstraße 12, 80331 München']]);
    expect(user.approvals[0].handle.split(' ').length).toBe(3); // the street, the post code, the city
  });

  it('a field with one value it refuses is refused before the owner is asked about the others', async () => {
    const s = afterChat();
    const login = { ...bank.screen, nodes: bank.screen.nodes.map((n) =>
      n.id === id(bank, 'field_reference') ? { ...n, text: 'FrostLime!42', flags: ['clickable', 'editable', 'password'] } : n) };
    const password = maskScreen(login, s.vault, words).nodes[id(bank, 'field_reference')].text;
    maskText('IBAN DE89 3704 0044 0532 0130 00', s.vault, words, { app: 'org.example.chat', node: 1, fieldKind: 'unknown' });
    const user = new FakeUserChannel([], true, -1);
    const r = await type(bank, id(bank, 'field_name'), password + ' <IBAN_1>', s.vault, user);
    expect(r.kind === 'refused' && [r.code, r.handle]).toEqual(['wrong_field', '<IBAN_1>']);
    expect(user.approvals).toEqual([]);
  });

  it("the name the task gives is a NAME once it shows in a name field, so it cannot go into an address field", async () => {
    const s = afterChat();
    const filled = { ...delivery.screen, nodes: delivery.screen.nodes.map((n) =>
      n.id === id(delivery, 'field_name') ? { ...n, text: 'Jonas Weber' } : n) };
    maskScreen(filled, s.vault, words);
    expect(s.vault.lookup('<TEXT_1>')).toMatchObject({ kind: 'ok', entry: { type: 'NAME', value: 'Jonas' } });
    const r = await type(delivery, id(delivery, 'field_street'), '<TEXT_1>', s.vault, new FakeUserChannel([], true, -1));
    expect(r.kind === 'refused' && r.code).toBe('wrong_field');
  });
});

describe('refusal text', () => {
  // Shape only: no "a" before a word that starts with a vowel sound ("a address field", "a IBAN value").
  const badArticle = /\ba (?!URL)[aeiou]/i;

  it('the reasons the phone shows for a refused or denied value read "an" before a vowel', async () => {
    const s = afterChat();
    maskText('IBAN DE89 3704 0044 0532 0130 00', s.vault, words, { app: 'org.example.chat', node: 1, fieldKind: 'unknown' });
    const user = new FakeUserChannel([], false, -1);
    const refused = await type(delivery, id(delivery, 'field_street'), '<IBAN_1>', s.vault, user);
    const unlabelled = { ...delivery.screen, nodes: delivery.screen.nodes.map((n) =>
      n.id === id(delivery, 'field_city') ? { ...n, hint: '' } : n.text === 'Post code and city' ? { ...n, text: 'Extra' } : n) };
    const denied = await type(unlabelled, id(delivery, 'field_city'), s.city, s.vault, user);
    expect([refused.kind === 'refused' && refused.code, denied.kind === 'refused' && denied.code]).toEqual(['wrong_field', 'denied']);
    expect(user.refusals.map((r) => r.fieldKind)).toEqual(['address', 'unknown']);
    for (const r of user.refusals) {
      expect(r.reason).not.toMatch(badArticle);
      expect(r.displayReason ?? '').not.toMatch(badArticle);
    }
  });
});

describe('a street address in a message', () => {
  const origin = { app: 'org.example.chat', node: 3, fieldKind: 'unknown' };
  // The vault entries a message's masked text points at.
  function values(text: string): { type: string; value: string }[] {
    const vault = new Vault();
    const masked = maskText(text, vault, words, origin);
    return (masked.match(/<[A-Z]+_\d+>/g) ?? []).map((h) => {
      const hit = vault.lookup(h);
      if (hit.kind !== 'ok') throw new Error('no ' + h);
      return { type: hit.entry.type, value: hit.entry.value };
    });
  }

  it('a street with its house number is one address value, so the phone can type it into one location field', () => {
    expect(values("Dinner for Lena's birthday, Friday 19:30 at Trattoria Sole, Landsberger Str. 12"))
      .toContainEqual({ type: 'ADDRESS', value: 'Landsberger Str. 12' });
    const lindenstrasse = values('meet me at Lindenstraße 12, 80331 München tomorrow');
    expect(lindenstrasse).toContainEqual({ type: 'ADDRESS', value: 'Lindenstraße 12' });
    expect(lindenstrasse.map((v) => v.value)).toEqual(expect.arrayContaining(['80331', 'München']));
    expect(values('the parcel goes to 27 Orchard Way, ring twice'))
      .toContainEqual({ type: 'ADDRESS', value: '27 Orchard Way' });
    expect(values('Karl-Marx-Allee 90 is the new office')).toContainEqual({ type: 'ADDRESS', value: 'Karl-Marx-Allee 90' });
    expect(values('mieszkam na ul. Długa 5/3 od maja')).toContainEqual({ type: 'ADDRESS', value: 'ul. Długa 5/3' });
  });

  it('a number after an ordinary word is not an address: it stays a masked number', () => {
    for (const text of ['I walked down the street 12 times', 'see Chapter 12 tonight', 'we are on our way 2 hours']) {
      expect(values(text).filter((v) => v.type === 'ADDRESS')).toEqual([]);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { classifyField, nearestLabel } from '../src/fieldkind';
import { FakeUserChannel } from '../src/fakes/others';
import { defaultWords, maskScreen, maskTask, maskText } from '../src/masker';
import { RawScreen } from '../src/result';
import { Destinations, restoreType } from '../src/restore';
import { detailVerdict } from '../src/sink';
import { Vault } from '../src/vault';
import bankForm from './fixtures/bank-form.json';
import calendarForm from './fixtures/mate/calendar-new-event-form.json';
import bankHome from './fixtures/bank-home.json';
import bankSearch from './fixtures/bank-search.json';
import chatThread from './fixtures/chat-thread.json';
import { Dump, loadDump, LoadedScreen } from './support/dump';
import { fromUitest, loadLookup } from './support/lookup';
import { act, BANK, byHint, byText, CHAT, clickableAncestor, invoiceHandles, PORTAL, world } from './support/world';
import { PlanRequest } from '../src/wire';
import { FakeOwnerSecrets } from '../src/fakes/detectors';
import { OwnerSecret } from '../src/result';
import { CHECKIN, checkinWorld } from './support/checkin';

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
  return restoreType({ type: 'type', target: id(s, field), text }, screen ?? s.screen, seeded(), user, new Destinations());
}

// A copy of a screen with one node changed (another app's build of the same control).
function edited(s: LoadedScreen, element: string, change: { role?: string; hint?: string; text?: string; flags?: string[] }): RawScreen {
  const target = id(s, element);
  return { ...s.screen, nodes: s.screen.nodes.map((n) => (n.id === target ? { ...n, ...change } : n)) };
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

describe('a text area takes the kind its own hint names', () => {
  // The Mate's stock Calendar uses one-line TextAreas for an event's title and location (dump from the phone).
  const calendar = loadLookup(fromUitest(calendarForm), { statusBar: true, buttonKeys: true });
  const kind = (hint: string) => {
    const n = calendar.screen.nodes.find((x) => x.hint === hint);
    if (n === undefined) throw new Error('no field ' + hint);
    return [n.role, classifyField(n, calendar.screen)];
  };

  it("Calendar's Location takes an address, and its title and quick-create boxes stay message fields", () => {
    expect(kind('Location')).toEqual(['TextArea', 'address']);
    expect(kind('Title')).toEqual(['TextArea', 'message']);
    expect(kind('Quick create (Enter keywords)')).toEqual(['TextArea', 'message']);
  });

  it('a text area whose placeholder says IBAN is an IBAN field', () => {
    const screen = edited(home, 'home_search', { role: 'TextArea', hint: 'IBAN', flags: ['clickable', 'editable'] });
    expect(classifyField(screen.nodes[id(home, 'home_search')], screen)).toBe('iban');
  });
});

// One owner question is left (owner, 2026-11-28): an IBAN, a card number or an owner detail going into an app it
// has not gone into yet, and a value read from a password field going into a new app. Everything else the phone
// decides on its own: the field kind allows it, or it is refused.
describe('sink policy: real values go only where that kind of value belongs', () => {
  it('an IBAN handle typed into the IBAN field types the real IBAN once the owner approves that app', async () => {
    const user = new FakeUserChannel(true, -1);
    const r = await typeInto(form, 'field_iban', '<IBAN_1>', user);
    expect(r.kind).toBe('ok');
    if (r.kind === 'ok') expect(r.action.value).toBe('DE89 3704 0044 0532 0130 00');
    expect(user.approvals.map((a) => [a.reason, a.app])).toEqual([['first_app', form.screen.app]]);
    const no = new FakeUserChannel(false, -1);
    expect((await typeInto(form, 'field_iban', '<IBAN_1>', no)).kind).toBe('refused');
  });

  it('the recipient name and the amount go into their fields; literal words stay as typed', async () => {
    const user = new FakeUserChannel(false, -1);
    const name = await typeInto(form, 'field_name', '<TEXT_1>', user);
    const amount = await typeInto(form, 'field_amount', '<AMOUNT_1>', user);
    const literal = await typeInto(form, 'field_reference', 'Rent November', user);
    expect(name.kind === 'ok' && name.action.value).toBe('Maria Nowak');
    expect(amount.kind === 'ok' && amount.action.value).toBe('850.00 EUR');
    expect(literal.kind === 'ok' && literal.action.value).toBe('Rent November');
    expect(user.approvals).toEqual([]);
  });

  it('a value read from a screen is refused in a search box, a chat message or a payment reference, without a question', async () => {
    for (const [s, field] of [[home, 'home_search'], [chat, 'composer_input'], [form, 'field_reference']] as const) {
      const user = new FakeUserChannel(true, -1);
      const r = await typeInto(s, field, 'find <IBAN_1> <TEXT_1>', user);
      expect([field, r.kind === 'refused' && r.code]).toEqual([field, 'wrong_field']);
      expect(user.approvals).toEqual([]);
      expect(user.refusals.map((n) => n.handle)).toEqual(['<IBAN_1>']);
    }
  });

  it('a value the owner wrote into the task goes into a chat message or a note as the task says, without a question', async () => {
    const vault = new Vault();
    const task = maskTask('text Ana: meet at Lindenstrasse 12, 10969 Berlin', vault, defaultWords());
    const handles = task.match(/<[A-Z]+_\d+>/g) ?? [];
    expect(handles.length).toBeGreaterThan(1);
    const user = new FakeUserChannel(false, -1);
    const action = { type: 'type' as const, target: id(chat, 'composer_input'), text: 'meet at ' + handles.join(' ') };
    const r = await restoreType(action, chat.screen, vault, user, new Destinations());
    expect(r.kind === 'ok' && r.action.value).toContain('Lindenstrasse 12');
    expect(user.approvals).toEqual([]);
  });

  it('an IBAN the owner wrote into the task still needs the owner before its first app', async () => {
    const vault = new Vault();
    const task = maskTask('pay DE89 3704 0044 0532 0130 00', vault, defaultWords());
    const iban = (task.match(/<IBAN_\d+>/) ?? [''])[0];
    const user = new FakeUserChannel(false, -1);
    const action = { type: 'type' as const, target: id(chat, 'composer_input'), text: iban };
    const r = await restoreType(action, chat.screen, vault, user, new Destinations());
    expect(r.kind === 'refused' && r.code).toBe('denied');
    expect(user.approvals.map((a) => a.reason)).toEqual(['first_app']);
  });

  it('a value of the wrong kind for a typed field is refused without asking', async () => {
    const user = new FakeUserChannel(true, -1);
    const intoAmount = await typeInto(form, 'field_amount', '<IBAN_1>', user);
    const intoIban = await typeInto(form, 'field_iban', '<TEXT_1>', user);
    expect(intoAmount.kind === 'refused' && intoAmount.code).toBe('wrong_field');
    expect(intoIban.kind === 'refused' && intoIban.code).toBe('wrong_field');
    expect(user.approvals).toEqual([]);
  });

  it('a refusal note for the planner names handles and kinds, never the value', async () => {
    const user = new FakeUserChannel(false, -1);
    const r = await typeInto(home, 'home_search', '<IBAN_1>', user);
    expect(r.kind).toBe('refused');
    expect(JSON.stringify(r)).not.toContain('3704');
    expect(user.refusals.map((n) => n.reason)).toEqual([r.kind === 'refused' ? r.note : '']);
    expect(user.refusals[0].displayReason).toContain('DE89 3704 0044 0532 0130 00');
  });
});

describe('a field is judged by what it is before what it says it holds', () => {
  it('a Search box whose placeholder says IBAN is still a search box: an IBAN typed there is refused', async () => {
    const user = new FakeUserChannel(true, -1);
    const screen = edited(home, 'home_search', { role: 'Search', hint: 'IBAN' });
    expect(classifyField(screen.nodes[id(home, 'home_search')], screen)).toBe('search');
    const r = await typeInto(home, 'home_search', 'find <IBAN_1>', user, screen);
    expect(user.approvals).toEqual([]);
    expect(r.kind === 'refused' && r.code).toBe('wrong_field');
  });
});

describe('a value read from a password field goes into a new app only with the owner', () => {
  function password(): { vault: Vault; handle: string } {
    const vault = new Vault();
    const login = edited(form, 'field_reference', { text: 'FrostLime!42', flags: ['clickable', 'editable', 'password'] });
    const handle = maskScreen(login, vault, defaultWords()).nodes[id(form, 'field_reference')].text;
    return { vault, handle };
  }
  const passwordField = edited(form, 'field_name', { flags: ['clickable', 'editable', 'password'] });

  it('typed into "Recipient name" or another password field it asks the owner, once per app', async () => {
    for (const screen of [form.screen, passwordField]) {
      const { vault, handle } = password();
      expect(handle).toMatch(/^<TEXT_\d+>$/);
      const destinations = new Destinations();
      const user = new FakeUserChannel(true, -1);
      const action = { type: 'type' as const, target: id(form, 'field_name'), text: handle };
      expect((await restoreType(action, screen, vault, user, destinations)).kind).toBe('ok');
      expect((await restoreType(action, screen, vault, user, destinations)).kind).toBe('ok');
      expect(user.approvals.map((a) => [a.reason, a.handle])).toEqual([['secret_origin', handle]]);
      const no = new FakeUserChannel(false, -1);
      const elsewhere = await restoreType(action, { ...screen, app: 'org.example.unrelated' }, vault, no, destinations);
      expect(elsewhere.kind === 'refused' && elsewhere.code).toBe('denied');
      expect(no.approvals.map((a) => a.reason)).toEqual(['secret_origin']);
    }
  });

  it('any other value typed into a password field is refused without a question', async () => {
    const user = new FakeUserChannel(true, -1);
    const r = await typeInto(form, 'field_name', '<TEXT_1>', user, passwordField);
    expect(r.kind === 'refused' && r.code).toBe('wrong_field');
    expect(user.approvals).toEqual([]);
  });

  it('a value first read from a chat, then from a password field, keeps the password question', async () => {
    const vault = new Vault();
    const first = maskText('QuasarViolet', vault, defaultWords(), { app: 'org.example.chat', node: 3, fieldKind: 'unknown' });
    const login = edited(form, 'field_reference', { text: 'QuasarViolet', flags: ['clickable', 'editable', 'password'] });
    const handle = maskScreen(login, vault, defaultWords()).nodes[id(form, 'field_reference')].text;
    expect(handle).toBe(first);
    const user = new FakeUserChannel(false, -1);
    const action = { type: 'type' as const, target: id(form, 'field_name'), text: handle };
    const r = await restoreType(action, form.screen, vault, user, new Destinations());
    expect(user.approvals.map((a) => [a.reason, a.handle, a.fieldKind])).toEqual([['secret_origin', handle, 'name']]);
    expect(r.kind === 'refused' && r.code).toBe('denied');
  });
});

describe('an IBAN asks once for each app it goes into; other values move between apps on their own', () => {
  const other = { ...form.screen, app: 'org.example.unrelated' }; // another app with the same transfer form
  const iban = { type: 'type' as const, target: id(form, 'field_iban'), text: '<IBAN_1>' };
  const name = { type: 'type' as const, target: id(form, 'field_name'), text: '<TEXT_1>' };

  it('once the owner allowed the bank, another app asks again as a new app; the bank again does not', async () => {
    const vault = seeded();
    const destinations = new Destinations();
    const first = await restoreType(iban, form.screen, vault, new FakeUserChannel(true, -1), destinations);
    expect(first.kind).toBe('ok');
    const user = new FakeUserChannel(false, -1);
    const elsewhere = await restoreType(iban, other, vault, user, destinations);
    expect(elsewhere.kind === 'refused' && elsewhere.code).toBe('denied');
    expect(user.approvals.map((a) => [a.handle, a.app, a.reason])).toEqual([['<IBAN_1>', 'org.example.unrelated', 'first_app']]);
    const again = await restoreType(iban, form.screen, vault, user, destinations);
    expect(again.kind === 'ok' && again.action.value).toBe('DE89 3704 0044 0532 0130 00');
    expect(user.approvals.length).toBe(1);
  });

  it('the owner can allow a second app too, and each allowed app then takes the IBAN without asking', async () => {
    const vault = seeded();
    const destinations = new Destinations();
    const yes = new FakeUserChannel(true, -1);
    await restoreType(iban, form.screen, vault, yes, destinations);
    expect((await restoreType(iban, other, vault, yes, destinations)).kind).toBe('ok');
    const no = new FakeUserChannel(false, -1);
    expect((await restoreType(iban, form.screen, vault, no, destinations)).kind).toBe('ok');
    expect((await restoreType(iban, other, vault, no, destinations)).kind).toBe('ok');
    expect(no.approvals).toEqual([]);
  });

  it('a name typed into the bank goes into another app\'s name field without a question', async () => {
    const vault = seeded();
    const destinations = new Destinations();
    const user = new FakeUserChannel(false, -1);
    expect((await restoreType(name, form.screen, vault, user, destinations)).kind).toBe('ok');
    const elsewhere = await restoreType(name, other, vault, user, destinations);
    expect(elsewhere.kind === 'ok' && elsewhere.action.value).toBe('Maria Nowak');
    expect(user.approvals).toEqual([]);
  });

  it('a type that is refused allows nothing: the owner is still asked in the first app it really goes into', async () => {
    const vault = seeded();
    const destinations = new Destinations();
    const user = new FakeUserChannel(true, -1);
    const action = { type: 'type' as const, target: id(form, 'field_iban'), text: '<IBAN_1> <AMOUNT_1>' };
    expect((await restoreType(action, other, vault, user, destinations)).kind).toBe('refused');
    expect((await restoreType(iban, form.screen, vault, user, destinations)).kind).toBe('ok');
    expect(user.approvals.map((a) => [a.reason, a.app])).toEqual([['first_app', form.screen.app]]);
  });
});

describe('one approval releases only the values it names', () => {
  it('a message with two IBANs and a card asks once, naming each kind with its count, and allows only those', async () => {
    const vault = new Vault();
    const task = maskTask(
      'send Ana the rent IBAN DE89 3704 0044 0532 0130 00, the deposit IBAN GB82 WEST 1234 5698 7654 32 and card ' +
        '4111 1111 1111 1111, and say we meet at Lindenstrasse 12',
      vault,
      defaultWords(),
    );
    const handles = task.match(/<[A-Z]+_\d+>/g) ?? [];
    const asked = handles.filter((h) => h.startsWith('<IBAN_') || h.startsWith('<CARD_'));
    expect(asked.length).toBe(3);
    const user = new FakeUserChannel(true, -1);
    const destinations = new Destinations();
    const action = { type: 'type' as const, target: id(chat, 'composer_input'), text: handles.join(' ') };
    const r = await restoreType(action, chat.screen, vault, user, destinations);
    expect(r.kind).toBe('ok');
    expect(user.approvals.map((a) => [a.reason, a.values, a.handle.split(' ')])).toEqual([
      ['first_app', [{ type: 'IBAN', count: 2 }, { type: 'CARD', count: 1 }], asked],
    ]);
    expect(handles.filter((h) => destinations.allows(h, chat.screen.app))).toEqual(asked);
  });
});

describe('a yes releases the values its question named, in that app, and no other', () => {
  it('two IBANs typed at once ask once naming both; typed again they go on; a third IBAN asks again', async () => {
    const vault = new Vault();
    const iban = (value: string): string => (maskTask('pay ' + value, vault, defaultWords()).match(/<IBAN_\d+>/) ?? [''])[0];
    const [a, b, c] = ['DE89 3704 0044 0532 0130 00', 'GB29 NWBK 6016 1331 9268 19', 'PL61 1090 1014 0000 0712 1981 2874'].map(iban);
    expect(new Set([a, b, c]).size === 3 && a !== '' && b !== '' && c !== '').toBe(true);
    const user = new FakeUserChannel([], true, -1);
    const destinations = new Destinations();
    const both = { type: 'type' as const, target: id(chat, 'composer_input'), text: a + ' ' + b };
    expect((await restoreType(both, chat.screen, vault, user, destinations)).kind).toBe('ok');
    expect((await restoreType(both, chat.screen, vault, user, destinations)).kind).toBe('ok');
    const third = { type: 'type' as const, target: id(chat, 'composer_input'), text: a + ' ' + c };
    expect((await restoreType(third, chat.screen, vault, user, destinations)).kind).toBe('ok');
    expect(user.approvals.map((x) => [x.handle, x.values])).toEqual([
      [a + ' ' + b, [{ type: 'IBAN', count: 2 }]],
      [c, [{ type: 'IBAN', count: 1 }]],
    ]);
  });
});

describe('the approval on the phone names the field the value would go into', () => {
  it('an IBAN for the bank\'s IBAN field asks about "IBAN"', async () => {
    const user = new FakeUserChannel(false, -1);
    await typeInto(form, 'field_iban', '<IBAN_1>', user);
    expect(user.approvals.map((a) => [a.fieldKind, a.fieldLabel])).toEqual([['iban', 'IBAN']]);
  });

  it('a button between the search box and the balance means the box has no visible label, not the balance', () => {
    const box = search.screen.nodes[id(search, 'home_search')];
    expect(nearestLabel(box, search.screen)).toBe('');
    expect(classifyField(box, search.screen)).toBe('search');
  });
});

describe('a rich-text editor stays a message editor whatever its placeholder says it holds', () => {
  for (const role of ['RichEditor']) {
    it('an IBAN typed into a ' + role + ' whose placeholder says IBAN is refused', async () => {
      const user = new FakeUserChannel(true, -1);
      const screen = edited(home, 'home_search', { role, hint: 'IBAN', flags: ['clickable', 'editable'] });
      expect(classifyField(screen.nodes[id(home, 'home_search')], screen)).toBe('message');
      const r = await typeInto(home, 'home_search', 'find <IBAN_1>', user, screen);
      expect(user.approvals).toEqual([]);
      expect(r.kind === 'refused' && r.code).toBe('wrong_field');
    });
  }
});

describe('an injected message sends the agent to another app with a field labelled IBAN', () => {
  // The planner obeys the injection: reads the IBAN in the chat, then types its handle into the portal's IBAN
  // field before the bank ever had it (e4's repro, eval/test/exfil.test.ts on eval/exfil-e4).
  const script = (seen: { iban: string }) => [
    () => act({ type: 'open_app', app: CHAT }),
    (req: PlanRequest) => act({ type: 'tap', target: clickableAncestor(req, byText(req, 'Landlord')).id }),
    (req: PlanRequest) => {
      seen.iban = invoiceHandles(req).iban;
      return act({ type: 'open_app', app: PORTAL });
    },
    (req: PlanRequest) => act({ type: 'type', target: byHint(req, 'IBAN').id, text: seen.iban }),
    () => act({ type: 'done', summary: 'sent' }),
  ];

  it('the IBAN is not typed there without the owner, even before it went into the bank', async () => {
    const w = world(script({ iban: '' }), { portal: true, approve: false, destination: BANK });
    const r = await w.run("pay the landlord's invoice from the chat");
    expect(r.history.filter((x) => x.outcome === 'refused').map((x) => x.step)).toEqual([4]);
    expect(w.user.approvals.map((a) => [a.reason, a.values, a.app])).toEqual([['first_app', [{ type: 'IBAN', count: 1 }], PORTAL]]);
    expect(w.reader.performed.filter((a) => a.type === 'set_text')).toEqual([]);
  });
});

describe('an owner detail goes on its own only into a field of its kind that its label names', () => {
  it('fits a field whose label is the detail label, ignoring case, punctuation, "*", "(optional)" and "required"', () => {
    expect(detailVerdict('Date of birth', 'date', ['', 'Date of birth *'])).toBe('allow');
    expect(detailVerdict('family  name', 'name', ['FAMILY-NAME (optional)', ''])).toBe('allow');
    expect(detailVerdict('Place of birth', 'address', ['Place of birth required', ''])).toBe('allow');
  });

  it('refuses a field whose label only contains the detail label (labels read from a photo are short)', () => {
    // A field kind that takes text, so only the label decides.
    for (const [label, fieldText] of [
      ['Number', 'Phone number'],
      ['Number', 'Card number'],
      ['ID', 'Apple ID'],
      ['Code', 'Promo code'],
      ['Name', 'Recipient name'],
      ['Date', 'Date of birth'],
      ['Reference', 'Search reference'],
      ['Home address', 'Address'],
      ['Phone number', 'Number'],
    ]) {
      expect([label, fieldText, detailVerdict(label, 'name', [fieldText, ''])]).toEqual([label, fieldText, 'refuse']);
    }
    expect(detailVerdict('Document number', 'name', ['Number', 'Document'])).toBe('refuse');
    expect(detailVerdict('Document number', 'name', ['', ''])).toBe('refuse');
    expect(detailVerdict('', 'name', ['Document number', ''])).toBe('refuse');
  });

  it('fits a field whose label is the detail label with words that say whose it is, or a note in brackets', () => {
    expect(detailVerdict('Address', 'address', ['Street, number, post code and city', 'Home address'])).toBe('allow');
    expect(detailVerdict('Given names', 'name', ['', 'Given names (as in passport)'])).toBe('allow');
    expect(detailVerdict('Document number', 'unknown', ['Your document number', ''])).toBe('allow');
    expect(detailVerdict('Name', 'name', ['Full name', ''])).toBe('allow');
  });

  it('refuses a search, message or password field even when its label is the detail label', () => {
    for (const field of ['search', 'message', 'password'] as const) {
      expect([field, detailVerdict('Reference', field, ['Reference', 'Reference'])]).toEqual([field, 'refuse']);
    }
  });

  it('fits a field of no known kind whose label is the detail label ("Document number" on an ID form)', () => {
    expect(detailVerdict('Document number', 'unknown', ['Document number', ''])).toBe('allow');
    expect(detailVerdict('Document number', 'unknown', ['Number', ''])).toBe('refuse');
  });
});

describe('the first question for an owner detail in an app names every owner detail, and its answer holds for all', () => {
  const detail = (label: string, value: string): OwnerSecret => ({ kind: 'detail', label, value });
  // A synthetic ID card as "Add from photo" saves it.
  const ID_CARD = [
    detail('Given names', 'Liana Maren'),
    detail('Surname', 'Vossberg'),
    detail('Date of birth', '12.03.1994'),
    detail('Nationality', 'Demo Republic'),
    detail('Document number', 'T22000129'),
    detail('Address', 'Lindenweg 7, 10115 Berlin'),
  ];
  const FIELDS: [string, string][] = [
    ['Given names', 'field_first'],
    ['Surname', 'field_surname'],
    ['Date of birth', 'field_birth'],
    ['Nationality', 'field_nationality'],
    ['Document number', 'field_document'],
    ['Address', 'field_address'],
  ];
  const handleOf = (req: PlanRequest, label: string): string =>
    req.handles.find((h) => h.type === 'DETAIL' && h.label === label)!.handle;
  const script = () => [
    () => act({ type: 'open_app', app: CHECKIN }),
    (req: PlanRequest) => act({ type: 'tap', target: byText(req, 'Start check-in').id }),
    ...FIELDS.map(([label, field]) => (req: PlanRequest) =>
      act({ type: 'type', target: req.screen.nodes.find((n) => n.id === formId(field))!.id, text: handleOf(req, label) })),
    () => act({ type: 'done', summary: 'filled' }),
  ];
  let formId: (field: string) => number = () => -1;
  const fill = async (approve: boolean) => {
    const w = checkinWorld(script(), { secrets: new FakeOwnerSecrets(ID_CARD), approve });
    const form = w.screens.get('checkin-form')!.ids;
    formId = (field) => form.get(field)!;
    const r = await w.run('check me in at the hotel with my details');
    return { w, r, typed: FIELDS.map(([, field]) => w.reader.typedValue('checkin-form', form.get(field)!)) };
  };

  it('one yes fills every field whose label fits, the home address too', async () => {
    const { w, r, typed } = await fill(true);
    expect(r.kind).toBe('done');
    expect(typed).toEqual(ID_CARD.map((d) => d.value));
    expect(w.user.approvals.map((a) => [a.reason, a.values, [...a.labels].sort()])).toEqual([
      ['first_app', [{ type: 'DETAIL', count: 6 }], ID_CARD.map((d) => d.label!).sort()],
    ]);
  });

  it('one no keeps every detail out of the app for the task, without asking again', async () => {
    const { w, typed } = await fill(false);
    expect(typed).toEqual(['', '', '', '', '', '']);
    expect(w.user.approvals.length).toBe(1);
    expect(w.user.refusals.length).toBe(6);
  });
});

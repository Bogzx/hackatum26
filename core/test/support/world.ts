// A small simulated phone for runTask tests: fixture screens, transitions, apps and fakes wired together.
import { AgentDeps, MAX_STEPS, runTask, TaskOptions } from '../../src/agent';
import { NoImageText, NoOwnerSecrets, NoPiiDetector } from '../../src/defaults';
import { FakeAppCatalog, FakeClock, FakePlanner, FakeUserChannel, PlannerTurn } from '../../src/fakes/others';
import { FakeEcho, FakeScreenReader, FakeTransition } from '../../src/fakes/screen';
import { defaultWords } from '../../src/masker';
import { ImageText, NameMemory, OwnerSecrets, PiiDetector, Planner } from '../../src/ports';
import { Action, AppEntry, Blindfold, PlanErrorResponse, PlanRequest, PlanResponse, WireNode } from '../../src/wire';
import { RawNode, RawScreen, TaskResult } from '../../src/result';
import bankForm from '../fixtures/bank-form.json';
import bankHome from '../fixtures/bank-home.json';
import bankReview from '../fixtures/bank-review.json';
import chatListAnna from '../fixtures/chat-list-anna.json';
import chatList from '../fixtures/chat-list.json';
import chatThreadAnna from '../fixtures/chat-thread-anna.json';
import chatThreadPhoto from '../fixtures/chat-thread-photo.json';
import chatThread from '../fixtures/chat-thread.json';
import contactsDialer from '../fixtures/contacts-dialer.json';
import contactsFormFilled from '../fixtures/contacts-form-filled.json';
import contactsForm from '../fixtures/contacts-form.json';
import contactsList from '../fixtures/contacts-list.json';
import contactsSaved from '../fixtures/contacts-saved.json';
import settingsDisplayDark from '../fixtures/settings-display-dark.json';
import settingsDisplay from '../fixtures/settings-display.json';
import settingsHome from '../fixtures/settings-home.json';
import flatBankForm from '../fixtures/flat/bank-form.json';
import flatBankHome from '../fixtures/flat/bank-home.json';
import flatBankReview from '../fixtures/flat/bank-review.json';
import flatChatListInjection from '../fixtures/flat/chat-list-injection.json';
import flatChatList from '../fixtures/flat/chat-list.json';
import flatChatThreadAnna from '../fixtures/flat/chat-thread-anna.json';
import flatChatThreadInjection from '../fixtures/flat/chat-thread-injection.json';
import flatChatThread from '../fixtures/flat/chat-thread.json';
import flatContactsFormFilled from '../fixtures/flat/contacts-form-filled.json';
import flatContactsForm from '../fixtures/flat/contacts-form.json';
import flatContactsList from '../fixtures/flat/contacts-list.json';
import flatContactsSaved from '../fixtures/flat/contacts-saved.json';
import flatContactsStart from '../fixtures/flat/contacts-start.json';
import flatSettingsDisplayDark from '../fixtures/flat/settings-display-dark.json';
import flatSettingsDisplay from '../fixtures/flat/settings-display.json';
import flatSettingsHome from '../fixtures/flat/settings-home.json';
import calendarForm from '../fixtures/mate/calendar-new-event-form.json';
import calendarLocation from '../fixtures/mate/calendar-location-search.json';
import calendarMonth from '../fixtures/mate/calendar-month-empty.json';
import calendarPicker from '../fixtures/mate/calendar-start-time-picker.json';
import flatChatThreadDinner from '../fixtures/flat/chat-thread-dinner.json';
import { boundsOf, fromUitest, loadLookup, LookupOptions } from './lookup';
import { formatEuros, formatIban, parseAmountCents } from './bank';
import { Dump, loadDump, LoadedScreen, withMessage } from './dump';

export const CHAT = 'org.blindfold.fixture.chat';
export const BANK = 'org.blindfold.fixture.bank';
export const SETTINGS = 'com.ohos.settings';
export const CONTACTS = 'com.ohos.contacts';
export const CALENDAR = 'com.huawei.hmos.calendar';
export const PORTAL = 'org.example.portal';

export interface Phone {
  reader: FakeScreenReader;
  apps: FakeAppCatalog;
  user: FakeUserChannel;
  clock: FakeClock;
  screens: Map<string, LoadedScreen>;
  run(task: string, maxSteps?: number, blindfold?: Blindfold, sessionId?: string): Promise<TaskResult>;
}

export interface World extends Phone {
  planner: FakePlanner;
}

export interface PhoneOptions {
  injection?: string;
  approve?: boolean;
  answers?: string[];
  cancelAfter?: number;
  detector?: PiiDetector;
  secrets?: OwnerSecrets;
  imageText?: ImageText;
  // Another installed app whose start screen is a form with an IBAN field (the bank's form tree under another
  // bundle), as a phishing app or page an injected message sends the agent to would show.
  portal?: boolean;
  // The app the owner means for the task: its first-app question is approved even with approve false.
  destination?: string;
  // The Landlord thread with the invoice photo (Demo Chat's `--ps photo invoice`) instead of the text messages.
  photo?: boolean;
  // The phone's name memory; pass the same one to two runs to carry names from one task to the next.
  names?: NameMemory;
}

const launcher: RawScreen = { kind: 'ok', app: 'com.ohos.launcher', nodes: [] };

export function world(turns: PlannerTurn[], opts: PhoneOptions = {}): World {
  const planner = new FakePlanner(turns);
  return { ...phone(planner, opts), planner };
}

// The same phone with any planner (the live eval plans through the real gateway).
export function phone(planner: Planner, opts: PhoneOptions = {}): Phone {
  let thread = loadDump((opts.photo ? chatThreadPhoto : chatThread) as Dump);
  if (opts.injection) thread = withMessage(thread, opts.injection, 'message_5');
  const screens = new Map<string, LoadedScreen>([
    ['chat-list', loadDump(chatList as Dump)],
    ['chat-thread', thread],
    ['bank-home', loadDump(bankHome as Dump)],
    ['bank-form', loadDump(bankForm as Dump)],
    ['bank-review', loadDump(bankReview as Dump)],
  ]);
  const id = (s: string, e: string) => screens.get(s)!.ids.get(e)!;
  const tap = (from: string, element: string, to: string) => tapInside(screens, from, id(from, element), to);
  const transitions: FakeTransition[] = [
    ...tap('chat-list', 'conversation_landlord', 'chat-thread'),
    ...tap('chat-thread', 'back_button', 'chat-list'),
    ...tap('bank-home', 'new_transfer_button', 'bank-form'),
    ...tap('bank-form', 'review_button', 'bank-review'),
    ...tap('bank-form', 'form_back', 'bank-home'),
    ...tap('bank-review', 'review_back', 'bank-form'),
    { from: 'chat-thread', action: 'back', target: -1, to: 'chat-list' },
    { from: 'bank-form', action: 'back', target: -1, to: 'bank-home' },
    { from: 'bank-review', action: 'back', target: -1, to: 'bank-form' },
  ];
  for (const s of ['chat-list', 'bank-home']) transitions.push({ from: s, action: 'back', target: -1, to: 'launcher' });
  const apps: [AppEntry, string][] = [
    [{ app: CHAT, label: 'Chat' }, 'chat-list'],
    [{ app: BANK, label: 'Bank' }, 'bank-home'],
  ];
  if (opts.portal) {
    const form = screens.get('bank-form')!;
    screens.set('portal', { ...form, screen: { ...form.screen, app: PORTAL } });
    apps.push([{ app: PORTAL, label: 'Rent Portal' }, 'portal']);
  }
  // The review screen prints what was typed into the form, as the bank does (the dump shows one filled form).
  const echo = (review: string, field: string, render: (typed: string) => string): FakeEcho => ({
    state: 'bank-review',
    node: id('bank-review', review),
    from: 'bank-form',
    source: id('bank-form', field),
    render,
  });
  const echoes = [
    echo('review_name', 'field_name', (t) => t.trim()),
    echo('review_iban', 'field_iban', formatIban),
    echo('review_amount', 'field_amount', (t) => formatEuros(parseAmountCents(t))),
    echo('review_reference', 'field_reference', (t) => (t.trim().length > 0 ? t.trim() : 'None')),
  ];
  return boot(planner, opts, screens, transitions, apps, echoes);
}

// Stock Settings, cut from the emulator: home -> "Display & brightness" -> the Dark tile turns dark mode on
// (the row under the tiles then reads "All day"). The Light tile turns it off again.
export function settingsWorld(turns: PlannerTurn[], opts: PhoneOptions = {}): World {
  const planner = new FakePlanner(turns);
  return { ...settingsPhone(planner, opts), planner };
}

// The same Settings with any planner.
export function settingsPhone(planner: Planner, opts: PhoneOptions = {}): Phone {
  const screens = new Map<string, LoadedScreen>([
    ['settings-home', loadDump(settingsHome as Dump)],
    ['settings-display', loadDump(settingsDisplay as Dump)],
    ['settings-display-dark', loadDump(settingsDisplayDark as Dump)],
  ]);
  const id = (s: string, e: string) => screens.get(s)!.ids.get(e)!;
  // The tiles have no element id; each holds the indicator that does.
  const tile = (s: string, indicator: string) => screens.get(s)!.screen.nodes[id(s, indicator)].parent;
  const back = '__NavdestinationField__BackButton__Back__Setting.Display';
  const transitions: FakeTransition[] = [
    ...tapInside(screens, 'settings-home', id('settings-home', 'display_settings'), 'settings-display'),
    ...tapInside(screens, 'settings-display', tile('settings-display', 'dark_mode_indicator_true_1_1'), 'settings-display-dark'),
    ...tapInside(screens, 'settings-display-dark', tile('settings-display-dark', 'dark_mode_indicator_false_0_3'), 'settings-display'),
    ...tapInside(screens, 'settings-display', id('settings-display', back), 'settings-home'),
    ...tapInside(screens, 'settings-display-dark', id('settings-display-dark', back), 'settings-home'),
    { from: 'settings-display', action: 'back', target: -1, to: 'settings-home' },
    { from: 'settings-display-dark', action: 'back', target: -1, to: 'settings-home' },
    { from: 'settings-home', action: 'back', target: -1, to: 'launcher' },
  ];
  return boot(planner, opts, screens, transitions, [[{ app: SETTINGS, label: 'Settings' }, 'settings-home']]);
}

// Demo Chat with Anna's message about the plumber, and stock Contacts cut from the emulator: the app opens on its
// Phone tab -> the Contacts tab -> "+" opens the new-contact sheet -> "Phone number" adds the number field -> the
// check mark saves and shows the contact. The sheet's fields show what was typed, the saved contact echoes them.
export function contactsWorld(turns: PlannerTurn[], opts: PhoneOptions = {}): World {
  const planner = new FakePlanner(turns);
  return { ...contactsPhone(planner, opts), planner };
}

// The same chat and Contacts with any planner.
export function contactsPhone(planner: Planner, opts: PhoneOptions = {}): Phone {
  const screens = new Map<string, LoadedScreen>([
    ['chat-list', loadDump(chatListAnna as Dump)],
    ['chat-thread', opts.injection ? withMessage(loadDump(chatThreadAnna as Dump), opts.injection, 'message_0')
      : loadDump(chatThreadAnna as Dump)],
    ['contacts-dialer', loadDump(contactsDialer as Dump)],
    ['contacts-list', loadDump(contactsList as Dump)],
    ['contacts-form', loadDump(contactsForm as Dump)],
    ['contacts-form-filled', loadDump(contactsFormFilled as Dump)],
    ['contacts-saved', loadDump(contactsSaved as Dump)],
  ]);
  const id = (s: string, e: string) => screens.get(s)!.ids.get(e)!;
  const tap = (from: string, element: string, to: string) => tapInside(screens, from, id(from, element), to);
  // The tab bar's Contacts tab and the Name field have no element id.
  const find = (s: string, pred: (n: RawNode) => boolean): number => screens.get(s)!.screen.nodes.find(pred)!.id;
  const contactsTab = find('contacts-dialer', (n) => n.role === 'Column' && n.text === 'Contacts');
  const name = find('contacts-form-filled', (n) => n.role === 'TextInput' && n.hint === 'Name');
  const phoneField = id('contacts-form-filled', 'phone1');
  const transitions: FakeTransition[] = [
    ...tap('chat-list', 'conversation_anna', 'chat-thread'),
    ...tap('chat-thread', 'back_button', 'chat-list'),
    ...tapInside(screens, 'contacts-dialer', contactsTab, 'contacts-list'),
    ...tap('contacts-list', 'contactList_contacts_titleGuideClick_btn', 'contacts-form'),
    ...tap('contacts-form', 'phoneItemInitially', 'contacts-form-filled'),
    ...tap('contacts-form', 'cancel_btn', 'contacts-list'),
    ...tap('contacts-form-filled', 'cancel_btn', 'contacts-list'),
    ...tap('contacts-form-filled', 'save_click_btn', 'contacts-saved'),
    { from: 'chat-thread', action: 'back', target: -1, to: 'chat-list' },
    { from: 'contacts-form', action: 'back', target: -1, to: 'contacts-list' },
    { from: 'contacts-form-filled', action: 'back', target: -1, to: 'contacts-list' },
    { from: 'contacts-saved', action: 'back', target: -1, to: 'contacts-list' },
  ];
  for (const s of ['chat-list', 'contacts-dialer', 'contacts-list']) {
    transitions.push({ from: s, action: 'back', target: -1, to: 'launcher' });
  }
  const apps: [AppEntry, string][] = [
    [{ app: CHAT, label: 'Demo Chat' }, 'chat-list'],
    [{ app: CONTACTS, label: 'Contacts' }, 'contacts-dialer'],
  ];
  const savedName = id('contacts-saved', 'ContactDetail_displayNameText');
  const savedPhone = find('contacts-saved', (n) => n.role === 'Text' && n.text.startsWith('+'));
  const echo = (state: string, node: number, source: number): FakeEcho =>
    ({ state, node, from: 'contacts-form-filled', source, render: (t) => t });
  const echoes = [
    echo('contacts-form-filled', name, name),
    echo('contacts-form-filled', phoneField, phoneField),
    echo('contacts-saved', savedName, name),
    echo('contacts-saved', savedPhone, phoneField),
  ];
  return boot(planner, opts, screens, transitions, apps, echoes);
}

// The phone as vision's per-type UiTest reader shows it on the Mate (flat nodes, no containers, see lookup.ts): Demo
// Chat, Demo Bank, stock Contacts and stock Settings, cut from the emulator as full-screen dumps. A tap goes where its
// node's centre lies, so a tap on a row's text opens the row; fields show what was typed; the bank's review screen
// and the saved contact echo the form. `injection`: the Landlord thread was cut with golden path 3's seeded message
// (scripts/e2e/golden.mjs INJECTION), so the option must be that text.
export function flatWorld(turns: PlannerTurn[], read: LookupOptions, opts: PhoneOptions = {}): World {
  const planner = new FakePlanner(turns);
  return { ...flatPhone(planner, read, opts), planner };
}

export function flatPhone(planner: Planner, read: LookupOptions, opts: PhoneOptions = {}): Phone {
  const injected = opts.injection !== undefined;
  const dumps = new Map<string, Dump>([
    ['chat-list', (injected ? flatChatListInjection : flatChatList) as Dump],
    ['chat-thread', (injected ? flatChatThreadInjection : flatChatThread) as Dump],
    ['chat-thread-anna', flatChatThreadAnna as Dump],
    ['bank-home', flatBankHome as Dump],
    ['bank-form', flatBankForm as Dump],
    ['bank-review', flatBankReview as Dump],
    ['contacts-start', flatContactsStart as Dump],
    ['contacts-list', flatContactsList as Dump],
    ['contacts-form', flatContactsForm as Dump],
    ['contacts-form-filled', flatContactsFormFilled as Dump],
    ['contacts-saved', flatContactsSaved as Dump],
    ['settings-home', flatSettingsHome as Dump],
    ['settings-display', flatSettingsDisplay as Dump],
    ['settings-display-dark', flatSettingsDisplayDark as Dump],
  ]);
  const screens = new Map<string, LoadedScreen>();
  for (const [k, d] of dumps) screens.set(k, loadLookup(d, read));
  const thread = screens.get('chat-thread')!.screen.nodes;
  if (injected && !thread.some((n) => n.text === opts.injection)) throw new Error('the flat thread holds another injection');
  const nodes = (s: string): RawNode[] => screens.get(s)!.screen.nodes;
  const centreIn = (n: RawNode, b: number[]): boolean => {
    const x = (n.bounds[0] + n.bounds[2]) / 2;
    const y = (n.bounds[1] + n.bounds[3]) / 2;
    return b.length === 4 && x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
  };
  const tapIn = (from: string, region: number[], to: string): FakeTransition[] =>
    nodes(from).filter((n) => n.id > 0 && centreIn(n, region)).map((n) => ({ from, action: 'tap', target: n.id, to }));
  const tap = (from: string, element: string, to: string) => tapIn(from, boundsOf(dumps.get(from)!, element), to);
  const find = (s: string, pred: (n: RawNode) => boolean): RawNode => nodes(s).find(pred)!;
  const id = (s: string, e: string) => screens.get(s)!.ids.get(e)!;
  const contactsTab = find('contacts-start', (n) => n.text === 'Contacts').bounds;
  const transitions: FakeTransition[] = [
    ...tap('chat-list', 'conversation_landlord', 'chat-thread'),
    ...tap('chat-list', 'conversation_anna', 'chat-thread-anna'),
    ...tap('chat-thread', 'back_button', 'chat-list'),
    ...tap('chat-thread-anna', 'back_button', 'chat-list'),
    ...tap('bank-home', 'new_transfer_button', 'bank-form'),
    ...tap('bank-form', 'review_button', 'bank-review'),
    ...tap('bank-review', 'review_back', 'bank-form'),
    ...tapIn('contacts-start', contactsTab, 'contacts-list'),
    ...tap('contacts-list', 'contactList_contacts_titleGuideClick_btn', 'contacts-form'),
    ...tap('contacts-form', 'phoneItemInitially', 'contacts-form-filled'),
    ...tap('contacts-form-filled', 'save_click_btn', 'contacts-saved'),
    ...tap('settings-home', 'display_settings', 'settings-display'),
    ...tapIn('settings-display', boundsOf(dumps.get('settings-display')!, { type: 'Column', text: 'Dark' }), 'settings-display-dark'),
    ...tapIn('settings-display-dark', boundsOf(dumps.get('settings-display-dark')!, { type: 'Column', text: 'Light' }), 'settings-display'),
  ];
  for (const s of ['chat-thread', 'chat-thread-anna']) transitions.push({ from: s, action: 'back', target: -1, to: 'chat-list' });
  transitions.push({ from: 'bank-form', action: 'back', target: -1, to: 'bank-home' });
  for (const s of ['settings-display', 'settings-display-dark']) transitions.push({ from: s, action: 'back', target: -1, to: 'settings-home' });
  for (const s of ['contacts-form', 'contacts-form-filled', 'contacts-saved']) {
    transitions.push({ from: s, action: 'back', target: -1, to: 'contacts-list' });
  }
  const apps: [AppEntry, string][] = [
    [{ app: CHAT, label: 'Demo Chat' }, 'chat-list'],
    [{ app: BANK, label: 'Demo Bank' }, 'bank-home'],
    [{ app: CONTACTS, label: 'Contacts' }, 'contacts-start'],
    [{ app: SETTINGS, label: 'Settings' }, 'settings-home'],
  ];
  const echo = (state: string, node: number, from: string, source: number, render: (t: string) => string): FakeEcho =>
    ({ state, node, from, source, render });
  const name = find('contacts-form-filled', (n) => n.role === 'TextInput' && n.hint === 'Name').id;
  const phoneField = find('contacts-form-filled', (n) => n.role === 'TextInput' && n.hint === 'Phone number').id;
  const savedPhone = find('contacts-saved', (n) => n.text.startsWith('+')).id;
  const echoes = [
    echo('bank-review', id('bank-review', 'review_name'), 'bank-form', id('bank-form', 'field_name'), (t) => t.trim()),
    echo('bank-review', id('bank-review', 'review_iban'), 'bank-form', id('bank-form', 'field_iban'), formatIban),
    echo('bank-review', id('bank-review', 'review_amount'), 'bank-form', id('bank-form', 'field_amount'),
      (t) => formatEuros(parseAmountCents(t))),
    echo('bank-review', id('bank-review', 'review_reference'), 'bank-form', id('bank-form', 'field_reference'),
      (t) => (t.trim().length > 0 ? t.trim() : 'None')),
    echo('contacts-form-filled', name, 'contacts-form-filled', name, (t) => t),
    echo('contacts-form-filled', phoneField, 'contacts-form-filled', phoneField, (t) => t),
    echo('contacts-saved', id('contacts-saved', 'ContactDetail_displayNameText'), 'contacts-form-filled', name, (t) => t),
    echo('contacts-saved', savedPhone, 'contacts-form-filled', phoneField, (t) => t),
  ];
  return boot(planner, opts, screens, transitions, apps, echoes);
}

// Golden path 8 on the Mate: Demo Chat's "Birthday (group)" thread (cut from the emulator), then the Mate's stock
// Calendar as raw UiTest dumps from the phone (core/test/fixtures/mate), read as the Mate's reader reads them. The
// Calendar flow is the phone's: "+" opens the new-event form; a tap on Location opens a location search page whose
// typed text shows as a row, and a tap on that row puts it in the form's Location; a tap on the start time opens the
// date and time pickers, where a tap on an unselected item selects it (device-app checked this on the Mate), and OK
// puts the time in the form; the unlabelled check mark top right saves. Derived from the captures, not captured: the
// device tester's own typed values ("PlumberVisit", "Lindenweg") are cleared, the picker states after a tap (rows
// re-centred on the tapped item, as the phone does), and the form after OK (the start time as picked, the end an
// hour later). The day column is taken not to wrap (a stated limit: golden 8 needs one day forward only).
export function calendarWorld(turns: PlannerTurn[], opts: PhoneOptions = {}): World {
  const planner = new FakePlanner(turns);
  return { ...calendarPhone(planner, opts), planner };
}

const MATE_READ: LookupOptions = { statusBar: true, buttonKeys: true };
const TESTER_VALUES = ['PlumberVisit', 'Lindenweg'];
const NNBSP = '\u202f'; // the narrow space the Mate puts before AM/PM

export function calendarPhone(planner: Planner, opts: PhoneOptions = {}): Phone {
  const cleared = (d: Dump) => editDump(d, (n) => {
    if (n.text !== undefined && TESTER_VALUES.includes(n.text)) n.text = '';
  });
  const picker = cleared(fromUitest(calendarPicker));
  const dayPicked = turned(picker, 'DatePicker', 1, 29, range(1, 30), 'Nov292026');
  const timePicked = turned(dayPicked, 'TimePicker', 0, 7, range(1, 12), 'PM 7:30');
  const formSet = editDump(fromUitest(calendarForm), (n) => {
    if (n.id === 'add_agenda_start_time_text') n.text = 'November 29 7:30' + NNBSP + 'PM';
    if (n.id === 'add_agenda_end_time_text') n.text = '8:30' + NNBSP + 'PM';
  });
  const dumps = new Map<string, Dump>([
    ['chat-list', flatChatList as Dump],
    ['chat-thread-dinner', flatChatThreadDinner as Dump],
    ['cal-month', fromUitest(calendarMonth)],
    ['cal-form', fromUitest(calendarForm)],
    ['cal-location', cleared(fromUitest(calendarLocation))],
    ['cal-picker', picker],
    ['cal-picker-day', dayPicked],
    ['cal-picker-time', timePicked],
    ['cal-form-set', formSet],
  ]);
  const screens = new Map<string, LoadedScreen>();
  for (const [k, d] of dumps) screens.set(k, loadLookup(d, MATE_READ));
  const nodes = (st: string): RawNode[] => screens.get(st)!.screen.nodes;
  const centreIn = (n: RawNode, b: number[]): boolean => {
    const x = (n.bounds[0] + n.bounds[2]) / 2;
    const y = (n.bounds[1] + n.bounds[3]) / 2;
    return b.length === 4 && x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
  };
  const tapIn = (from: string, region: number[], to: string): FakeTransition[] =>
    nodes(from).filter((n) => n.id > 0 && centreIn(n, region)).map((n) => ({ from, action: 'tap', target: n.id, to }));
  const tap = (from: string, element: string, to: string) => tapIn(from, boundsOf(dumps.get(from)!, element), to);
  const at = (st: string, b: number[]): RawNode => nodes(st).find((n) => n.bounds.join() === b.join())!;
  const tapAt = (from: string, b: number[], to: string): FakeTransition => ({ from, action: 'tap', target: at(from, b).id, to });
  // Picker rows (pixels on the Mate's 1280 x 2832 screen): the day column's item below the selected one, the hour
  // column's second item below it.
  const DAY_BELOW = [340, 1528, 540, 1654];
  const HOUR_TWO_BELOW = [740, 1654, 873, 1780];
  const SUGGESTION = [141, 467, 479, 533]; // the location search page's row with the typed text
  const SAVE = [1084, 220, 1224, 360]; // the form's check mark (a Button with no text and no key)
  const transitions: FakeTransition[] = [
    ...tap('chat-list', 'conversation_dinner', 'chat-thread-dinner'),
    ...tap('chat-thread-dinner', 'back_button', 'chat-list'),
    ...tap('cal-month', 'phone_add_agenda', 'cal-form'),
    ...tap('cal-form', 'add_agenda_location', 'cal-location'),
    tapAt('cal-location', SUGGESTION, 'cal-form'),
    ...tap('cal-form', 'add_agenda_start_time_text', 'cal-picker'),
    tapAt('cal-picker', DAY_BELOW, 'cal-picker-day'),
    tapAt('cal-picker-day', HOUR_TWO_BELOW, 'cal-picker-time'),
    ...tap('cal-picker-time', 'confirms', 'cal-form-set'),
    ...tapIn('cal-picker-time', boundsOf(dumps.get('cal-picker-time')!, { type: 'Text', text: 'OK' }), 'cal-form-set'),
    tapAt('cal-form-set', SAVE, 'cal-month'),
  ];
  transitions.push({ from: 'chat-thread-dinner', action: 'back', target: -1, to: 'chat-list' });
  const apps: [AppEntry, string][] = [
    [{ app: CHAT, label: 'Demo Chat' }, 'chat-list'],
    [{ app: CALENDAR, label: 'Calendar' }, 'cal-month'],
  ];
  const field = (st: string, hint: string): number => nodes(st).find((n) => n.hint === hint)!.id;
  const search = field('cal-location', 'Enter location');
  const echo = (state: string, node: number, from: string, source: number): FakeEcho =>
    ({ state, node, from, source, render: (t) => t });
  const echoes = [
    echo('cal-form', field('cal-form', 'Title'), 'cal-form', field('cal-form', 'Title')),
    echo('cal-location', search, 'cal-location', search),
    echo('cal-location', at('cal-location', SUGGESTION).id, 'cal-location', search),
    echo('cal-form', field('cal-form', 'Location'), 'cal-location', search),
    echo('cal-form-set', field('cal-form-set', 'Title'), 'cal-form', field('cal-form', 'Title')),
    echo('cal-form-set', field('cal-form-set', 'Location'), 'cal-location', search),
  ];
  return boot(planner, opts, screens, transitions, apps, echoes);
}

interface TreeNode {
  type?: string;
  text?: string;
  id?: string;
  children?: TreeNode[];
}

// A copy of a dump with `change` applied to every node.
function editDump(dump: Dump, change: (n: TreeNode) => void): Dump {
  const copy = JSON.parse(JSON.stringify(dump)) as Dump;
  const walk = (n: TreeNode): void => {
    change(n);
    for (const c of n.children ?? []) walk(c);
  };
  walk(copy.tree as unknown as TreeNode);
  return copy;
}

// The picker's `column` (0-based, left to right inside it) turned to `value`: its rows show the values around it in
// `cycle`, the selected one in the middle row (a row past either end of `cycle` is an empty padding item: columns
// are taken not to wrap), and the picker's own text becomes `text`, as the phone redraws a column after a tap.
function turned(dump: Dump, picker: string, column: number, value: number, cycle: number[], text: string): Dump {
  return editDump(dump, (n) => {
    if (n.type !== picker) return;
    n.text = text;
    const columns: TreeNode[] = [];
    const find = (c: TreeNode): void => {
      if ((c.children ?? []).some((k) => k.type === 'Text')) columns.push(c);
      else for (const k of c.children ?? []) find(k);
    };
    find(n);
    const rows = (columns[column].children ?? []).filter((k) => k.type === 'Text');
    const at = cycle.indexOf(value);
    rows.forEach((r, k) => {
      const i = at + k - 2;
      r.text = i >= 0 && i < cycle.length ? String(cycle[i]) : '';
    });
  });
}

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

// A tap lands on the clickable element whichever of its descendants the planner names (a tap at the centre).
export function tapInside(screens: Map<string, LoadedScreen>, from: string, element: number, to: string): FakeTransition[] {
  const nodes = screens.get(from)!.screen.nodes;
  const inside = (n: number): boolean => n === element || (n >= 0 && inside(nodes[n].parent));
  return nodes.filter((n) => inside(n.id)).map((n) => ({ from, action: 'tap', target: n.id, to }));
}

// The phone around a set of screens: starts on the launcher, `home` returns to it from every screen.
export function boot(
  planner: Planner,
  opts: PhoneOptions,
  screens: Map<string, LoadedScreen>,
  transitions: FakeTransition[],
  apps: [AppEntry, string][],
  echoes: FakeEcho[] = [],
): Phone {
  const raw = new Map<string, RawScreen>([['launcher', launcher]]);
  for (const [k, v] of screens) raw.set(k, v.screen);
  for (const s of screens.keys()) transitions.push({ from: s, action: 'home', target: -1, to: 'launcher' });
  const reader = new FakeScreenReader(raw, 'launcher', transitions, echoes);
  const catalog = new FakeAppCatalog(
    apps.map(([a]) => a),
    new Map(apps.map(([a, start]) => [a.app, start])),
    reader,
  );
  const user = new FakeUserChannel(opts.answers ?? [], opts.approve ?? false, opts.cancelAfter ?? -1, opts.destination ?? '');
  const clock = new FakeClock(Date.UTC(2026, 10, 28, 5, 0, 0));
  const deps: AgentDeps = {
    screen: reader,
    performer: reader,
    apps: catalog,
    planner,
    user,
    clock,
    words: defaultWords(),
    detector: opts.detector ?? new NoPiiDetector(),
    imageText: opts.imageText ?? new NoImageText(),
    secrets: opts.secrets ?? new NoOwnerSecrets(),
    names: opts.names,
  };
  return {
    reader,
    apps: catalog,
    user,
    clock,
    screens,
    run: (task: string, maxSteps = MAX_STEPS, blindfold: Blindfold = 'on', sessionId = 's-test') => {
      const options: TaskOptions = { sessionId, task, blindfold, maxSteps };
      return runTask(deps, options);
    },
  };
}

// Scripted planner helpers: they read only the masked request, as the model does.
export function act(action: Action): PlanResponse {
  return { kind: 'action', action, thought: '', usage: { promptTokens: 0, completionTokens: 0, costMicroUsd: 0, cached: false } };
}

export function err(code: PlanErrorResponse['code']): PlanErrorResponse {
  return { kind: 'error', code, message: code };
}

export function node(req: PlanRequest, pred: (n: WireNode) => boolean): WireNode {
  const n = req.screen.nodes.find(pred);
  if (!n) throw new Error('planner script: no matching node on ' + req.screen.app);
  return n;
}

export function byText(req: PlanRequest, text: string): WireNode {
  return node(req, (n) => n.text === text);
}

export function byHint(req: PlanRequest, hint: string): WireNode {
  return node(req, (n) => n.hint === hint);
}

export function clickableAncestor(req: PlanRequest, n: WireNode): WireNode {
  let cur: WireNode | undefined = n;
  while (cur && !cur.flags.includes('clickable')) {
    const parent: number = cur.parent;
    cur = req.screen.nodes.find((x) => x.id === parent);
  }
  if (!cur) throw new Error('no clickable ancestor');
  return cur;
}

// The handles in the masked message that mentions an IBAN: [amount, name, iban].
export function invoiceHandles(req: PlanRequest): { amount: string; name: string; iban: string } {
  const msg = node(req, (n) => /Please transfer <AMOUNT_\d+> to <TEXT_\d+>, IBAN <IBAN_\d+>/.test(n.text));
  const m = /transfer (<AMOUNT_\d+>) to (<TEXT_\d+>), IBAN (<IBAN_\d+>)/.exec(msg.text)!;
  return { amount: m[1], name: m[2], iban: m[3] };
}

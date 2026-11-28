// A small simulated phone for runTask tests: fixture screens, transitions, apps and fakes wired together.
import { AgentDeps, MAX_STEPS, runTask, TaskOptions } from '../../src/agent';
import { NoImageText, NoOwnerSecrets, NoPiiDetector } from '../../src/defaults';
import { FakeAppCatalog, FakeClock, FakePlanner, FakeUserChannel, PlannerTurn } from '../../src/fakes/others';
import { FakeEcho, FakeScreenReader, FakeTransition } from '../../src/fakes/screen';
import { defaultWords } from '../../src/masker';
import { ImageText, OwnerSecrets, PiiDetector, Planner } from '../../src/ports';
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
import { formatEuros, formatIban, parseAmountCents } from './bank';
import { Dump, loadDump, LoadedScreen, withMessage } from './dump';

export const CHAT = 'org.blindfold.fixture.chat';
export const BANK = 'org.blindfold.fixture.bank';
export const SETTINGS = 'com.ohos.settings';
export const CONTACTS = 'com.ohos.contacts';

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
  // The Landlord thread with the invoice photo (Demo Chat's `--ps photo invoice`) instead of the text messages.
  photo?: boolean;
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
    ['chat-thread', loadDump(chatThreadAnna as Dump)],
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

// A tap lands on the clickable element whichever of its descendants the planner names (a tap at the centre).
function tapInside(screens: Map<string, LoadedScreen>, from: string, element: number, to: string): FakeTransition[] {
  const nodes = screens.get(from)!.screen.nodes;
  const inside = (n: number): boolean => n === element || (n >= 0 && inside(nodes[n].parent));
  return nodes.filter((n) => inside(n.id)).map((n) => ({ from, action: 'tap', target: n.id, to }));
}

// The phone around a set of screens: starts on the launcher, `home` returns to it from every screen.
function boot(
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
  const user = new FakeUserChannel(opts.answers ?? [], opts.approve ?? false, opts.cancelAfter ?? -1);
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

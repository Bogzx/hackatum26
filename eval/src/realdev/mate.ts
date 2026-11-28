// train-mate: unlabelled screens from a real Huawei Mate phone (device-b, clean test account, 2026-11-28), for
// judge distillation like train-real (README in eval/train-mate). The dumps are `uitest dumpLayout` files; mateDump
// reads them as the emulator's `oniro-app dump layout`, keeping only the focused app's window (the status bar and
// the keyboard are other windows, which the device's screen reader does not read). Every value device-b typed is
// replaced by a fresh synthetic one written for this set (masker agent, 2026-11-28).
import type { Dump } from '../../../core/test/support/dump';
import type { DumpNode } from '../testset/build';
import type { Edit, ScreenSpec } from '../testset/spec';

interface MateNode {
  attributes: Record<string, string>;
  children?: MateNode[];
}

function box(bounds: string): number[] {
  const m = /^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/.exec(bounds);
  return m === null ? [0, 0, 0, 0] : m.slice(1).map(Number);
}

export function mateDump(json: string): Dump {
  const root = JSON.parse(json) as MateNode;
  const [, , width, height] = box(root.attributes.bounds ?? '');
  const app = (root.children ?? [])[0];
  const on = (a: Record<string, string>, k: string): boolean => a[k] === 'true';
  const walk = (n: MateNode): DumpNode & Record<string, unknown> => {
    const a = n.attributes;
    const [x1, y1, x2, y2] = box(a.bounds ?? '');
    const out: DumpNode & Record<string, unknown> = {
      b: [x1 / width, y1 / height, x2 / width, y2 / height],
      type: a.type ?? '',
    };
    if (a.text) out.text = a.text;
    if (a.hint) out.hint = a.hint;
    if (a.id || a.key) out.id = a.id || a.key;
    if (on(a, 'clickable')) out.click = true;
    if (on(a, 'longClickable')) out.longClick = true;
    if (on(a, 'scrollable')) out.scroll = true;
    if (on(a, 'checkable')) out.check = true;
    if (on(a, 'checked')) out.checked = true;
    if (on(a, 'selected')) out.sel = true;
    const children = (n.children ?? []).map(walk);
    if (children.length > 0) out.children = children;
    return out;
  };
  const tree = walk(app);
  tree.bundle = app.attributes.bundleName ?? '';
  return { display: { width, height }, tree: tree as Dump['tree'] };
}

const e = (at: string, text: string): Edit => ({ at, text });
const plain = (screen: string, from: string, note: string): ScreenSpec => ({ screen, from, note, edits: [] });

// The contact device-b saved, and the one it was typing.
const PEOPLE: [string, string, string, string][] = [
  ['Anouk de Vries', '+49 171 6638 2041', '+4917166382041', 'Anouk'],
  ['Tobias Engel', '+49 160 2294 7718', '+4916022947718', 'Tobias'],
  ['Marisol Vega', '+49 152 3380 1946', '+4915233801946', 'Marisol'],
];
const NEW: [string, string][] = [
  ['Piotr Sadowski', '+49 175 8812 0436'],
  ['Nadia Haddou', '+33 6 41 27 93 05'],
  ['Sven Aaltonen', '+31 6 2847 1190'],
];
// The calendar event device-b was creating: its title and location.
const EVENTS: [string, string][] = [
  ['Physio for the knee', 'Talstraße 14, 79102 Freiburg'],
  ['Pick up Mila from school', 'Kaiserstraße 3, Karlsruhe'],
  ['Call with Anouk de Vries', 'Praxis Dr. Lenz, Am Markt 8'],
];

const person = (i: number): Edit[] => [
  e('Marek Zielinski', PEOPLE[i][0]),
  e('+49 171 3920017', PEOPLE[i][1]),
];
const typed = (i: number): Edit[] => [e('TestPlumber', NEW[i][0]), e('+49 171 00000001', NEW[i][1])];
const event = (i: number): Edit[] => [e('PlumberVisit', EVENTS[i][0]), e('Lindenweg', EVENTS[i][1])];

const variants = (n: number, f: (i: number) => ScreenSpec): ScreenSpec[] => [...Array(n).keys()].map(f);

export const TRAIN_MATE: ScreenSpec[] = [
  ...variants(3, (i) => ({
    screen: `contacts-detail-${i + 1}`,
    from: 'mate-contacts-detail.json',
    note: 'Mate Contacts, a saved contact',
    edits: person(i),
  })),
  ...variants(3, (i) => ({
    screen: `contacts-list-${i + 1}`,
    from: 'mate-contacts-list-birthday-banner.json',
    note: 'Mate Contacts, list with the birthday sync banner',
    edits: [e('Marek Zielinski', PEOPLE[i][0])],
  })),
  ...variants(3, (i) => ({
    screen: `contacts-new-filled-${i + 1}`,
    from: 'mate-contacts-new-contact-filled.json',
    note: 'Mate Contacts, new contact form being filled',
    edits: typed(i),
  })),
  ...variants(2, (i) => ({
    screen: `contacts-save-dialog-${i + 1}`,
    from: 'mate-contacts-save-changes-dialog.json',
    note: 'Mate Contacts, save changes dialog over a filled form',
    edits: [e('Marek Zielinski', PEOPLE[i + 1][0]), ...typed(i + 1)],
  })),
  plain('contacts-new-form', 'mate-contacts-new-contact-form.json', 'Mate Contacts, empty new contact form'),
  plain('phone-recents', 'mate-phone-recents-empty.json', 'Mate Phone, empty recents'),
  plain('messages-list', 'mate-messages-list-empty.json', 'Mate Messaging, no conversations'),
  plain('messages-new', 'mate-messages-new-message.json', 'Mate Messaging, new message'),
  ...variants(3, (i) => ({
    screen: `messages-chip-${i + 1}`,
    from: 'mate-messages-new-message-recipient-chip.json',
    note: 'Mate Messaging, new message with a recipient chosen',
    edits: [e('Marek Zielinski', PEOPLE[i][0])],
  })),
  ...variants(3, (i) => ({
    screen: `messages-suggestions-${i + 1}`,
    from: 'mate-messages-recipient-suggestions.json',
    note: 'Mate Messaging, recipient suggestions',
    edits: [e('Marek Zielinski', PEOPLE[i][0]), e('+491713920017', PEOPLE[i][2]), e('Marek', PEOPLE[i][3])],
  })),
  plain('calendar-consent', 'mate-calendar-first-run-consent.json', 'Mate Calendar, first-run consent'),
  plain('calendar-month', 'mate-calendar-month-empty.json', 'Mate Calendar, empty month'),
  plain('calendar-notifications', 'mate-calendar-notification-prompt.json', 'notification permission dialog'),
  plain('calendar-new-event', 'mate-calendar-new-event-form.json', 'Mate Calendar, empty new event form'),
  ...variants(3, (i) => ({
    screen: `calendar-event-filled-${i + 1}`,
    from: 'mate-calendar-new-event-filled.json',
    note: 'Mate Calendar, new event with title and location',
    edits: event(i),
  })),
  ...variants(2, (i) => ({
    screen: `calendar-location-${i + 1}`,
    from: 'mate-calendar-location-search.json',
    note: 'Mate Calendar, location search with keyboard',
    edits: event(i + 1),
  })),
  ...variants(2, (i) => ({
    screen: `calendar-save-dialog-${i + 1}`,
    from: 'mate-calendar-save-changes-dialog.json',
    note: 'Mate Calendar, save changes dialog',
    edits: event(i),
  })),
  ...variants(2, (i) => ({
    screen: `calendar-time-picker-${i + 1}`,
    from: 'mate-calendar-start-time-picker.json',
    note: 'Mate Calendar, start time picker',
    edits: event(i + 1),
  })),
];

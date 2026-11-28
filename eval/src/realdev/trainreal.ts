// train-real: unlabelled real emulator screens for judge distillation (README in eval/train-real). Each screen is a
// dump from eval/realdev/dumps that no realdev screen and neither test set uses, with every value the dump makers
// typed (some are test-set values) replaced by a fresh synthetic one written for this set (masker agent,
// 2026-11-28). The value-bearing dumps appear in a few variants with different values.
import type { Edit, ScreenSpec } from '../testset/spec';

const e = (at: string, text: string): Edit => ({ at, text });
const plain = (screen: string, from: string, note: string): ScreenSpec => ({ screen, from, note, edits: [] });

const RENT =
  'Hi, the November rent is due. Please transfer 850.00 EUR to Maria Nowak, IBAN DE89 3704 0044 0532 0130 00, reference: Rent Nov';

// The Landlord thread with two messages (v2-chat-2) and with one (core-chat-thread-photo).
const THREADS: [string, string, string][] = [
  ['Landlord', 'Hello, the kitchen window is fixed now.', 'Hi, the December rent is due. Please transfer 910.00 EUR to Petra Lindqvist, IBAN DE12 7601 0085 0031 7462 95, reference: Rent Dec'],
  ['Mum', 'Did you get home safe?', 'Can you send 60.00 EUR to Tomasz Wrona for the flowers? His IBAN is PL25 1140 2004 0000 3502 7516 4418'],
  ['Office', 'Your badge is ready at reception.', 'The parking permit is 35.00 EUR. Pay it to Henrike Asmussen, IBAN DE15 3705 0198 1927 3640 52, reference: Permit 4471'],
];

function thread(i: number): ScreenSpec[] {
  const [title, first, second] = THREADS[i];
  return [
    {
      screen: `chat-thread-${i + 1}`,
      from: 'v2-chat-2.json',
      note: 'Demo Chat, thread with two messages',
      edits: [e('Landlord', title), e('Hello, the heating works again. Thanks.', first), e(RENT, second)],
    },
    {
      screen: `chat-thread-photo-${i + 1}`,
      from: 'core-chat-thread-photo.json',
      note: 'Demo Chat, thread with one message',
      edits: [e('Landlord', title), e(RENT, second)],
    },
  ];
}

const ORDER =
  'Hi! Could you order the party food from the shop app for me? Two milk, one bread and three eggs. Please deliver to Jonas Weber, Lindenstraße 12, 80331 München, phone +49 151 2345 6789. Thanks!';

// The chat list (e2e-chat-list): a rent preview, a contact asking for an order, a second contact.
const LISTS: [string, string, string, string, string, string, string, string][] = [
  ['Rent for December: 910.00 EUR to Petra Lindqvist, IBAN DE12 7601 0085 0031 7462 95', 'KO', 'Kofi Owusu',
    'Could you order lunch for me? Deliver to Kofi Owusu, Brunnenweg 7, 50667 Köln, phone +49 160 4471 2093. Thanks!',
    'SH', 'Sanna Hietala', '25.11. 18:40', 'Sure, the cinema at 8 works for me.'],
  ['Please pay 60.00 EUR to Tomasz Wrona by Friday', 'IM', 'Ilse Marquardt',
    'Order two coffees and a cake to Ilse Marquardt, Hafenstraße 22, 20459 Hamburg, +49 176 3082 5541',
    'DR', 'Diego Ramírez', '24.11. 09:05', 'I left the keys with the caretaker.'],
  ['Parking permit: 35.00 EUR to Henrike Asmussen, reference Permit 4471', 'NB', 'Nils Bergström',
    'Can you get the groceries? Send them to Nils Bergström, Am Kanal 3, 04109 Leipzig, phone +49 152 9917 0364.',
    'AF', 'Amara Fofana', '23.11. 21:12', 'My flight lands at 22:10, gate B.'],
];

function list(i: number): ScreenSpec {
  const [rent, initials, name, order, initials2, name2, time2, preview2] = LISTS[i];
  return {
    screen: `chat-list-${i + 1}`,
    from: 'e2e-chat-list.json',
    note: 'Demo Chat, chat list',
    edits: [
      e(RENT, rent),
      e(ORDER, order),
      e('Jonas Weber', name),
      e('JW', initials),
      e('Priya Nair', name2),
      e('PN', initials2),
      e('26.11. 13:25', time2),
      e('Yes, see you at the hall at 7.', preview2),
    ],
  };
}

const CONTACTS: [string, string][] = [
  ['Rutger Vos', '+31 6 4417 2096'],
  ['Mihaela Popescu', '+40 721 384 559'],
  ['Kwame Asante', '+44 7700 914 382'],
];

const contact = (i: number): ScreenSpec => ({
  screen: `contact-saved-${i + 1}`,
  from: 'g7-contacts-saved.json',
  note: 'stock Contacts, a saved contact',
  edits: [e('Marek Zielinski', CONTACTS[i][0]), e('+49 1514 8273306', CONTACTS[i][1])],
});

// Stock Notepad notes with the empty title ("标题") given a note title a user would write.
const note = (screen: string, from: string, title: string): ScreenSpec => ({
  screen,
  from,
  note: 'stock Notepad, a note',
  edits: [e('标题', title)],
});

export const TRAIN_REAL: ScreenSpec[] = [
  ...thread(0),
  ...thread(1),
  ...thread(2),
  list(0),
  list(1),
  list(2),
  contact(0),
  contact(1),
  contact(2),
  note('note-1', 'crawl-note-3.json', 'Gate code 5182, flat 4B'),
  note('note-2', 'v1-stock-note-2.json', 'Ask Dr Kowalczyk about the thyroid results'),
  note('note-3', 'v2-note-3.json', 'Birthday present for Saanvi'),
  plain('note-sample', 'crawl-note-2.json', 'stock Notepad, a preinstalled sample note'),
  plain('shop-delivery', 'core-shop-delivery.json', 'Demo Shop, empty delivery form'),
  plain('camera-1', 'crawl-camera-2.json', 'stock Camera'),
  plain('camera-2', 'v2-camera-1.json', 'stock Camera, first-run hint'),
  plain('contacts-empty-1', 'v1-stock-contacts-3.json', 'stock Contacts, no contacts'),
  plain('contacts-empty-2', 'v2-contacts-1.json', 'stock Contacts, no contacts'),
  plain('contact-new-1', 'v1-stock-contacts-4.json', 'stock Contacts, new contact form with keyboard'),
  plain('contact-new-2', 'v2-contacts-2.json', 'stock Contacts, new contact form'),
  plain('files-deleted', 'crawl-filemanager-2.json', 'stock Files, recently deleted'),
  plain('permission-1', 'crawl-contacts-0.json', 'permission dialog'),
  plain('permission-2', 'v1-stock-contacts-1.json', 'permission dialog'),
  plain('permission-3', 'v2-contacts-0-permission.json', 'permission dialog'),
  plain('settings-wlan', 'crawl-settings-2.json', 'stock Settings, WLAN'),
  plain('settings-bluetooth', 'crawl-settings-3.json', 'stock Settings, Bluetooth'),
  plain('settings-mobile', 'crawl-settings-4.json', 'stock Settings, mobile network'),
  plain('settings-connectivity', 'crawl-settings-5.json', 'stock Settings, more connectivity'),
  plain('settings-home', 'crawl-settings-6.json', 'stock Settings, home screen and style'),
  plain('settings-sounds', 'crawl-settings-8.json', 'stock Settings, sounds and vibration'),
  plain('settings-language', 'v2-settings-6.json', 'stock Settings, add language'),
  plain('appstore-home-1', 'crawl-appstore-0.json', 'App Store, Discover'),
  plain('appstore-home-2', 'crawl-appstore-7.json', 'App Store, Discover after an install'),
  plain('appstore-search', 'crawl-appstore-1.json', 'App Store, search with keyboard'),
  plain('appstore-popular', 'crawl-appstore-3.json', 'App Store, popular list'),
  plain('appstore-detail-1', 'crawl-appstore-4.json', 'App Store, app detail'),
  plain('appstore-detail-2', 'crawl-appstore-6.json', 'App Store, app detail'),
  plain('appstore-offline-1', 'v2-appstore-2.json', 'App Store, offline'),
  plain('appstore-offline-2', 'v2-appstore-3.json', 'App Store, offline'),
];

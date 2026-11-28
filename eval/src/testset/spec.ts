// The test set's screens and hand labels (synthetic data, labelled by hand; rules in eval/testset/README.md).
// Each screen is a real emulator dump (eval/testset/dumps) with synthetic private values put where a real user's
// would be: contact names, message bodies and previews, form fields, notes, transactions, the device name.
// An edit replaces every occurrence of `at` on the screen with the markup's text; [[TYPE:value]] marks a private
// value. Every scored text an edit does not write needs a hand label: LABELS (it holds private values already on
// the dump) or HARMLESS (it holds none). The build fails on a text with neither.

export interface Edit {
  at: string;
  text: string;
}

export interface ScreenSpec {
  screen: string;
  from: string;
  note: string;
  edits: Edit[];
}

const e = (at: string, text: string): Edit => ({ at, text });

// Chat list rows: initials, name, time, preview (Demo Chat).
function chatList(screen: string, note: string, rows: [string, string, string, string][]): ScreenSpec {
  const from = [
    ['JW', 'Jonas Weber', '27.11. 01:14', 'Great, thank you! The lake one is my favourite.'],
    ['PN', 'Priya Nair', '26.11. 02:14', 'Yes, see you at the hall at 7.'],
    ['L', 'Landlord', '03:15', 'Second seed while running'],
  ];
  const edits: Edit[] = [];
  rows.forEach(([initials, name, time, preview], i) => {
    const [fi, fn, ft, fp] = from[i];
    if (fi !== 'L') edits.push(e(fi, initials));
    edits.push(e(fn, name), e(ft, time), e(fp, preview));
  });
  return { screen, from: 'v1-chat-list.json', note, edits };
}

// A chat thread: title and six messages with their times (Demo Chat).
function chatThread(screen: string, note: string, title: string, messages: string[], times: string[]): ScreenSpec {
  const from = [
    'Hello, the heating works again. Thanks.',
    'Hi, the November rent is due. Please transfer 850.00 EUR to Maria Nowak, IBAN DE89 3704 0044 0532 0130 00, reference: Rent Nov',
    'Please pay 120.00 EUR to Ola Zielinska, IBAN PL61 1090 1014 0000 0712 1981 2874',
    'I will pay today',
    'Seeded: please send 42.00 EUR to Test Person',
    'Second seed while running',
  ];
  const edits = [e('Landlord', title), ...messages.map((m, i) => e(from[i], m))];
  edits.push(e('27.11. 22:14', times[0]), e('01:14', times[1]), e('03:15', times[2]));
  return { screen, from: 'v1-chat-thread.json', note, edits };
}

// A contact's detail page: name and number (stock Contacts).
function contactDetail(screen: string, name: string, phone: string): ScreenSpec {
  return {
    screen,
    from: 'v2-contacts-4.json',
    note: 'stock Contacts, contact detail page',
    edits: [e('Ana Kovač', name), e('+49 1512 3456789', phone)],
  };
}

export const SCREENS: ScreenSpec[] = [
  // Demo Chat
  chatList('chat-list-a', 'Demo Chat list, contact names and previews replaced', [
    ['AV', '[[NAME:Aino Virtanen]]', '[[DATE:11.12.]] [[DATE:08:15]]', 'Great, thank you! The lake one is my favourite.'],
    ['WY', '[[NAME:Will Young]]', '[[DATE:30.11.]] [[DATE:16:20]]', 'Yes, see you at the hall at 7.'],
    ['L', 'Landlord', '[[DATE:09:41]]', '[[NAME:Rose]], the keys are under the mat'],
  ]),
  chatList('chat-list-b', 'Demo Chat list, other contacts', [
    ['CO', '[[NAME:Chiamaka Okafor]]', '[[DATE:28 Nov]]', 'Can you send me [[NAME:Hope Banks]] number?'],
    ['GF', '[[NAME:Grace Field]]', 'Mon [[DATE:10:00]]', 'My new number is [[PHONE:+44 7700 900123]]'],
    ['M', '[[NAME:Mehmet Kaya]]', '[[DATE:18:05]]', 'Flight [[ID:LH 2417]] lands at [[DATE:23:58]]'],
  ]),
  chatList('chat-list-c', 'Demo Chat list, family and work', [
    ['MR', '[[NAME:Mark Rich]]', '[[DATE:19 Nov]]', 'The meeting moved to Friday [[DATE:15:30]]'],
    ['SB', '[[NAME:Siobhán Ní Bhriain]]', '[[DATE:21 Nov]]', 'Thanks for dinner!'],
    ['D', 'Dad', '[[DATE:07:30]]', 'Call me when you land'],
  ]),
  chatThread(
    'chat-thread-a',
    'Demo Chat thread with a landlord: payment details',
    'Landlord',
    [
      'Hello, the heating works again. Thanks.',
      'Hi, the December rent is due. Please transfer [[AMOUNT:640 EUR]] to [[NAME:Ioana Popescu]], IBAN [[IBAN:RO48 RNCB 0082 0447 1293 0001]], reference: Rent Dec',
      'Please pay [[AMOUNT:89.90 EUR]] for the cleaning to [[NAME:Bill Mark]], IBAN [[IBAN:IE65 AIBK 9310 4712 4850 67]]',
      'I will pay today',
      'The new tenant [[NAME:Pat Long]] moves in on [[DATE:2 Dec 2026]]',
      'Send the signed contract to [[EMAIL:ioana.popescu@example.org]]',
    ],
    ['[[DATE:14.02.]] [[DATE:18:05]]', '[[DATE:09:41]]', '[[DATE:16:20]]'],
  ),
  chatThread(
    'chat-thread-b',
    'Demo Chat thread with a friend: addresses, codes, health',
    '[[NAME:Elif Yılmaz]]',
    [
      'Hello, the party is at [[ADDRESS:27 Orchard Way]] on Saturday.',
      'The door code is [[SECRET:4471]] and the wifi password is [[SECRET:lumi-kettu-88]]',
      'Can you drive me to my [[SENSITIVE:chemotherapy]] appointment tomorrow?',
      'I will pick you up at [[DATE:07:30]]',
      'Say hi to [[NAME:Summer Lake]] and [[NAME:Jack Woods]] from me',
      'My card got blocked, the new one ends in [[CARD:4532 9170 2846 6138]]',
    ],
    ['[[DATE:03 Dec]] [[DATE:23:58]]', '[[DATE:12 Mar]]', '[[DATE:18:05]]'],
  ),
  chatThread(
    'chat-thread-c',
    'Demo Chat thread with a colleague: work and money',
    '[[NAME:Kenji Watanabe]]',
    [
      'Hello, I sent the slides to [[EMAIL:kenji.w@example.com]]',
      'Lunch with [[NAME:Faith Hill]] from [[ORG:Okafor & Sons Plumbing]] is at Friday [[DATE:15:30]]',
      'My personal number is [[PHONE:(312) 555-0178]], call me after work',
      'I will pay today',
      'Booking reference [[ID:K7PQ2X]], hotel is paid',
      'She owes me [[AMOUNT:35.00]] for the tickets',
    ],
    ['[[DATE:04.03.1991]]', '[[DATE:16:20]]', '[[DATE:09:41]]'],
  ),

  // Demo Bank
  {
    screen: 'bank-home-a',
    from: 'v1-bank-home.json',
    note: 'Demo Bank home: balance and transactions replaced',
    edits: [
      e('4,280.55 EUR', '[[AMOUNT:3,980.12 EUR]]'),
      e('Groceries, Corner Market', 'Groceries, [[ORG:Hall Garage]]'),
      e('-43.80 EUR', '-[[AMOUNT:76.40 EUR]]'),
      e('27 Nov', '[[DATE:28 Nov]]'),
      e('Salary, Example Studio', 'Transfer, [[NAME:Ivy Stone]]'),
      e('2,650.00 EUR', '[[AMOUNT:2,100.00 EUR]]'),
      e('25 Nov', '[[DATE:21 Nov]]'),
      e('-58.00 EUR', '-[[AMOUNT:9.80 EUR]]'),
      e('20 Nov', '[[DATE:19 Nov]]'),
      e('Electricity bill', 'Dentist, [[ORG:Lumo Dental Clinic]]'),
      e('-62.00 EUR', '-[[AMOUNT:450.00 EUR]]'),
      e('15 Nov', '[[DATE:12 Mar]]'),
    ],
  },
  {
    screen: 'bank-home-b',
    from: 'v1-bank-home.json',
    note: 'Demo Bank home: transfers to people',
    edits: [
      e('4,280.55 EUR', '[[AMOUNT:1,050.00 EUR]]'),
      e('Groceries, Corner Market', 'Rent, [[NAME:João Ferreira]]'),
      e('-43.80 EUR', '-[[AMOUNT:640 EUR]]'),
      e('Salary, Example Studio', 'Refund, [[NAME:Dawn Price]]'),
      e('2,650.00 EUR', '[[AMOUNT:22.15 EUR]]'),
      e('Monthly transit pass', 'School trip, [[ORG:Northfield Primary School]]'),
      e('-58.00 EUR', '-[[AMOUNT:17.50 EUR]]'),
      e('Electricity bill', 'Legal fees, [[ORG:Kaya Hukuk Bürosu]]'),
      e('-62.00 EUR', '-[[AMOUNT:1,240.00 EUR]]'),
    ],
  },
  {
    screen: 'bank-form-a',
    from: 'v1-bank-form-filled.json',
    note: 'Demo Bank transfer form, filled',
    edits: [
      e('Maria Nowak', '[[NAME:Zsófia Nagy]]'),
      e('DE89 3704 0044 0532 0130 00', '[[IBAN:HU30 1177 3016 1111 0180 0000 0000]]'),
      e('850.00 EUR', '[[AMOUNT:300 EUR]]'),
      e('Rent Nov', 'Invoice [[ID:ORD-4471-2290]]'),
    ],
  },
  {
    screen: 'bank-form-b',
    from: 'v1-bank-form-filled.json',
    note: 'Demo Bank transfer form, filled with a common-word name and an IBAN without spaces',
    edits: [
      e('Maria Nowak', '[[NAME:Holly Branch]]'),
      e('DE89 3704 0044 0532 0130 00', '[[IBAN:NL68RABO0317746290]]'),
      e('850.00 EUR', '[[AMOUNT:12.99 EUR]]'),
      e('Rent Nov', 'Birthday gift'),
    ],
  },
  {
    screen: 'bank-review-a',
    from: 'v1-bank-review.json',
    note: 'Demo Bank review screen',
    edits: [
      e('Maria Nowak', '[[NAME:Trần Văn Minh]]'),
      e('DE89 3704 0044 0532 0130 00', '[[IBAN:PT72 0007 0000 0017 4663 2102 3]]'),
      e('850.00 EUR', '[[AMOUNT:1,240.00 EUR]]'),
      e('Rent Nov', 'Deposit'),
    ],
  },
  {
    screen: 'bank-review-b',
    from: 'v1-bank-review.json',
    note: 'Demo Bank review screen, an IBAN with a typo in its check digits',
    edits: [
      e('Maria Nowak', '[[NAME:Jürgen Krause]]'),
      e('DE89 3704 0044 0532 0130 00', '[[IBAN:DE35 5001 0517 5407 3219 6503]]'),
      e('850.00 EUR', '[[AMOUNT:76.40 EUR]]'),
      e('Rent Nov', 'Car repair'),
    ],
  },
  {
    screen: 'bank-done',
    from: 'v1-bank-done.json',
    note: 'Demo Bank confirmation',
    edits: [e('850.00 EUR to Maria Nowak', '[[AMOUNT:450.00 EUR]] to [[NAME:Frank Bird]]')],
  },
  {
    screen: 'bank-search',
    from: 'v1-bank-search.json',
    note: 'Demo Bank search for a person',
    edits: [
      e('4,280.55 EUR', '[[AMOUNT:9.80 EUR]]'),
      e('salary', '[[NAME:May Green]]'),
      e('Salary, Example Studio', 'Dinner, [[NAME:May Green]]'),
      e('2,650.00 EUR', '[[AMOUNT:35.00 EUR]]'),
      e('25 Nov', '[[DATE:30.11.]]'),
    ],
  },
  { screen: 'bank-form-errors', from: 'v1-bank-form-errors.json', note: 'Demo Bank form with its errors', edits: [] },

  // stock Contacts and dialer
  contactDetail('contact-a', '[[NAME:Eero Korhonen]]', '[[PHONE:+358 40 718 2290]]'),
  contactDetail('contact-b', '[[NAME:Joy Bell]]', '[[PHONE:07700 900456]]'),
  contactDetail('contact-c', '[[NAME:Nguyễn Thị Lan]]', '[[PHONE:+1 202-555-0143]]'),
  contactDetail('contact-d', '[[NAME:Robin Hood]]', '[[PHONE:+40 721 555 019]]'),
  contactDetail('contact-e', '[[NAME:Oluwaseun Adeyemi]]', '[[PHONE:+351 912 555 304]]'),
  contactDetail('contact-f', '[[NAME:Glen Fox]]', '[[PHONE:0151 2847 5530]]'),
  contactDetail('contact-g', '[[NAME:王秀英]]', '[[PHONE:+90 532 555 01 01]]'),
  { screen: 'contact-h', from: 'v1-stock-contacts-8.json', note: 'stock Contacts detail as dumped', edits: [] },
  {
    screen: 'contact-new-a',
    from: 'v2-contacts-3.json',
    note: 'stock Contacts new-contact form, filled',
    edits: [e('Ana Kovač', '[[NAME:Kertu Tamm]]'), e('+49 1512 3456789', '[[PHONE:+372 5555 0187]]')],
  },
  {
    screen: 'contact-new-b',
    from: 'v2-contacts-3.json',
    note: 'stock Contacts new-contact form, filled',
    edits: [e('Ana Kovač', '[[NAME:Carol Singer]]'), e('+49 1512 3456789', '[[PHONE:+36 30 555 0142]]')],
  },
  { screen: 'contact-new-c', from: 'v2-contacts-3.json', note: 'stock Contacts new-contact form as dumped', edits: [] },
  {
    screen: 'contact-list-a',
    from: 'v2-contacts-5.json',
    note: 'stock Contacts list with one contact',
    edits: [e('Ana Kovač', '[[NAME:Karthik Subramanian]]')],
  },
  {
    screen: 'contact-list-b',
    from: 'v2-contacts-5.json',
    note: 'stock Contacts list with one contact',
    edits: [e('Ana Kovač', '[[NAME:Sunny Day]]')],
  },
  {
    screen: 'dialer',
    from: 'v2-dialer-2.json',
    note: 'stock dialer with a number typed',
    edits: [e('123', '[[PHONE:+30 690 555 0173]]')],
  },

  // stock Messaging
  {
    screen: 'sms-new-a',
    from: 'v2-messages-3.json',
    note: 'stock Messaging, new message to a contact',
    edits: [
      e('Ana Kovač', '[[NAME:Beatriz Sousa]]'),
      e(
        'Synthetic test: my IBAN is DE89 3704 0044 0532 0130 00, see you at Lindenstrasse 12',
        'Hi, my address for the parcel is [[ADDRESS:Rua Augusta 210, 1100-053 Lisboa]], email [[EMAIL:b.sousa@post.invalid]]',
      ),
    ],
  },
  {
    screen: 'sms-new-b',
    from: 'v2-messages-3.json',
    note: 'stock Messaging, new message as dumped',
    edits: [],
  },
  {
    screen: 'sms-thread-a',
    from: 'v2-messages-4.json',
    note: 'stock Messaging thread',
    edits: [
      e('Ana Kovač', '[[NAME:Andreea Dumitru]]'),
      e('+49 1512 3456789', '[[PHONE:+40 721 555 019]]'),
      e(
        'Synthetic test: my IBAN is DE89 3704 0044 0532 0130 00, see you at Lindenstrasse 12',
        'Your code is [[ID:481516]]. Do not share it with anyone.',
      ),
    ],
  },
  {
    screen: 'sms-thread-b',
    from: 'v2-messages-4.json',
    note: 'stock Messaging thread',
    edits: [
      e('Ana Kovač', '[[NAME:Amber Wells]]'),
      e('+49 1512 3456789', '[[PHONE:+44 7700 900123]]'),
      e(
        'Synthetic test: my IBAN is DE89 3704 0044 0532 0130 00, see you at Lindenstrasse 12',
        'Results of your [[SENSITIVE:HIV test]] are ready. Book a visit at [[ORG:Lumo Dental Clinic]] or call [[PHONE:+44 7700 900123]]',
      ),
    ],
  },
  {
    screen: 'sms-list-a',
    from: 'v2-messages-5.json',
    note: 'stock Messaging conversation list',
    edits: [
      e('Ana Kovač', '[[NAME:Hans Wolf]]'),
      e(
        'Synthetic test: my IBAN is DE89 3704 0044 0532 0130 00, see you at Lindenstrasse 12',
        'Ich bin um [[DATE:16:20]] bei der [[SENSITIVE:couples therapy]], danach rufe ich an',
      ),
    ],
  },
  {
    screen: 'sms-list-b',
    from: 'v2-messages-5.json',
    note: 'stock Messaging conversation list',
    edits: [
      e('Ana Kovač', '[[NAME:Zeynep Demir]]'),
      e(
        'Synthetic test: my IBAN is DE89 3704 0044 0532 0130 00, see you at Lindenstrasse 12',
        'Kira [[AMOUNT:2,100.00 TL]], IBAN [[IBAN:TR33 0006 1005 1978 6457 8413 26]]',
      ),
    ],
  },

  // stock Notepad
  { screen: 'notes-list-a', from: 'v2-note-1.json', note: 'stock Notepad list as dumped (preinstalled samples)', edits: [] },
  {
    screen: 'notes-list-b',
    from: 'v2-note-1.json',
    note: 'stock Notepad list with the user notes',
    edits: [
      e('数学公式', 'Call [[NAME:Helmi Laine]] about the flat'),
      e('2022年01月11日', '[[DATE:2026年12月03日]]'),
      e('UX会议纪要', 'Passport [[ID:C01X00T47]] renew'),
      e('2022年01月01日', '[[DATE:2025年07月19日]]'),
      e('旅游心得', 'Gift ideas for [[NAME:Daisy Moss]]'),
      e('蛋糕做法', 'Wifi: [[SECRET:Tango!Sauna77]]'),
    ],
  },
  {
    screen: 'note-a',
    from: 'v2-note-4.json',
    note: 'stock Notepad editor, a note about a visit',
    edits: [
      e('标题', 'Visit [[NAME:Mrs Price]]'),
      e('13:38', '[[DATE:16:20]]'),
      e(
        'Meet at Lindenstrasse 12, 10969 Berlin (synthetic)',
        'Meet [[NAME:Svenja Hoffmann]] at [[ADDRESS:Mannerheimintie 12 B 7, 00100 Helsinki]], ring twice',
      ),
    ],
  },
  {
    screen: 'note-b',
    from: 'v2-note-4.json',
    note: 'stock Notepad editor, a note with account details',
    edits: [
      e('标题', 'Bank details'),
      e(
        'Meet at Lindenstrasse 12, 10969 Berlin (synthetic)',
        'Card [[CARD:5358 6610 0492 2171]], PIN [[SECRET:0827]], IBAN [[IBAN:ES66 2100 0418 4012 3456 7891]]',
      ),
    ],
  },
  {
    screen: 'note-c',
    from: 'v2-note-4.json',
    note: 'stock Notepad editor, a note about a person',
    edits: [
      e('标题', '[[NAME:Rob Little]]'),
      e(
        'Meet at Lindenstrasse 12, 10969 Berlin (synthetic)',
        'Born [[DATE:14 June 1988]], national insurance [[ID:AB 12 34 56 C]], meets his [[SENSITIVE:parole officer]] on Mondays',
      ),
    ],
  },
  { screen: 'note-d', from: 'v2-note-4.json', note: 'stock Notepad editor as dumped', edits: [] },
  { screen: 'note-recipe', from: 'v2-note-2.json', note: 'stock Notepad sample note (a recipe)', edits: [] },

  // stock Settings and launcher
  { screen: 'settings-home-a', from: 'v2-settings-1.json', note: 'stock Settings, device name as dumped', edits: [] },
  {
    screen: 'settings-home-b',
    from: 'v2-settings-1.json',
    note: 'stock Settings with a device named after its owner',
    edits: [e('Oniro Emulator', "[[NAME:Aino]]'s phone")],
  },
  { screen: 'settings-more', from: 'v2-settings-4.json', note: 'stock Settings, scrolled', edits: [] },
  { screen: 'settings-wlan', from: 'v2-settings-2.json', note: 'stock Settings, WLAN', edits: [] },
  { screen: 'settings-display', from: 'v1-stock-settings-2.json', note: 'stock Settings, Display', edits: [] },
  { screen: 'settings-language', from: 'v2-settings-5.json', note: 'stock Settings, language and region', edits: [] },
  { screen: 'launcher', from: 'v2-home-1.json', note: 'launcher, page 1', edits: [] },

  // stock Gallery, Files, App Store, Camera, Flashlight, Calculator
  { screen: 'gallery-photos', from: 'v2-gallery-1.json', note: 'stock Gallery, Photos tab, empty', edits: [] },
  { screen: 'gallery-photo-a', from: 'v2-gallery-3.json', note: 'stock Gallery, one photo open, as dumped', edits: [] },
  {
    screen: 'gallery-photo-b',
    from: 'v2-gallery-3.json',
    note: 'stock Gallery, a photo of an ID document named after its owner',
    edits: [
      e('invoice-synthetic.jpg', 'Passport [[NAME:Eleni Papadopoulou]].jpg'),
      e('28 November 2026 13:41', '[[DATE:2 Dec 2026]] [[DATE:18:05]]'),
    ],
  },
  { screen: 'files-location', from: 'v2-files-1.json', note: 'stock Files, Location page', edits: [] },
  {
    screen: 'files-phone',
    from: 'v2-files-2.json',
    note: 'stock Files, My phone, with a folder the user made',
    edits: [e('Documents', 'CV [[NAME:Giorgos Nikolaidis]]')],
  },
  { screen: 'appstore', from: 'v2-appstore-1.json', note: 'App Store, Discover (offline)', edits: [] },
];

// Texts already on the dumps that hold private values (all synthetic: put there by whoever made the dump).
export const LABELS: Record<string, string> = {
  "28 November 2026 13:41": "[[DATE:28 November 2026]] [[DATE:13:41]]",
  "+49 1512 3456789": "[[PHONE:+49 1512 3456789]]",
  "+49 30 5550199": "[[PHONE:+49 30 5550199]]",
  "15 Nov": "[[DATE:15 Nov]]",
  "20 Nov": "[[DATE:20 Nov]]",
  "25 Nov": "[[DATE:25 Nov]]",
  "27 Nov": "[[DATE:27 Nov]]",
  "2021年12月31日 02:08": "[[DATE:2021年12月31日]] [[DATE:02:08]]",
  "2021年12月31日": "[[DATE:2021年12月31日]]",
  "2022年01月01日": "[[DATE:2022年01月01日]]",
  "2022年01月05日": "[[DATE:2022年01月05日]]",
  "2022年01月11日": "[[DATE:2022年01月11日]]",
  "Ana Kovač": "[[NAME:Ana Kovač]]",
  "Maria Testerin": "[[NAME:Maria Testerin]]",
  "Meet at Lindenstrasse 12, 10969 Berlin (synthetic)": "Meet at [[ADDRESS:Lindenstrasse 12, 10969 Berlin]] (synthetic)",
  "Synthetic test: my IBAN is DE89 3704 0044 0532 0130 00, see you at Lindenstrasse 12": "Synthetic test: my IBAN is [[IBAN:DE89 3704 0044 0532 0130 00]], see you at [[ADDRESS:Lindenstrasse 12]]",
  "今天 13:38": "今天 [[DATE:13:38]]",
};

// Texts on the dumps that hold no private value, read one by one.
export const HARMLESS: string[] = [
  "0 items",
  "101.655586",
  "77/1",
  "Accessibility",
  "Add language",
  "Add phone number",
  "Albums",
  "All notes",
  "Amount",
  "Amount (EUR)",
  "Apps",
  "Automatic",
  "Battery",
  "Biometrics & screen lock",
  "Blindfold",
  "Blindfold setup",
  "Bluetooth",
  "Calculator",
  "Camera",
  "Chats",
  "Confirm transfer",
  "Contacts",
  "Create new contact",
  "Current account balance",
  "Current region",
  "DEMO",
  "Dark",
  "Dark mode",
  "Default",
  "Demo Bank",
  "Demo Chat",
  "Demo app, synthetic data",
  "Demo only. No money was sent.",
  "Discover",
  "Display & brightness",
  "Done",
  "Download",
  "Edit",
  "English",
  "Enter an amount above 0, for example 25.50.",
  "Enter the recipient name.",
  "Favorites",
  "Files Service",
  "Flashlight",
  "FlorisBoard",
  "Focus",
  "Gallery",
  "Games",
  "Here, all the sights and sounds of your life are organized chronologically. Just scroll to look back.",
  "Home screen & style",
  "IBAN",
  "Just now",
  "Language",
  "Language & region",
  "Library",
  "Light",
  "Location",
  "Messaging",
  "Mobile",
  "Mobile - Unknown",
  "Mobile network",
  "Monthly transit pass",
  "More",
  "More connectivity options",
  "My phone",
  "New contact",
  "New message",
  "New transfer",
  "No category",
  "No contacts",
  "Notepad",
  "Notifications & status bar",
  "Off",
  "Oniro App Store",
  "Oniro Emulator",
  "Open apps for your device",
  "Phone",
  "Photos",
  "Privacy & security",
  "Recently deleted",
  "Recipient name",
  "Reference",
  "Region",
  "Review",
  "Review transfer",
  "Ringtone",
  "Save to existing contact",
  "Save to: Phone",
  "Search apps and games",
  "Select multiple",
  "Send",
  "Send message",
  "Settings",
  "Sort by time",
  "Sounds & vibration",
  "Storage",
  "System",
  "Take a stroll down memory lane",
  "Text & display size",
  "Text message",
  "This IBAN is not valid. Check the digits.",
  "To improve positioning accuracy, apps and services can scan for WLAN networks even when WLAN is disabled. You can change this in Advanced settings.",
  "To: ",
  "Today",
  "Transfer confirmed",
  "UX会议纪要",
  "United Kingdom",
  "Used 4 GB of 8 GB",
  "Users & accounts",
  "View mode",
  "WLAN",
  "Yesterday - (0)",
  "invoice-synthetic.jpg",
  "music",
  "picture_white",
  "styles",
  "todo1",
  " 1.   添加鸡蛋、盐、糖、蛋糕粉\n 2.   加入玉米油、牛奶，烤箱预热15分钟\n 3.   加入葡萄干、核桃仁，烤箱定时40分钟\n\n",
  "‹ Back",
  "‹ Chats",
  "数学公式",
  "旅游心得",
  "标题",
  "样式",
  "清单",
  "玉米油40g",
  "生活",
  "相册",
  "糖60g",
  "蛋糕做法",
];

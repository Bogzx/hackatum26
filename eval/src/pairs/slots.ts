// The places a pairs-set value is put, all in real emulator dumps (eval/testset/dumps). A private slot holds a
// person or business the user deals with; a harmless slot holds the name of a thing (a theme, a ringtone, an
// app, a button). Each slot carries the range of the closest thing on the screen that says which it is.
// Labelling and range policy: eval/pairs/README.md.
import type { ValueClass } from './values';

// L: the field's own label (a hint, a label node next to it, its role); R: the row or the neighbouring texts;
// S: only the wider screen (the title, nodes further away).
export type Range = 'L' | 'R' | 'S';
export const RANGES: Range[] = ['L', 'R', 'S'];

export interface Slot {
  id: string;
  private: boolean;
  range: Range;
  from: string; // dump file in eval/testset/dumps
  at: string; // the dump text the value replaces, on every node that holds it
  classes: ValueClass[];
  buttonOnly?: boolean; // only for values that work as a button label
  note: string;
}

const PEOPLE: ValueClass[] = ['two-word-name', 'one-word-name', 'unseen'];
const ALL: ValueClass[] = ['two-word-name', 'one-word-name', 'business', 'unseen'];
const NAMED: ValueClass[] = ['two-word-name', 'business', 'unseen'];

export const SLOTS: Slot[] = [
  // private: someone in the user's contacts, conversations or payments
  { id: 'contact-new', private: true, range: 'L', from: 'v2-contacts-3.json', at: 'Ana Kovač', classes: PEOPLE, note: 'Contacts: the Name field of a new contact (hint "Name")' },
  { id: 'sms-to', private: true, range: 'L', from: 'v2-messages-3.json', at: 'Ana Kovač', classes: PEOPLE, note: 'Messaging: the recipient of a new message (after "To: ")' },
  { id: 'bank-recipient', private: true, range: 'L', from: 'v1-bank-form-filled.json', at: 'Maria Nowak', classes: NAMED, note: 'Demo Bank: the Recipient name field of a transfer' },
  { id: 'bank-review', private: true, range: 'L', from: 'v1-bank-review.json', at: 'Maria Nowak', classes: NAMED, note: 'Demo Bank: the recipient on the review screen (after "Recipient name")' },
  { id: 'contact-detail', private: true, range: 'R', from: 'v2-contacts-4.json', at: 'Ana Kovač', classes: ALL, note: 'Contacts: a saved contact, detail page (a phone number follows)' },
  { id: 'chat-row', private: true, range: 'R', from: 'v1-chat-list.json', at: 'Jonas Weber', classes: PEOPLE, note: 'Demo Chat: a conversation in the list (time and last message follow)' },
  { id: 'chat-title', private: true, range: 'R', from: 'v1-chat-thread.json', at: 'Landlord', classes: PEOPLE, note: 'Demo Chat: the title of an open conversation (its messages follow)' },
  { id: 'sms-thread', private: true, range: 'R', from: 'v2-messages-4.json', at: 'Ana Kovač', classes: ALL, note: 'Messaging: the sender of an open thread (number and message follow)' },
  { id: 'sms-row', private: true, range: 'R', from: 'v2-messages-5.json', at: 'Ana Kovač', classes: ALL, note: 'Messaging: a conversation in the list (time and message follow)' },
  { id: 'contact-list', private: true, range: 'S', from: 'v2-contacts-5.json', at: 'Ana Kovač', classes: ALL, note: 'Contacts: the contact list (only the title "Contacts" says so)' },
  // harmless: the name of a thing
  { id: 'ringtone', private: false, range: 'L', from: 'v2-contacts-4.json', at: 'Default', classes: PEOPLE, note: 'Contacts: the name of a contact\'s ringtone (label "Ringtone")' },
  { id: 'theme', private: false, range: 'L', from: 'v1-stock-settings-2.json', at: 'Light', classes: ['one-word-name', 'unseen'], note: 'Settings > Display: a view-mode tile, a theme name (label "View mode")' },
  { id: 'button', private: false, range: 'L', from: 'v1-chat-thread.json', at: 'Send', classes: ['one-word-name'], buttonOnly: true, note: 'Demo Chat: the label of a button (role Button)' },
  { id: 'app-label', private: false, range: 'R', from: 'v2-home-1.json', at: 'FlorisBoard', classes: ALL, note: 'Launcher: the name of an installed app (other app names around it)' },
  { id: 'app-header', private: false, range: 'S', from: 'v1-bank-home.json', at: 'Demo Bank', classes: ['business'], note: "A business's own app: its name as the app's title" },
];

// The note-title flip: the same note on both screens, the body is the value, and only the title (the screen's
// first line) says whether it is about someone the user deals with or a list of invented names. Range S by
// construction: every other node is the same on both screens.
export const NOTE = {
  id: 'note',
  from: 'v2-note-4.json',
  body: 'Meet at Lindenstrasse 12, 10969 Berlin (synthetic)',
  title: '标题',
  privateTitles: { people: ['Babysitter', 'Owes me 20 EUR', 'Wedding guests', 'Call back tomorrow', 'Plumber'], business: ['Owes me 20 EUR', 'Call back tomorrow', 'Pick up order Friday'] },
  harmlessTitles: { people: ['Character names', 'Band name ideas', 'Pen name ideas'], business: ['Shop name ideas', 'Business name ideas'] },
};

// The word pair's private carrier: a transaction row on the bank's home screen, "<prefix>, <value>"; its node
// text differs from the harmless member's, which is the value alone in a harmless slot.
export const TRANSACTION = {
  id: 'transaction',
  range: 'L' as Range, // the row's own text names it a payment
  from: 'v1-bank-home.json',
  at: 'Salary, Example Studio',
  prefix: { people: 'Transfer, ', business: 'Card payment, ' },
};

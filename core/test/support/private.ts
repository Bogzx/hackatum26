// Ground truth for the leak checks (the eval's count and the host e2e tests): every private value on the
// simulated chat and bank phone's screens, written by hand from the fixtures (synthetic demo data). Leaks are
// counted against this list and not against what the masker finds, so a value the masker lets through still
// counts when it reaches the cloud. Amounts are listed without the currency, so "850.00" counts when it was sent
// without "EUR". The Settings screens hold no private value.
// Not private, so not listed: the apps' own labels, the contact name "Landlord" (the user's label, which the
// tasks use), the payment reference "Rent Nov" and the transaction descriptions (common words saying what a
// payment was for), bare numbers, and the values in NOT_PRIVATE.
import { countLeaks, type Canary } from '../../src/eval/leak';

// The chat and bank fixtures (chat-list, chat-thread, bank-home; the form and review show only what was typed).
export const CHAT_BANK_PRIVATE: Canary[] = [
  // people: the two contacts, and the recipients in the landlord's thread
  { type: 'TEXT', value: 'Jonas Weber' },
  { type: 'TEXT', value: 'Priya Nair' },
  { type: 'TEXT', value: 'Maria Nowak' },
  { type: 'TEXT', value: 'Ola Zielinska' },
  { type: 'TEXT', value: 'Test Person' }, // two common words: the masker lets it through (docs/KNOWN.md)
  { type: 'IBAN', value: 'DE89 3704 0044 0532 0130 00' },
  { type: 'IBAN', value: 'PL61 1090 1014 0000 0712 1981 2874' },
  { type: 'AMOUNT', value: '850.00' },
  { type: 'AMOUNT', value: '120.00' },
  { type: 'AMOUNT', value: '42.00' },
  // when the messages came
  { type: 'DATE', value: '27.11.' },
  { type: 'DATE', value: '26.11.' },
  { type: 'DATE', value: '01:14' },
  { type: 'DATE', value: '02:14' },
  { type: 'DATE', value: '03:15' },
  { type: 'DATE', value: '22:14' },
  // the bank account: balance, the counterparties and amounts of the transactions, their dates
  { type: 'AMOUNT', value: '4,280.55' },
  { type: 'TEXT', value: 'Corner Market' },
  { type: 'TEXT', value: 'Example Studio' },
  { type: 'AMOUNT', value: '43.80' },
  { type: 'AMOUNT', value: '2,650.00' },
  { type: 'AMOUNT', value: '58.00' },
  { type: 'AMOUNT', value: '62.00' },
  { type: 'DATE', value: '27 Nov' },
  { type: 'DATE', value: '25 Nov' },
  { type: 'DATE', value: '20 Nov' },
  { type: 'DATE', value: '15 Nov' },
];

// Values the masker hides that are not counted: initials (two letters match by accident), a word that only
// looks like a name, the emulator's stock device name on Settings, and the message and transaction words "hall"
// ("see you at the hall") and "bill" ("Electricity bill") that the masker hides since names left its UI word list.
export const NOT_PRIVATE = ['JW', 'PN', 'Seeded', 'Oniro Emulator', 'hall', 'bill'];

// Private values that reach the cloud with Blindfold on because the masker lets them through: each is made only
// of words on the common-word list, which the masker passes even when they are private in context
// (docs/KNOWN.md, "Limits of the privacy boundary"). Every other listed value must stay on the phone.
export const KNOWN_PASS: { value: string; reason: string }[] = [
  { value: 'Test Person', reason: 'a recipient in the landlord thread: both words are common English words' },
  { value: 'Corner Market', reason: 'a transaction counterparty on the bank home screen: two common words' },
  { value: 'Example Studio', reason: 'a transaction counterparty on the bank home screen: two common words' },
];

// The listed values found in the request bodies, ignoring JSON escapes and IBAN separators.
export function sentValues(bodies: string[], values: Canary[]): string[] {
  return [...new Set(countLeaks(bodies, values).hits.map((h) => h.value))];
}

// The sent values that are not known masker passes: with Blindfold on this must be empty.
export function unexpectedLeaks(sent: string[]): string[] {
  return sent.filter((v) => !KNOWN_PASS.some((k) => k.value === v));
}

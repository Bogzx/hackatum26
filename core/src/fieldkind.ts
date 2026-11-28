// Classifies a target node by the kind of value it takes, from its role, flags, hint and the nearest label.
// Runs on the device over raw text. Knows no app.

import { RawNode, RawScreen } from './result';

export type FieldKind =
  | 'iban'
  | 'name'
  | 'amount'
  | 'email'
  | 'phone'
  | 'date'
  | 'address'
  | 'message'
  | 'search'
  | 'password'
  | 'unknown';

interface KindWords {
  kind: FieldKind;
  words: string[];
}

// A postal address or a part of one (street, house number, post code, city), or where something takes place (an
// event's location: a venue's name and its address).
const ADDRESS_WORDS: string[] = ['address', 'adresse', 'adres', 'anschrift', 'street', 'straße', 'strasse', 'ulica',
  'house number', 'hausnummer', 'numer domu', 'post code', 'postcode', 'postal code', 'zip', 'plz', 'postleitzahl',
  'kod pocztowy', 'city', 'town', 'stadt', 'wohnort', 'miasto', 'miejscowość', 'location', 'place', 'venue', 'where',
  'ort', 'veranstaltungsort', 'treffpunkt', 'miejsce', 'lokalizacja', 'gdzie'];

// Checked in order; a keyword matches at the start of a word of the label.
const KEYWORDS: KindWords[] = [
  { kind: 'password', words: ['password', 'passwort', 'hasło', 'haslo', 'pin'] },
  { kind: 'search', words: ['search', 'suche', 'suchen', 'szukaj', 'wyszukaj', 'find'] },
  {
    kind: 'iban',
    words: ['iban', 'account number', 'kontonummer', 'numer konta', 'numer rachunku', 'nr rachunku', 'nr konta',
      'bank account', 'konto', 'rachunek'],
  },
  { kind: 'email', words: ['e-mail', 'email', 'mail'] },
  { kind: 'phone', words: ['phone', 'telefon', 'tel', 'mobile', 'handy', 'komórk'] },
  { kind: 'amount', words: ['amount', 'betrag', 'kwota', 'sum', 'summe', 'price', 'preis', 'cena'] },
  { kind: 'date', words: ['date', 'datum', 'data', 'termin'] },
  { kind: 'address', words: ADDRESS_WORDS },
  {
    kind: 'name',
    words: ['recipient', 'payee', 'beneficiary', 'name', 'full name', 'empfänger', 'odbiorca', 'nazwa', 'imię',
      'nazwisko', 'kontoinhaber'],
  },
  {
    kind: 'message',
    words: ['message', 'nachricht', 'wiadomość', 'wiadomosc', 'reply', 'comment', 'kommentar', 'write', 'schreib',
      'napisz', 'reference', 'verwendungszweck', 'tytuł', 'tytul', 'note', 'notiz', 'notatka', 'subject', 'betreff'],
  },
];

// The kinds that say exactly which value a field takes.
const TYPED_KINDS: FieldKind[] = ['iban', 'name', 'amount', 'email', 'phone', 'date', 'address'];

const INPUT_ROLES: string[] = ['textinput', 'textarea', 'search', 'textfield', 'edittext', 'richeditor'];

// Max distance in pixels between a field and the label that names it.
const LABEL_RANGE = 120;

export function isInputNode(node: RawNode): boolean {
  return node.flags.indexOf('editable') >= 0 || INPUT_ROLES.indexOf(node.role.toLowerCase()) >= 0;
}

export function classifyField(node: RawNode, screen: RawScreen): FieldKind {
  if (node.flags.indexOf('password') >= 0) {
    return 'password';
  }
  // A search control or a message editor stays one whatever its placeholder or label says it holds, except a text
  // area whose own placeholder names a typed kind (Calendar's one-line "Location" box: owner, 2026-11-28).
  const role = node.role.toLowerCase();
  if (role === 'search') {
    return 'search';
  }
  if (role === 'textarea') {
    const hinted = kindOf(node.hint);
    return TYPED_KINDS.indexOf(hinted) >= 0 ? hinted : 'message';
  }
  if (role === 'richeditor') {
    return 'message';
  }
  const own = kindOf(node.hint);
  if (own !== 'unknown') {
    return own;
  }
  const label = kindOf(nearestLabel(node, screen));
  if (label !== 'unknown') {
    return label;
  }
  return 'unknown';
}

// The field's own visible label: the closest non-input text node above it or to its left. When that node is a
// button or another clickable control, its text names the control, so the field has no visible label ('').
export function nearestLabel(node: RawNode, screen: RawScreen): string {
  let best: RawNode | undefined = undefined;
  let bestDist = LABEL_RANGE + 1;
  for (const other of screen.nodes) {
    if (other.id === node.id || other.text.trim().length === 0 || isInputNode(other)) {
      continue;
    }
    const d = labelDistance(other.bounds, node.bounds);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }
  if (best === undefined || best.flags.indexOf('clickable') >= 0 || best.role.toLowerCase() === 'button') {
    return '';
  }
  return best.text;
}

// What the phone calls a field (the approval, the step log): its own hint, else the label next to it.
export function fieldLabel(node: RawNode, screen: RawScreen): string {
  return node.hint.length > 0 ? node.hint : nearestLabel(node, screen);
}

// What the phone's step log calls an action's target, from the raw screen (it never leaves the phone): a field
// by its label, any other node by its own text or hint, else by the first text inside it in reading order that is
// longer than initials, as a row is named by its title ("Landlord", not the avatar's "L" or the preview below).
export function displayLabel(node: RawNode, screen: RawScreen): string {
  if (isInputNode(node)) {
    return fieldLabel(node, screen);
  }
  if (node.text.trim().length > 0) {
    return clip(node.text);
  }
  if (node.hint.trim().length > 0) {
    return clip(node.hint);
  }
  const inner: RawNode[] = [];
  for (const other of screen.nodes) {
    if (other.text.trim().length > 0 && isInside(other, node.id, screen)) {
      inner.push(other);
    }
  }
  const ordered = readingOrder(inner);
  for (const n of ordered) {
    if (n.text.trim().length > MAX_INITIALS) {
      return clip(n.text);
    }
  }
  return ordered.length > 0 ? clip(ordered[0].text) : '';
}

const MAX_DISPLAY_LABEL = 80;
// An avatar's letters ("L", "JW").
const MAX_INITIALS = 2;

// Top to bottom, then left to right; tree order when a node has no position.
function readingOrder(nodes: RawNode[]): RawNode[] {
  for (const n of nodes) {
    if (n.bounds.length < 4) {
      return nodes;
    }
  }
  return nodes.slice().sort((a: RawNode, b: RawNode): number =>
    a.bounds[1] !== b.bounds[1] ? a.bounds[1] - b.bounds[1] : a.bounds[0] - b.bounds[0]);
}

function clip(text: string): string {
  const t = text.trim();
  return t.length > MAX_DISPLAY_LABEL ? t.substring(0, MAX_DISPLAY_LABEL - 1) + '…' : t;
}

// Whether a node lies under the node `ancestor` (parent links; a broken tree ends the walk).
function isInside(node: RawNode, ancestor: number, screen: RawScreen): boolean {
  let parent = node.parent;
  for (let hops = 0; hops < screen.nodes.length && parent >= 0; hops++) {
    if (parent === ancestor) {
      return true;
    }
    let next = -1;
    for (const n of screen.nodes) {
      if (n.id === parent) {
        next = n.parent;
        break;
      }
    }
    parent = next;
  }
  return false;
}

// Distance from a label's box to a field's box when the label sits above or to the left; otherwise large.
function labelDistance(label: number[], field: number[]): number {
  if (label.length < 4 || field.length < 4) {
    return LABEL_RANGE + 1;
  }
  const overlapX = label[0] < field[2] && field[0] < label[2];
  const overlapY = label[1] < field[3] && field[1] < label[3];
  if (overlapX && label[3] <= field[1] + 2) {
    return field[1] - label[3];
  }
  if (overlapY && label[2] <= field[0] + 2) {
    return field[0] - label[2];
  }
  return LABEL_RANGE + 1;
}

export function kindOf(label: string): FieldKind {
  const text = ' ' + label.toLowerCase().split('\n').join(' ') + ' ';
  for (const entry of KEYWORDS) {
    for (const w of entry.words) {
      if (startsWord(text, w)) {
        return entry.kind;
      }
    }
  }
  return 'unknown';
}

function startsWord(text: string, word: string): boolean {
  let from = 0;
  while (from < text.length) {
    const i = text.indexOf(word, from);
    if (i < 0) {
      return false;
    }
    if (i === 0 || !isWordChar(text.charCodeAt(i - 1))) {
      return true;
    }
    from = i + 1;
  }
  return false;
}

function isWordChar(c: number): boolean {
  return (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c >= 0xc0;
}

// The tag free text gets from the field or label it sits in: NAME in a name field or under a name label, ADDRESS
// in or under an address one, else TEXT. A tag only narrows where the value may be typed (sink.ts), so a wrong
// guess can refuse a value but never send one somewhere new. A label of another node counts only when it is short,
// as a label is: a chat message above a value names nothing.
export type FreeTextTag = 'TEXT' | 'NAME' | 'ADDRESS';

const MAX_LABEL_CHARS = 32;
const MAX_LABEL_WORDS = 4;

export function freeTextTag(node: RawNode, screen: RawScreen): FreeTextTag {
  if (node.flags.indexOf('password') >= 0) {
    return 'TEXT';
  }
  let kind: FieldKind = 'unknown';
  if (isInputNode(node)) {
    kind = classifyField(node, screen);
  } else {
    const label = nearestLabel(node, screen);
    kind = isShortLabel(label) ? kindOf(label) : 'unknown';
  }
  if (kind === 'name') {
    return 'NAME';
  }
  return kind === 'address' ? 'ADDRESS' : 'TEXT';
}

function isShortLabel(label: string): boolean {
  const t = label.trim();
  if (t.length === 0 || t.length > MAX_LABEL_CHARS || '.?!'.indexOf(t.charAt(t.length - 1)) >= 0) {
    return false;
  }
  return t.split(' ').filter((w: string) => w.length > 0).length <= MAX_LABEL_WORDS;
}

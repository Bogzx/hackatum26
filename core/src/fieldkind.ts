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
  | 'message'
  | 'search'
  | 'password'
  | 'unknown';

interface KindWords {
  kind: FieldKind;
  words: string[];
}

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
  // A search control or a message editor stays one whatever its placeholder or label says it holds.
  const role = node.role.toLowerCase();
  if (role === 'search') {
    return 'search';
  }
  if (role === 'textarea' || role === 'richeditor') {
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
// by its label, any other node by its own text or hint, else by the texts inside it, as a screen reader names a
// row ("L, Landlord, 03:15, ...").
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
  const texts: string[] = [];
  for (const other of screen.nodes) {
    if (other.text.trim().length > 0 && isInside(other, node.id, screen)) {
      texts.push(other.text.trim());
    }
  }
  return clip(texts.join(', '));
}

const MAX_DISPLAY_LABEL = 80;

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

// Controls that commit a payment, a purchase or a deletion: only the owner presses them, never the agent, whatever
// the task says. Decided on the control's own visible label (fieldkind's displayLabel), never on an app's name. A
// label commits when its first words are one of COMMIT_PHRASES ("Pay 850.00 EUR", "Delete contact", "Place order").
// Save, Review, Next, OK, Send and switches are not on the list.

import { displayLabel } from './fieldkind';
import { RawNode, RawScreen } from './result';

const COMMIT_PHRASES: string[][] = [
  ['pay'],
  ['buy'],
  ['purchase'],
  ['delete'],
  ['place', 'order'],
  ['confirm', 'transfer'],
  ['confirm', 'payment'],
  ['confirm', 'order'],
  ['confirm', 'purchase'],
];

// The control's label when a tap on it commits ('' when it does not).
export function commitLabel(node: RawNode, screen: RawScreen): string {
  const label = displayLabel(node, screen);
  const words = wordsOf(label.toLowerCase());
  for (const phrase of COMMIT_PHRASES) {
    if (phrase.length <= words.length && phrase.every((w: string, i: number) => words[i] === w)) {
      return label;
    }
  }
  return '';
}

// The runs of the letters a-z in `text`, in order.
function wordsOf(text: string): string[] {
  const out: string[] = [];
  let word = '';
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (c >= 'a' && c <= 'z') {
      word += c;
    } else if (word.length > 0) {
      out.push(word);
      word = '';
    }
  }
  if (word.length > 0) {
    out.push(word);
  }
  return out;
}

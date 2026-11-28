// Name memory: names taken from slots where the context says they are a name, masked by rule on every later
// screen (masker.ts rememberedSpans). Only strong slots are read, so a word that merely looks like a name in a
// chat line or a list row never gets in; and a remembered name can only add masking.

import { WORDS_PLATFORM } from './data/words_platform';
import { WORDS_UI } from './data/words_ui';
import { classifyField, isInputNode } from './fieldkind';
import { CommonWords } from './masker';
import { controlLabels } from './pii-encode';
import { RawNode, RawScreen } from './result';
import { isLetter } from './rules/span';

// The most names the phone keeps; past it the oldest go.
export const MAX_NAMES: number = 200;
const MAX_NAME_WORDS: number = 4;
const MAX_NAME_CHARS: number = 60;
const NAME_JOINERS: string = "-'’";

let uiWords: Set<string> | undefined = undefined;

// The stock apps' own words and our UI words: a "name" made only of these is a placeholder or a label.
function isUiWord(word: string): boolean {
  if (uiWords === undefined) {
    uiWords = new Set<string>();
    for (const list of [WORDS_UI, WORDS_PLATFORM]) {
      for (const w of list.split(' ')) {
        if (w.length > 0) {
          uiWords.add(w);
        }
      }
    }
  }
  return uiWords.has(word.toLowerCase());
}

// The names in the strong slots of a screen: the text of an input field the phone classifies as a name field
// (Name, Recipient, Sender, Contact). A name of several words is kept whole unless all of them are UI words; a single
// word only when it is on no word list. A control label's text is never a name.
export function capturedNames(raw: RawScreen, words: CommonWords): string[] {
  const controls = controlLabels(raw);
  const controlTexts: string[] = raw.nodes.filter((n: RawNode) => controls.has(n.id))
    .map((n: RawNode) => n.text.trim().toLowerCase());
  const out: string[] = [];
  for (const n of raw.nodes) {
    if (!isInputNode(n) || n.flags.indexOf('password') >= 0 || classifyField(n, raw) !== 'name') {
      continue;
    }
    const value = n.text.trim().split(' ').filter((w: string) => w.length > 0).join(' ');
    if (value.length === 0 || value === n.hint.trim() || controlTexts.indexOf(value.toLowerCase()) >= 0) {
      continue;
    }
    if (isNameShaped(value, words) && out.indexOf(value) < 0) {
      out.push(value);
    }
  }
  return out;
}

function isNameShaped(value: string, words: CommonWords): boolean {
  if (value.length < 2 || value.length > MAX_NAME_CHARS) {
    return false;
  }
  const parts = value.split(' ');
  if (parts.length > MAX_NAME_WORDS) {
    return false;
  }
  for (const p of parts) {
    for (let i = 0; i < p.length; i++) {
      if (!isLetter(p.charCodeAt(i)) && NAME_JOINERS.indexOf(p.charAt(i)) < 0) {
        return false;
      }
    }
  }
  if (parts.length === 1) {
    return !words.has(value) && !isUiWord(value);
  }
  return parts.filter((p: string) => !isUiWord(p)).length > 0;
}

// `known` plus the names of `added` it does not hold yet (letter case ignored), oldest first, at most `cap`.
export function mergeNames(known: string[], added: string[], cap: number): string[] {
  const out: string[] = known.slice();
  const lower: string[] = known.map((k: string) => k.toLowerCase());
  for (const a of added) {
    if (lower.indexOf(a.toLowerCase()) < 0) {
      out.push(a);
      lower.push(a.toLowerCase());
    }
  }
  return out.length > cap ? out.slice(out.length - cap) : out;
}

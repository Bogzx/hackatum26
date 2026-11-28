// Token-level default-deny masker. Rules name typed spans first (IBAN, card, email, ...). Every other word
// passes only if it is in the common-word allow-list; runs of other words become one <TEXT_n>. Punctuation and
// whitespace are kept. Chrome is not special: labels, hints and titles go through the same filter.
// The task is the exception: each of its unknown words gets its own handle, and a screen word the task named
// keeps that handle inside a run ("send <TEXT_1> the rent" ... "to <TEXT_1> <TEXT_9>").

import { WORDS_DE } from './data/words_de';
import { WORDS_EN } from './data/words_en';
import { WORDS_PL } from './data/words_pl';
import { WORDS_UI } from './data/words_ui';
import { classifyField, freeTextTag, FreeTextTag, isInputNode } from './fieldkind';
import { RawScreen } from './result';
import { findSpans } from './rules/index';
import { isInvisible, isLetter, Span } from './rules/span';
import { Origin, Vault } from './vault';
import { Screen, WireNode } from './wire';

export class CommonWords {
  private words: Set<string> = new Set<string>();

  constructor(lists: string[]) {
    for (const list of lists) {
      for (const w of list.split(' ')) {
        if (w.length > 0) {
          this.words.add(w);
        }
      }
    }
  }

  has(word: string): boolean {
    return this.words.has(word.toLowerCase());
  }

  size(): number {
    return this.words.size;
  }
}

let defaults: CommonWords | undefined = undefined;

// The bundled EN + DE + PL + UI allow-list, built once on first use.
export function defaultWords(): CommonWords {
  if (defaults === undefined) {
    defaults = new CommonWords([WORDS_EN, WORDS_DE, WORDS_PL, WORDS_UI]);
  }
  return defaults;
}

// Separators that may sit inside one masked run ("Anna Kowalska", "Anna-Maria", "O'Brien").
const RUN_JOINERS = " -'’ ";

export function maskText(text: string, vault: Vault, words: CommonWords, origin: Origin): string {
  return maskSpans(text, vault, words, origin, false, 'TEXT');
}

// The task text, masked before any screen of the session.
export function maskTask(text: string, vault: Vault, words: CommonWords): string {
  const origin: Origin = { app: '', node: -1, fieldKind: 'task' };
  return maskSpans(text, vault, words, origin, true, 'TEXT');
}

// `tag` is the type every run of unknown words gets (TEXT, or NAME/ADDRESS from the node's field or label).
function maskSpans(text: string, vault: Vault, words: CommonWords, origin: Origin, isTask: boolean,
  tag: FreeTextTag): string {
  const spans: Span[] = findSpans(text);
  let out = '';
  let pos = 0;
  for (const s of spans) {
    out += maskWords(text.substring(pos, s.start), vault, words, origin, isTask, tag);
    out += vault.handleFor(s.type, s.value, origin);
    pos = s.end;
  }
  out += maskWords(text.substring(pos), vault, words, origin, isTask, tag);
  return out;
}

// Masks a piece of text that holds no rule span: words are kept, take the task's handle, or are merged into
// <TEXT_n> runs of words of one letter case.
function maskWords(text: string, vault: Vault, words: CommonWords, origin: Origin, isTask: boolean,
  tag: FreeTextTag): string {
  let out = '';
  let i = 0;
  let runStart = -1; // start of the current run of unknown words
  let runEnd = -1; // end of its last word
  let runCase = NO_CASE; // the letter case of the run's words
  while (i < text.length) {
    if (!isLetter(text.charCodeAt(i))) {
      if (runStart < 0 || RUN_JOINERS.indexOf(text.charAt(i)) < 0) {
        if (runStart >= 0) {
          out += vault.handleFor(tag, text.substring(runStart, runEnd), origin) + text.substring(runEnd, i);
          runStart = -1;
        }
        out += text.charAt(i);
      }
      i++;
      continue;
    }
    const j = wordEnd(text, i);
    const word = text.substring(i, j);
    const own = ownToken(word, vault, words, origin, isTask);
    if (own !== undefined) {
      if (runStart >= 0) {
        out += vault.handleFor(tag, text.substring(runStart, runEnd), origin) + text.substring(runEnd, i);
        runStart = -1;
      }
      out += own;
    } else {
      const c = caseOf(word);
      if (runStart >= 0 && runCase !== NO_CASE && c !== NO_CASE && c !== runCase) {
        out += vault.handleFor(tag, text.substring(runStart, runEnd), origin) + text.substring(runEnd, i);
        runStart = -1;
      }
      if (runStart < 0) {
        runStart = i;
        runCase = c;
      } else if (runCase === NO_CASE) {
        runCase = c;
      }
      runEnd = j;
    }
    i = j;
  }
  if (runStart >= 0) {
    out += vault.handleFor(tag, text.substring(runStart, runEnd), origin) + text.substring(runEnd);
  }
  return out;
}

const NO_CASE = 0;
const UPPER = 1;
const LOWER = 2;

// Whether a word starts with a capital. A run of unknown words splits where the case changes, so a name in
// prose of a language without a word list ("sono Giuseppe Bianchi") keeps a handle of its own.
function caseOf(word: string): number {
  const first = word.charAt(0);
  const upper = first.toUpperCase();
  if (upper === first.toLowerCase()) {
    return NO_CASE;
  }
  return first === upper ? UPPER : LOWER;
}

// The end of the word starting at i. Invisible characters between letters belong to the word.
export function wordEnd(text: string, i: number): number {
  let j = i;
  while (j < text.length) {
    if (isLetter(text.charCodeAt(j))) {
      j++;
      continue;
    }
    let k = j;
    while (k < text.length && isInvisible(text.charCodeAt(k))) {
      k++;
    }
    if (k === j || k >= text.length || !isLetter(text.charCodeAt(k))) {
      return j;
    }
    j = k;
  }
  return j;
}

// What a word stands for on its own: itself if common, a handle of its own if the task has it, else undefined
// (it joins the run of unknown words around it).
function ownToken(word: string, vault: Vault, words: CommonWords, origin: Origin, isTask: boolean): string | undefined {
  if (words.has(visible(word))) {
    return word;
  }
  return isTask ? vault.handleForTaskWord(word, origin) : vault.taskWordHandle(word);
}

// The word without its invisible characters, as the allow-list compares it.
export function visible(word: string): string {
  let out = '';
  for (let i = 0; i < word.length; i++) {
    if (!isInvisible(word.charCodeAt(i))) {
      out += word.charAt(i);
    }
  }
  return out;
}

export function maskScreen(raw: RawScreen, vault: Vault, words: CommonWords): Screen {
  const nodes: WireNode[] = [];
  for (const n of raw.nodes) {
    const kind = isInputNode(n) ? classifyField(n, raw) : 'unknown';
    const origin: Origin = { app: raw.app, node: n.id, fieldKind: kind };
    const secret = n.flags.indexOf('password') >= 0 && n.text.length > 0;
    const tag = freeTextTag(n, raw);
    const node: WireNode = {
      id: n.id,
      role: n.role,
      text: secret ? vault.handleFor('TEXT', n.text, origin) : maskSpans(n.text, vault, words, origin, false, tag),
      hint: maskText(n.hint, vault, words, origin),
      bounds: n.bounds.slice(),
      flags: n.flags.slice(),
      parent: n.parent,
    };
    nodes.push(node);
  }
  const screen: Screen = { app: raw.app, nodes: nodes };
  return screen;
}

// Blindfold off (the comparison run): the raw screen as is, except that password fields stay empty.
export function unmaskedScreen(raw: RawScreen): Screen {
  const nodes: WireNode[] = [];
  for (const n of raw.nodes) {
    const node: WireNode = {
      id: n.id,
      role: n.role,
      text: n.flags.indexOf('password') >= 0 ? '' : n.text,
      hint: n.hint,
      bounds: n.bounds.slice(),
      flags: n.flags.slice(),
      parent: n.parent,
    };
    nodes.push(node);
  }
  const screen: Screen = { app: raw.app, nodes: nodes };
  return screen;
}

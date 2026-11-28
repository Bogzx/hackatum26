// Token-level default-deny masker. Rules name typed spans first (IBAN, card, email, ...). Every other word
// passes only if it is in the common-word allow-list; runs of other words become one <TEXT_n>. Punctuation and
// whitespace are kept. Chrome is not special: labels, hints and titles go through the same filter.

import { WORDS_DE } from './data/words_de';
import { WORDS_EN } from './data/words_en';
import { WORDS_PL } from './data/words_pl';
import { WORDS_UI } from './data/words_ui';
import { classifyField, isInputNode } from './fieldkind';
import { RawScreen } from './result';
import { findSpans } from './rules/index';
import { Span } from './rules/span';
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
  const spans: Span[] = findSpans(text);
  let out = '';
  let pos = 0;
  for (const s of spans) {
    out += maskWords(text.substring(pos, s.start), vault, words, origin);
    out += vault.handleFor(s.type, s.value, origin);
    pos = s.end;
  }
  out += maskWords(text.substring(pos), vault, words, origin);
  return out;
}

// Masks a piece of text that holds no rule span: words are kept or merged into <TEXT_n> runs.
function maskWords(text: string, vault: Vault, words: CommonWords, origin: Origin): string {
  let out = '';
  let i = 0;
  let runStart = -1; // start of the current run of unknown words
  let runEnd = -1; // end of its last word
  while (i < text.length) {
    if (!isLetter(text.charCodeAt(i))) {
      if (runStart < 0 || RUN_JOINERS.indexOf(text.charAt(i)) < 0) {
        if (runStart >= 0) {
          out += vault.handleFor('TEXT', text.substring(runStart, runEnd), origin) + text.substring(runEnd, i);
          runStart = -1;
        }
        out += text.charAt(i);
      }
      i++;
      continue;
    }
    let j = i;
    while (j < text.length && isLetter(text.charCodeAt(j))) {
      j++;
    }
    const word = text.substring(i, j);
    if (words.has(word)) {
      if (runStart >= 0) {
        out += vault.handleFor('TEXT', text.substring(runStart, runEnd), origin) + text.substring(runEnd, i);
        runStart = -1;
      }
      out += word;
    } else {
      if (runStart < 0) {
        runStart = i;
      }
      runEnd = j;
    }
    i = j;
  }
  if (runStart >= 0) {
    out += vault.handleFor('TEXT', text.substring(runStart, runEnd), origin) + text.substring(runEnd);
  }
  return out;
}

// Letters of any script count as word characters; digits are handled by the rules (every digit run is a span).
function isLetter(c: number): boolean {
  if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
    return true;
  }
  if (c < 0xc0 || c === 0xd7 || c === 0xf7) {
    return false;
  }
  if ((c >= 0x2000 && c <= 0x2bff) || (c >= 0x3000 && c <= 0x303f) || c === 0xfeff) {
    return false;
  }
  return true;
}

export function maskScreen(raw: RawScreen, vault: Vault, words: CommonWords): Screen {
  const nodes: WireNode[] = [];
  for (const n of raw.nodes) {
    const kind = isInputNode(n) ? classifyField(n, raw) : 'unknown';
    const origin: Origin = { app: raw.app, node: n.id, fieldKind: kind };
    const secret = n.flags.indexOf('password') >= 0 && n.text.length > 0;
    const node: WireNode = {
      id: n.id,
      role: n.role,
      text: secret ? vault.handleFor('TEXT', n.text, origin) : maskText(n.text, vault, words, origin),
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

// Blindfold off: the raw screen as is (demo step 5 only), except that password fields stay empty.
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

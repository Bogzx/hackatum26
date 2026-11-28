// pii-encode-v3: one PII candidate -> 64 int32 ids for the on-phone reviewer model. The reference for
// core/src/pii-encode.ts (core owns the product copy; ml/model/golden/pii-encode-v3.json pins both).
// Written in the ArkTS-compatible subset so core can take it as is. The spec is ml/model/ENCODING.md.

import { CommonWords } from '../../../../core/src/masker';
import { PiiCandidate } from '../../../../core/src/ports';
import { findSpans } from '../../../../core/src/rules/index';
import { isInvisible, isLetter, Span } from '../../../../core/src/rules/span';

export const ENCODER_NAME = 'pii-encode-v3';
export const SEQ_LEN = 64;
export const VOCAB = 8192;

export const PAD = 0;
export const CLS = 1;
export const SEP = 2;
const RESERVED = 4;

// Caps per segment, so the 64 ids always hold every segment.
const NODE_BEFORE = 12;
const NODE_AFTER = 9;
const LABEL_MAX = 4;
const NEIGHBOUR_MAX = 4;
const PER_NEIGHBOUR = 5;
const GIST_WORDS = 2;
const GIST_TYPES = 2;

const FLAGS: string[] = ['clickable', 'editable', 'checkable', 'scrollable'];
const PUNCT = '.,:;!?()/&@#';
const SENTENCE_END = '.!?';

// The screen around a candidate, the same for every candidate of one screen (screenGist in candidates.ts).
export interface ScreenGist {
  title: string; // the screen's title text ('' when none)
  types: string[]; // rule span types present in the screen's texts, in GIST_ORDER
}

// What the encoder needs beyond PiiCandidate's v2 fields: the screen gist (proposed as a new PiiCandidate field).
export interface PiiCandidateV2 extends PiiCandidate {
  gist: ScreenGist;
  flags: string[]; // the node's own flags
  parentRole: string; // '' for a root
  parentFlags: string[];
  fieldKind: string; // classifyField for an input node, '' otherwise
}

export interface Encoded {
  kind: 'ok';
  ids: number[]; // exactly SEQ_LEN
}

export interface NoCandidateWord {
  kind: 'no_word';
  message: string;
}

export type EncodeResult = Encoded | NoCandidateWord;

// One token of a text in the masked view: a word (kept or masked), a rule span or a punctuation mark.
export interface Tok {
  start: number;
  end: number;
  kind: string; // 'w' allow-listed word, 'u' masked word, 'y' rule span, 'o' punctuation
  value: string; // lowercased word, shape, span type or the mark
}

// FNV-1a 32 over the UTF-16 code units of key.
export function fnv1a32(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h = (h ^ key.charCodeAt(i)) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export function hashId(key: string, vocab: number): number {
  return RESERVED + (fnv1a32(key) % (vocab - RESERVED));
}

// X upper, x other letter, d digit, repeats collapsed, at most 4 characters ("Anna" -> "Xx", "McKay" -> "XxXx").
export function shapeOf(word: string): string {
  let out = '';
  for (let i = 0; i < word.length; i++) {
    const ch = word.charAt(i);
    const c = word.charCodeAt(i);
    let s = 'x';
    if (c >= 48 && c <= 57) {
      s = 'd';
    } else if (ch !== ch.toLowerCase()) {
      s = 'X';
    }
    if (out.length === 0 || out.charAt(out.length - 1) !== s) {
      out += s;
    }
  }
  return out.substring(0, 4);
}

function visible(word: string): string {
  let out = '';
  for (let i = 0; i < word.length; i++) {
    if (!isInvisible(word.charCodeAt(i))) {
      out += word.charAt(i);
    }
  }
  return out;
}

// The end of the word starting at i: letters, with invisible characters between letters (as the masker).
function wordEnd(text: string, i: number): number {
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

// The masked view of a text, as the floor sees it: rule spans, then words split like the masker's.
export function tokenize(text: string, words: CommonWords): Tok[] {
  const out: Tok[] = [];
  const spans: Span[] = findSpans(text);
  let pos = 0;
  for (const s of spans) {
    wordTokens(text, pos, s.start, words, out);
    out.push({ start: s.start, end: s.end, kind: 'y', value: s.type });
    pos = s.end;
  }
  wordTokens(text, pos, text.length, words, out);
  return out;
}

function wordTokens(text: string, from: number, to: number, words: CommonWords, out: Tok[]): void {
  let i = from;
  while (i < to) {
    const c = text.charCodeAt(i);
    if (!isLetter(c)) {
      const ch = text.charAt(i);
      if (PUNCT.indexOf(ch) >= 0) {
        out.push({ start: i, end: i + 1, kind: 'o', value: ch });
      }
      i++;
      continue;
    }
    const j = Math.min(wordEnd(text, i), to);
    const w = visible(text.substring(i, j));
    if (words.has(w)) {
      out.push({ start: i, end: j, kind: 'w', value: w.toLowerCase() });
    } else {
      out.push({ start: i, end: j, kind: 'u', value: shapeOf(w) });
    }
    i = j;
  }
}

// Where the candidate sits in its node: first token, after a sentence end, after a colon, or inside.
function positionClass(text: string, start: number, index: number): string {
  if (index === 0) {
    return 'first';
  }
  let k = start - 1;
  while (k >= 0 && text.charAt(k).trim().length === 0) {
    k--;
  }
  if (k < 0) {
    return 'first';
  }
  const ch = text.charAt(k);
  if (SENTENCE_END.indexOf(ch) >= 0) {
    return 'sent';
  }
  return ch === ':' ? 'colon' : 'in';
}

// Prefixes per segment: node text (candidate c, word t, masked u, span y, mark o), label (l, lu, ly), neighbour
// (n, nu, ny). Masked words are written by their shape only, never as the word.
function key(prefix: string, t: Tok): string {
  if (t.kind === 'w') {
    return prefix + ':' + t.value;
  }
  return prefix + t.kind + ':' + t.value;
}

// The keys of one candidate before hashing ('' stands for CLS, SEP and PAD: see idOf). For the golden file and
// error analysis; encodeCandidate is what the model sees.
export interface Keyed {
  kind: 'ok';
  keys: string[];
}

export type KeysResult = Keyed | NoCandidateWord;

export const CLS_KEY = '[CLS]';
export const SEP_KEY = '[SEP]';
export const PAD_KEY = '[PAD]';

export function candidateKeys(c: PiiCandidateV2, words: CommonWords): KeysResult {
  const node = tokenize(c.nodeText, words);
  let ci = -1;
  for (let i = 0; i < node.length; i++) {
    if (node[i].start === c.start && (node[i].kind === 'w' || node[i].kind === 'u')) {
      ci = i;
      break;
    }
  }
  if (ci < 0) {
    return { kind: 'no_word', message: 'no word starts at ' + c.start };
  }
  const word = visible(c.nodeText.substring(c.start, node[ci].end));
  const keys: string[] = [CLS_KEY];
  keys.push('s:' + shapeOf(word));
  keys.push('q:' + positionClass(c.nodeText, c.start, ci));
  keys.push('r:' + c.role.toLowerCase());
  for (const f of FLAGS) {
    if (c.flags.indexOf(f) >= 0) {
      keys.push('f:' + f);
    }
  }
  if (c.parentRole.length > 0) {
    keys.push('pr:' + c.parentRole.toLowerCase());
  }
  if (c.parentFlags.indexOf('clickable') >= 0) {
    keys.push('pf:clickable');
  }
  if (c.fieldKind.length > 0) {
    keys.push('k:' + c.fieldKind);
  }
  let g = 0;
  for (const t of tokenize(c.gist.title, words)) {
    if (t.kind === 'w' && g < GIST_WORDS) {
      keys.push('g:' + t.value);
      g++;
    }
  }
  for (let i = 0; i < c.gist.types.length && i < GIST_TYPES; i++) {
    keys.push('gy:' + c.gist.types[i]);
  }
  keys.push(SEP_KEY);
  const from = Math.max(0, ci - NODE_BEFORE);
  const to = Math.min(node.length, ci + NODE_AFTER + 1);
  for (let i = from; i < to; i++) {
    keys.push(i === ci ? 'c:' + word.toLowerCase() : key('t', node[i]));
  }
  keys.push(SEP_KEY);
  let n = 0;
  for (const t of tokenize(c.label, words)) {
    if (t.kind !== 'o' && n < LABEL_MAX) {
      keys.push(key('l', t));
      n++;
    }
  }
  keys.push(SEP_KEY);
  for (let j = 0; j < c.neighbours.length && j < NEIGHBOUR_MAX; j++) {
    let m = 0;
    for (const t of tokenize(c.neighbours[j], words)) {
      if (t.kind !== 'o' && m < PER_NEIGHBOUR) {
        keys.push(key('n', t));
        m++;
      }
    }
  }
  while (keys.length < SEQ_LEN) {
    keys.push(PAD_KEY);
  }
  return { kind: 'ok', keys: keys.slice(0, SEQ_LEN) };
}

export function idOf(k: string, vocab: number): number {
  if (k === PAD_KEY) {
    return PAD;
  }
  if (k === CLS_KEY) {
    return CLS;
  }
  if (k === SEP_KEY) {
    return SEP;
  }
  return hashId(k, vocab);
}

export function encodeCandidate(c: PiiCandidateV2, words: CommonWords, vocab: number): EncodeResult {
  const r = candidateKeys(c, words);
  if (r.kind !== 'ok') {
    return r;
  }
  return { kind: 'ok', ids: r.keys.map((k: string) => idOf(k, vocab)) };
}

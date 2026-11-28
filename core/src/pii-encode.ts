// pii-encode-v3: the phone's candidates for the PII detector and their 64 int32 ids for the on-phone model. The
// spec is ml/model/ENCODING.md; ml/model/golden/pii-encode-v3.json pins this copy and the reference
// (ml/model/js/src/encode.ts, candidates.ts) to the same ids. The model sees the screen as the floor masks it:
// a word the floor hides reaches it only as its shape.

import { classifyField, fieldLabel, isInputNode } from './fieldkind';
import { CommonWords, visible, wordEnd } from './masker';
import { PiiCandidate, ScreenGist } from './ports';
import { RawNode, RawScreen } from './result';
import { findSpans } from './rules/index';
import { isLetter, Span } from './rules/span';

export const ENCODER_NAME = 'pii-encode-v3';
export const SEQ_LEN = 64;
export const VOCAB = 8192;
// Candidates per screen sent to the detector; words past it are left to the floor.
export const MAX_CANDIDATES = 48;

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
const NEIGHBOURS_EACH_SIDE = 2;
const GIST_WORDS = 2;
const GIST_TYPES = 2;
// Rule types for the screen gist, most telling first; the encoder keeps the first two present.
export const GIST_ORDER: string[] = ['IBAN', 'CARD', 'AMOUNT', 'PHONE', 'EMAIL', 'DATE', 'URL', 'NUM'];

const FLAGS: string[] = ['clickable', 'editable', 'checkable', 'scrollable'];
const PUNCT = '.,:;!?()/&@#';
const SENTENCE_END = '.!?';

const CLS_KEY = '[CLS]';
const SEP_KEY = '[SEP]';
const PAD_KEY = '[PAD]';

export interface Encoded {
  kind: 'ok';
  ids: number[]; // exactly SEQ_LEN
}

export interface NoCandidateWord {
  kind: 'no_word';
  message: string;
}

export type EncodeResult = Encoded | NoCandidateWord;

export interface Keyed {
  kind: 'ok';
  keys: string[]; // exactly SEQ_LEN, before hashing
}

export type KeysResult = Keyed | NoCandidateWord;

// One token of a text in the masked view: 'w' allow-listed word (value lowercased), 'u' masked word (its shape),
// 'y' rule span (its type), 'o' punctuation mark.
export interface Tok {
  start: number;
  end: number;
  kind: string;
  value: string;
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

function tok(start: number, end: number, kind: string, value: string): Tok {
  const t: Tok = { start: start, end: end, kind: kind, value: value };
  return t;
}

// The masked view of a text, as the floor sees it: rule spans, then words split like the masker's.
export function tokenize(text: string, words: CommonWords): Tok[] {
  const out: Tok[] = [];
  const spans: Span[] = findSpans(text);
  let pos = 0;
  for (const s of spans) {
    wordTokens(text, pos, s.start, words, out);
    out.push(tok(s.start, s.end, 'y', s.type));
    pos = s.end;
  }
  wordTokens(text, pos, text.length, words, out);
  return out;
}

function wordTokens(text: string, from: number, to: number, words: CommonWords, out: Tok[]): void {
  let i = from;
  while (i < to) {
    if (!isLetter(text.charCodeAt(i))) {
      const ch = text.charAt(i);
      if (PUNCT.indexOf(ch) >= 0) {
        out.push(tok(i, i + 1, 'o', ch));
      }
      i++;
      continue;
    }
    const j = Math.min(wordEnd(text, i), to);
    const w = visible(text.substring(i, j));
    out.push(words.has(w) ? tok(i, j, 'w', w.toLowerCase()) : tok(i, j, 'u', shapeOf(w)));
    i = j;
  }
}

// The candidates of a raw screen: every allow-listed word outside rule spans in a node's text (not hints, not
// password fields), in node order, at most MAX_CANDIDATES.
export function screenCandidates(raw: RawScreen, words: CommonWords): PiiCandidate[] {
  return candidateSet(raw, words).candidates;
}

// The candidates with the node each one is in (nodes[i] for candidates[i]), so verdicts can be put back.
export interface CandidateSet {
  candidates: PiiCandidate[];
  nodes: number[];
}

export function candidateSet(raw: RawScreen, words: CommonWords): CandidateSet {
  const set: CandidateSet = { candidates: [], nodes: [] };
  const byId = new Map<number, RawNode>();
  for (const n of raw.nodes) {
    byId.set(n.id, n);
  }
  const texts: RawNode[] = raw.nodes.filter((n: RawNode) => n.text.trim().length > 0);
  const out: PiiCandidate[] = set.candidates;
  const gist = screenGist(raw);
  for (const n of raw.nodes) {
    if (n.text.trim().length === 0 || n.flags.indexOf('password') >= 0) {
      continue;
    }
    const parent = byId.get(n.parent);
    const input = isInputNode(n);
    const label = input ? fieldLabel(n, raw) : '';
    const kind: string = input ? classifyField(n, raw) : '';
    const neighbours = neighboursOf(n, texts, byId);
    const recalled = rememberedRanges(n.text, words);
    for (const t of tokenize(n.text, words)) {
      if (t.kind !== 'w') {
        continue;
      }
      if (out.length >= MAX_CANDIDATES) {
        return set;
      }
      const c: PiiCandidate = {
        id: out.length,
        text: n.text.substring(t.start, t.end),
        nodeText: n.text,
        start: t.start,
        role: n.role,
        label: label,
        neighbours: neighbours,
        flags: n.flags.slice(),
        parentRole: parent === undefined ? '' : parent.role,
        parentFlags: parent === undefined ? [] : parent.flags.slice(),
        fieldKind: kind,
        gist: gist,
      };
      if (recalled.filter((r: number[]) => r[0] <= t.start && t.end <= r[1]).length > 0) {
        c.remembered = true;
      }
      out.push(c);
      set.nodes.push(n.id);
    }
  }
  return set;
}

// [start, end) of each place a remembered name shows in text as whole words, any letter case.
function rememberedRanges(text: string, words: CommonWords): number[][] {
  const out: number[][] = [];
  const lower = text.toLowerCase();
  for (const name of words.rememberedNames()) {
    const needle = name.toLowerCase();
    let from = lower.indexOf(needle);
    while (from >= 0) {
      const end = from + needle.length;
      if ((from === 0 || !isLetter(text.charCodeAt(from - 1))) && (end >= text.length || !isLetter(text.charCodeAt(end)))) {
        out.push([from, end]);
      }
      from = lower.indexOf(needle, from + 1);
    }
  }
  return out;
}

// The screen's title and the rule types on it. Title: the topmost text node (by bounds y1, then x1; tree order
// when any node has no bounds) that is not clickable, editable, a password or a button and has no clickable
// ancestor. Types: the rule span types in the texts of all non-password nodes, in GIST_ORDER.
export function screenGist(raw: RawScreen): ScreenGist {
  const byId = new Map<number, RawNode>();
  for (const n of raw.nodes) {
    byId.set(n.id, n);
  }
  const positioned = raw.nodes.every((n: RawNode) => n.bounds.length >= 4);
  let best: RawNode | undefined = undefined;
  for (const n of raw.nodes) {
    if (n.text.trim().length === 0 || n.flags.indexOf('clickable') >= 0 || n.flags.indexOf('editable') >= 0 ||
      n.flags.indexOf('password') >= 0 || n.role.toLowerCase() === 'button' || hasClickableAncestor(n, byId)) {
      continue;
    }
    if (best === undefined) {
      best = n;
    } else if (positioned && (n.bounds[1] < best.bounds[1] ||
      (n.bounds[1] === best.bounds[1] && n.bounds[0] < best.bounds[0]))) {
      best = n;
    }
  }
  const present = new Set<string>();
  for (const n of raw.nodes) {
    if (n.flags.indexOf('password') < 0) {
      for (const s of findSpans(n.text)) {
        present.add(s.type);
      }
    }
  }
  const g: ScreenGist = {
    title: best === undefined ? '' : best.text,
    types: GIST_ORDER.filter((t: string) => present.has(t)),
  };
  return g;
}

// Labels longer than this are content even in a clickable node (a note or message preview), so the detector sees them.
export const MAX_LABEL_WORDS = 3;

// The nodes whose words never go to the detector: a control's own label names the UI, not a person, and a model
// that marks it personal hides the control from the planner (R1b on stock Contacts' tabs and keyboard keys).
// A label is a non-field node of at most MAX_LABEL_WORDS words that is a button, or, outside a scrolling list, is a
// clickable container (a tab) or the only text under its nearest clickable ancestor (a tab's or a key's text; the
// ancestor may carry the same text). A row of a scrolling list can hold just a person's name, and a clickable text
// (a note's title) is content, so both still go to the detector. A node whose whole text is one letter (a keyboard
// key, an avatar initial) is never asked about.
export function controlLabels(raw: RawScreen): Set<number> {
  const byId = new Map<number, RawNode>();
  for (const n of raw.nodes) {
    byId.set(n.id, n);
  }
  const out = new Set<number>();
  for (const n of raw.nodes) {
    const text = n.text.trim();
    if (text.length === 0 || isInputNode(n) || n.flags.indexOf('editable') >= 0) {
      continue;
    }
    if (text.length === 1 && isLetter(text.charCodeAt(0))) {
      out.add(n.id);
      continue;
    }
    if (wordCount(text) > MAX_LABEL_WORDS) {
      continue;
    }
    if (n.role.toLowerCase() === 'button') {
      out.add(n.id);
      continue;
    }
    if (n.flags.indexOf('clickable') >= 0) {
      if (n.role.toLowerCase() !== 'text' && !inList(n, byId)) {
        out.add(n.id);
      }
      continue;
    }
    const control = clickableAncestor(n, byId);
    if (control !== undefined && !inList(control, byId) && onlyText(control, text, raw.nodes, byId)) {
      out.add(n.id);
    }
  }
  return out;
}

function wordCount(text: string): number {
  let count = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const space = text.charAt(i).trim().length === 0;
    if (!space && !inWord) {
      count++;
    }
    inWord = !space;
  }
  return count;
}

function clickableAncestor(n: RawNode, byId: Map<number, RawNode>): RawNode | undefined {
  let p = n.parent;
  for (let hops = 0; hops < byId.size && p >= 0; hops++) {
    const node = byId.get(p);
    if (node === undefined) {
      return undefined;
    }
    if (node.flags.indexOf('clickable') >= 0) {
      return node;
    }
    p = node.parent;
  }
  return undefined;
}

// The node lies inside a scrolling container (a list, a scrolling page).
function inList(n: RawNode, byId: Map<number, RawNode>): boolean {
  let p = n.parent;
  for (let hops = 0; hops < byId.size && p >= 0; hops++) {
    const node = byId.get(p);
    if (node === undefined) {
      return false;
    }
    if (node.flags.indexOf('scrollable') >= 0) {
      return true;
    }
    p = node.parent;
  }
  return false;
}

// Every text in the control's subtree (the control included) is `text`.
function onlyText(control: RawNode, text: string, nodes: RawNode[], byId: Map<number, RawNode>): boolean {
  for (const m of nodes) {
    const t = m.text.trim();
    if (t.length > 0 && t !== text && within(m, control.id, byId)) {
      return false;
    }
  }
  return true;
}

function within(n: RawNode, ancestor: number, byId: Map<number, RawNode>): boolean {
  let cur: RawNode | undefined = n;
  for (let hops = 0; hops <= byId.size && cur !== undefined; hops++) {
    if (cur.id === ancestor) {
      return true;
    }
    cur = byId.get(cur.parent);
  }
  return false;
}

function hasClickableAncestor(n: RawNode, byId: Map<number, RawNode>): boolean {
  let p = n.parent;
  for (let hops = 0; hops < byId.size && p >= 0; hops++) {
    const node = byId.get(p);
    if (node === undefined) {
      return false;
    }
    if (node.flags.indexOf('clickable') >= 0) {
      return true;
    }
    p = node.parent;
  }
  return false;
}

// The texts of the two text nodes before and the two after, in tree order, leaving out the node's ancestors and
// descendants (a container's text repeats its children's).
function neighboursOf(n: RawNode, texts: RawNode[], byId: Map<number, RawNode>): string[] {
  const others: RawNode[] = texts.filter((o: RawNode) =>
    o.id === n.id || (!isAncestor(o.id, n, byId) && !isAncestor(n.id, o, byId)));
  const at = others.findIndex((o: RawNode) => o.id === n.id);
  const out: string[] = [];
  const lo = Math.max(0, at - NEIGHBOURS_EACH_SIDE);
  const hi = Math.min(others.length, at + NEIGHBOURS_EACH_SIDE + 1);
  for (let i = lo; i < hi; i++) {
    if (i !== at) {
      out.push(others[i].text);
    }
  }
  return out;
}

function isAncestor(ancestor: number, node: RawNode, byId: Map<number, RawNode>): boolean {
  let p = node.parent;
  for (let hops = 0; hops < byId.size && p >= 0; hops++) {
    if (p === ancestor) {
      return true;
    }
    const next = byId.get(p);
    p = next === undefined ? -1 : next.parent;
  }
  return false;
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
  return t.kind === 'w' ? prefix + ':' + t.value : prefix + t.kind + ':' + t.value;
}

// The 64 keys of one candidate before hashing (for the golden file and error analysis).
export function candidateKeys(c: PiiCandidate, words: CommonWords): KeysResult {
  const node = tokenize(c.nodeText, words);
  let ci = -1;
  for (let i = 0; i < node.length; i++) {
    if (node[i].start === c.start && (node[i].kind === 'w' || node[i].kind === 'u')) {
      ci = i;
      break;
    }
  }
  if (ci < 0) {
    const e: NoCandidateWord = { kind: 'no_word', message: 'no word starts at ' + c.start };
    return e;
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
  if (c.remembered === true) {
    keys.push('m:name');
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
  const r: Keyed = { kind: 'ok', keys: keys.slice(0, SEQ_LEN) };
  return r;
}

function idOf(k: string, vocab: number): number {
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

export function encodeCandidate(c: PiiCandidate, words: CommonWords, vocab: number): EncodeResult {
  const r = candidateKeys(c, words);
  if (r.kind !== 'ok') {
    return r;
  }
  const e: Encoded = { kind: 'ok', ids: r.keys.map((k: string) => idOf(k, vocab)) };
  return e;
}

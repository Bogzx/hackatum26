// Token-level default-deny masker. The owner's saved values come first (owner.ts), then rules name typed spans
// (IBAN, card, email, ...). Every other word
// passes only if it is in the common-word allow-list; runs of other words become one <TEXT_n>. Punctuation and
// whitespace are kept. Chrome is not special: labels, hints and titles go through the same filter.
// The task is the exception: each of its unknown words gets its own handle, and a screen word the task named
// keeps that handle inside a run ("send <TEXT_1> the rent" ... "to <TEXT_1> <TEXT_9>").

import { WORDS_DE } from './data/words_de';
import { WORDS_EN } from './data/words_en';
import { WORDS_NAMES } from './data/words_names';
import { WORDS_PL } from './data/words_pl';
import { WORDS_PLATFORM } from './data/words_platform';
import { WORDS_UI } from './data/words_ui';
import { classifyField, FieldKind, freeTextTag, FreeTextTag, isInputNode } from './fieldkind';
import { RawNode, RawScreen } from './result';
import { ownerSpans } from './owner';
import { IMAGE_ORIGIN } from './restore';
import { findSpans } from './rules/index';
import { isFreeText, isInvisible, isLetter, span, Span, ValueType } from './rules/span';
import { Origin, Vault } from './vault';
import { HandleSource, Screen, WireNode } from './wire';

export class CommonWords {
  private words: Set<string> = new Set<string>();
  private names: Set<string> = new Set<string>();
  private labels: string[] = [];
  private known: string[] = [];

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

  // `names` (space-separated, lower case): words many people carry as a name; an app label made only of them, or
  // of them and unknown capitalised words, could be a person's ("Anna Weber") and is not used.
  withNames(names: string): CommonWords {
    const out = this.copy();
    for (const n of names.split(' ')) {
      if (n.length > 0) {
        out.names.add(n);
      }
    }
    return out;
  }

  // The same words plus the names of the installed apps, which stay readable where one shows whole (the app list
  // goes to the planner anyway). A name of one capitalised word is left out: it can be a person's ("Mark"), and so
  // is a label that reads like a person's name.
  withLabels(labels: string[]): CommonWords {
    const out = this.copy();
    out.labels = labels.filter((l: string) => l.length >= 2 && l === l.trim() && (l.indexOf(' ') >= 0 || !isTitleCase(l)) &&
      !this.isPersonLike(l)).sort((a: string, b: string) => b.length - a.length);
    return out;
  }

  private isPersonLike(label: string): boolean {
    const parts = label.split(' ').filter((w: string) => w.length > 0);
    return parts.filter((w: string) => this.names.has(w.toLowerCase()) || (isTitleCase(w) && !this.has(w)))
      .length === parts.length;
  }

  appLabels(): string[] {
    return this.labels;
  }

  // The same words plus the names the phone remembers (memory.ts): each is masked wherever it shows as whole words,
  // in any letter case, except in a control's label.
  withRemembered(names: string[]): CommonWords {
    const out = this.copy();
    out.known = names.filter((n: string) => n.trim().length > 0).sort((a: string, b: string) => b.length - a.length);
    return out;
  }

  rememberedNames(): string[] {
    return this.known;
  }

  private copy(): CommonWords {
    const out = new CommonWords([]);
    out.words = this.words;
    out.names = this.names;
    out.labels = this.labels;
    out.known = this.known;
    return out;
  }
}

let defaults: CommonWords | undefined = undefined;

// The bundled EN + DE + PL + UI + platform allow-list, built once on first use.
export function defaultWords(): CommonWords {
  if (defaults === undefined) {
    defaults = new CommonWords([WORDS_EN, WORDS_DE, WORDS_PL, WORDS_UI, WORDS_PLATFORM]).withNames(WORDS_NAMES);
  }
  return defaults;
}

// Separators that may sit inside one masked run ("Anna Kowalska", "Anna-Maria", "O'Brien").
const RUN_JOINERS = " -'’ ";

export function maskText(text: string, vault: Vault, words: CommonWords, origin: Origin): string {
  return maskSpans(text, vault, words, origin, false, 'TEXT', false, [], true);
}

// The task text, masked before any screen of the session.
export function maskTask(text: string, vault: Vault, words: CommonWords): string {
  const origin: Origin = { app: '', node: -1, fieldKind: 'task' };
  return maskSpans(text, vault, words, origin, true, 'TEXT', false, [], true);
}

// `tag` is the type every run of unknown words gets (TEXT, or NAME/ADDRESS from the node's field or label).
// `prose`: the text is running text (not a control's label), so runs of capitalised common words are names.
// `personal`: [start, end) pairs, flattened, of words the PII detector judged personal; they only add masking.
// `memory`: remembered names are masked here (not in a control's label).
function maskSpans(text: string, vault: Vault, words: CommonWords, origin: Origin, isTask: boolean,
  tag: FreeTextTag, prose: boolean, personal: number[], memory: boolean): string {
  const found: Span[] = findSpans(text);
  const recalled: Span[] = memory ? rememberedSpans(text, found, words) : [];
  const kept: Span[] = withSpans(quantities(text, found), labelSpans(text, found, words))
    .filter((k: Span) => recalled.filter((r: Span) => k.start < r.end && r.start < k.end).length === 0);
  const ruled: Span[] = found.filter((s: Span) => !(isTask ? isSmallNumber(s, text) : isCount(s, text, words)) &&
    kept.filter((k: Span) => s.start < k.end && k.start < s.end).length === 0);
  const owned: Span[] = ownerSpans(text, vault.ownerSecrets());
  const rules: Span[] = withSpans(withSpans(owned, ruled), recalled);
  const known: Span[] = isTask ? rules : withSpans(rules, stickySpans(text, rules, vault, words, tag));
  const runs: Span[] = prose ? nameRuns(text, words, tag) : [];
  const named: Span[] = withSpans(known, runs);
  const judged: Span[] = personalRuns(text, personal, tag);
  const spans: Span[] = withSpans(withSpans(owned, kept), withSpans(named, judged));
  let out = '';
  let pos = 0;
  for (const s of spans) {
    if (kept.indexOf(s) >= 0) {
      out += maskWords(text.substring(pos, s.start), vault, words, origin, isTask, tag) + text.substring(s.start, s.end);
      pos = s.end;
      continue;
    }
    const source: HandleSource = owned.indexOf(s) >= 0 ? 'owner' : runs.indexOf(s) >= 0 ? 'name-run' :
      judged.indexOf(s) >= 0 ? 'model' : ruleSource(origin);
    out += maskWords(text.substring(pos, s.start), vault, words, origin, isTask, tag);
    out += vault.handleFor(s.type, s.value, origin, source);
    pos = s.end;
  }
  out += maskWords(text.substring(pos), vault, words, origin, isTask, tag);
  return out;
}

// Where a remembered name shows as whole words, in any letter case, outside every rule span (a typed value is
// masked already). Longest names first, so "Anna Weber" wins over "Anna".
function rememberedSpans(text: string, found: Span[], words: CommonWords): Span[] {
  const out: Span[] = [];
  const lower = text.toLowerCase();
  for (const name of words.rememberedNames()) {
    const needle = name.toLowerCase();
    let from = lower.indexOf(needle);
    while (from >= 0) {
      const end = from + needle.length;
      const whole = (from === 0 || !isLetter(text.charCodeAt(from - 1))) && (end >= text.length || !isLetter(text.charCodeAt(end)));
      const taken = out.concat(found).filter((s: Span) => from < s.end && s.start < end).length > 0;
      if (whole && !taken) {
        out.push(span(from, end, 'NAME', text));
      }
      from = lower.indexOf(needle, from + 1);
    }
  }
  return out;
}

// What masks a value the rules or the word filter found: text read from a picture is the image reader's.
function ruleSource(origin: Origin): HandleSource {
  return origin.fieldKind === IMAGE_ORIGIN ? 'image' : 'rule';
}

// The spans found so far, plus each extra span that overlaps none of them.
function withSpans(first: Span[], extra: Span[]): Span[] {
  const out: Span[] = first.slice();
  for (const n of extra) {
    if (out.filter((r: Span) => n.start < r.end && r.start < n.end).length === 0) {
      out.push(n);
    }
  }
  return out.sort((a: Span, b: Span) => a.start - b.start);
}

// The words the detector judged personal, adjacent ones (only spaces or run joiners between them) merged into one
// value ("Test" + "Person" -> "Test Person").
function personalRuns(text: string, personal: number[], tag: FreeTextTag): Span[] {
  const pairs: number[][] = [];
  for (let k = 0; k + 1 < personal.length; k += 2) {
    pairs.push([personal[k], personal[k + 1]]);
  }
  pairs.sort((a: number[], b: number[]) => a[0] - b[0]);
  const out: Span[] = [];
  let start = -1;
  let end = -1;
  for (const p of pairs) {
    if (start >= 0 && onlyJoiners(text, end, p[0])) {
      end = Math.max(end, p[1]);
      continue;
    }
    if (start >= 0) {
      out.push(span(start, end, tag, text));
    }
    start = p[0];
    end = p[1];
  }
  if (start >= 0) {
    out.push(span(start, end, tag, text));
  }
  return out;
}

function onlyJoiners(text: string, from: number, to: number): boolean {
  for (let i = from; i < to; i++) {
    if (RUN_JOINERS.indexOf(text.charAt(i)) < 0) {
      return false;
    }
  }
  return to - from <= 1;
}

// Sticky masking: a free-text value the session already masked is masked again wherever it shows up as whole
// words, in any letter case, so a decision made on one screen (a name in a sentence) holds on the next (the same
// name on a button). Only values with a common word need it; the word filter masks the others anyway. A value
// that overlaps a rule span is passed over, so a shorter one still masks the words outside it ("Trattoria Sole"
// in "Trattoria Sole, Landsberger Str. 12" when the address is the rules').
function stickySpans(text: string, found: Span[], vault: Vault, words: CommonWords, tag: FreeTextTag): Span[] {
  const out: Span[] = [];
  const lower = text.toLowerCase();
  const values = vault.freeTextValues().filter((v: string) => hasCommonWord(v, words))
    .sort((a: string, b: string) => b.length - a.length);
  for (const v of values) {
    const needle = v.toLowerCase();
    let from = lower.indexOf(needle);
    while (from >= 0) {
      const end = from + needle.length;
      const whole = (from === 0 || !isLetter(text.charCodeAt(from - 1))) &&
        (end >= text.length || !isLetter(text.charCodeAt(end)));
      if (whole && out.concat(found).filter((s: Span) => from < s.end && s.start < end).length === 0) {
        out.push(span(from, end, tag, text));
      }
      from = lower.indexOf(needle, from + 1);
    }
  }
  return out;
}

function hasCommonWord(value: string, words: CommonWords): boolean {
  let i = 0;
  while (i < value.length) {
    if (!isLetter(value.charCodeAt(i))) {
      i++;
      continue;
    }
    const j = wordEnd(value, i);
    if (words.has(visible(value.substring(i, j)))) {
      return true;
    }
    i = j;
  }
  return false;
}

// Words before a name in running text ("send 42 EUR to Test Person").
const NAME_CUES: string[] = ['to', 'from', 'an', 'von', 'dla', 'od', 'do'];

// Runs of two or more capitalised words ("Test Person", "Corner Market") joined by single separators, with at
// least one common word (a run of only unknown words is masked anyway) and not counting a sentence's first word.
// A run right after a cue word is a NAME; any other takes the node's tag.
function nameRuns(text: string, words: CommonWords, tag: FreeTextTag): Span[] {
  const out: Span[] = [];
  const run: number[] = []; // start, end of each word in the current run
  let i = 0;
  while (i < text.length) {
    if (!isLetter(text.charCodeAt(i))) {
      i++;
      continue;
    }
    const j = wordEnd(text, i);
    const title = isTitleCase(visible(text.substring(i, j)));
    const joined = run.length > 0 && i - run[run.length - 1] === 1 && RUN_JOINERS.indexOf(text.charAt(i - 1)) >= 0;
    if (!title || !joined) {
      closeRun(text, run, words, tag, out);
      run.splice(0, run.length);
    }
    if (title) {
      run.push(i);
      run.push(j);
    }
    i = j;
  }
  closeRun(text, run, words, tag, out);
  return out;
}

function closeRun(text: string, run: number[], words: CommonWords, tag: FreeTextTag, out: Span[]): void {
  const first = opensSentence(text, run.length > 0 ? run[0] : 0) ? 2 : 0;
  if (run.length - first < 4) {
    return;
  }
  let common = false;
  for (let k = first; k < run.length; k += 2) {
    if (words.has(visible(text.substring(run[k], run[k + 1])))) {
      common = true;
    }
  }
  if (!common) {
    return;
  }
  const start = run[first];
  const type: ValueType = NAME_CUES.indexOf(wordBefore(text, start).toLowerCase()) >= 0 ? 'NAME' : tag;
  out.push(span(start, run[run.length - 1], type, text));
}

// A capital letter, then only lower-case letters ("Market", not "IBAN" or "EUR").
function isTitleCase(word: string): boolean {
  if (word.length < 2 || caseOf(word) !== UPPER) {
    return false;
  }
  const rest = word.substring(1);
  return rest === rest.toLowerCase();
}

// Whether the word at i is the first of its text or of a sentence.
function opensSentence(text: string, i: number): boolean {
  let k = i - 1;
  while (k >= 0 && text.charAt(k) === ' ') {
    k--;
  }
  return k < 0 || '.!?'.indexOf(text.charAt(k)) >= 0;
}

// The word just before index i, skipping spaces ('' when there is none).
function wordBefore(text: string, i: number): string {
  let end = i;
  while (end > 0 && text.charAt(end - 1) === ' ') {
    end--;
  }
  let start = end;
  while (start > 0 && isLetter(text.charCodeAt(start - 1))) {
    start--;
  }
  return text.substring(start, end);
}

// Masks a piece of text that holds no rule span: words are kept, take the task's handle, or are merged into
// <TEXT_n> runs of words of one letter case.
function maskWords(text: string, vault: Vault, words: CommonWords, origin: Origin, isTask: boolean,
  tag: FreeTextTag): string {
  const source = ruleSource(origin);
  let out = '';
  let i = 0;
  let runStart = -1; // start of the current run of unknown words
  let runEnd = -1; // end of its last word
  let runCase = NO_CASE; // the letter case of the run's words
  while (i < text.length) {
    if (!isLetter(text.charCodeAt(i))) {
      if (runStart < 0 || RUN_JOINERS.indexOf(text.charAt(i)) < 0) {
        if (runStart >= 0) {
          out += vault.handleFor(tag, text.substring(runStart, runEnd), origin, source) + text.substring(runEnd, i);
          runStart = -1;
        }
        out += text.charAt(i);
      }
      i++;
      continue;
    }
    const j = wordEnd(text, i);
    const word = text.substring(i, j);
    const own = isNegationStem(word, text, j, words) ? word : ownToken(word, vault, words, origin, isTask, tag);
    if (own !== undefined) {
      if (runStart >= 0) {
        out += vault.handleFor(tag, text.substring(runStart, runEnd), origin, source) + text.substring(runEnd, i);
        runStart = -1;
      }
      out += own;
    } else {
      const c = caseOf(word);
      if (runStart >= 0 && runCase !== NO_CASE && c !== NO_CASE && c !== runCase) {
        out += vault.handleFor(tag, text.substring(runStart, runEnd), origin, source) + text.substring(runEnd, i);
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
    out += vault.handleFor(tag, text.substring(runStart, runEnd), origin, source) + text.substring(runEnd);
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
// (it joins the run of unknown words around it). A task word on a screen takes the node's tag like any other run.
function ownToken(word: string, vault: Vault, words: CommonWords, origin: Origin, isTask: boolean,
  tag: FreeTextTag): string | undefined {
  if (words.has(visible(word))) {
    return word;
  }
  if (isTask) {
    return vault.handleForTaskWord(word, origin);
  }
  const handle = vault.taskWordHandle(word);
  return handle !== undefined && tag !== 'TEXT' ? vault.handleFor(tag, word, origin, 'rule') : handle;
}

// The first half of an English negation ("don't", "isn't", "wouldn’t"): a common word plus "n", right before 't.
// The allow-list has no "don" or "haven" of its own, and gets none: as words they can be names.
function isNegationStem(word: string, text: string, end: number, words: CommonWords): boolean {
  const apostrophe = text.charAt(end);
  if ((apostrophe !== "'" && apostrophe !== '’') || text.charAt(end + 1).toLowerCase() !== 't' ||
    (end + 2 < text.length && isLetter(text.charCodeAt(end + 2)))) {
    return false;
  }
  const w = visible(word);
  return w.length > 2 && w.charAt(w.length - 1).toLowerCase() === 'n' && words.has(w.substring(0, w.length - 1));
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
  return maskScreenWith(raw, vault, words, new Map<number, number[]>(), new Set<number>());
}

// maskScreen plus the PII detector's verdicts: node id -> [start, end) pairs, flattened, of words in its text
// judged personal. They are masked on top of what the rules mask, and as vault values they stay masked (sticky).
// `controls`: the nodes whose text is a control's label (pii-encode.ts controlLabels); remembered names are not
// masked there.
export function maskScreenWith(raw: RawScreen, vault: Vault, words: CommonWords, personal: Map<number, number[]>,
  controls: Set<number>): Screen {
  const nodes: WireNode[] = [];
  const values = vault.values();
  let sums = false; // the screen shows an arithmetic expression: its plain numbers are results
  for (const n of raw.nodes) {
    sums = sums || isArithmetic(n.text, values);
  }
  for (const n of raw.nodes) {
    const kind = isInputNode(n) ? classifyField(n, raw) : 'unknown';
    const origin: Origin = { app: raw.app, node: n.id, fieldKind: kind };
    const secret = n.flags.indexOf('password') >= 0 && n.text.length > 0;
    const key = isArithmetic(n.text, values) || isSliderValue(n) || isVersionValue(n, raw) ||
      (!isInputNode(n) && (isLoneNumber(n.text) || (sums && isResult(n.text, values))));
    const tag = freeTextTag(n, raw);
    const typed = typedFieldType(n, kind);
    const node: WireNode = {
      id: n.id,
      role: n.role,
      text: key ? n.text : secret ? vault.handleFor('TEXT', n.text, origin, 'rule') :
        typed !== '' ? wholeField(n.text.trim(), typed, vault, origin) :
        maskSpans(n.text, vault, words, origin, false, tag, !isControl(n), personal.get(n.id) ?? [], !controls.has(n.id)),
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

// A value typed into a field whose kind is personal (a name, phone, address, email or IBAN field) is the user's
// data whatever its words are, so the whole text is one value of that kind ('' when the rule does not apply: another
// kind, an empty field, or a field showing its own placeholder). A phone, email or IBAN field takes its own type only
// when the rules read the whole text as one such value; anything else in it is free text, since those types share a
// handle by their digits or compact form.
function typedFieldType(n: RawNode, kind: FieldKind): ValueType | '' {
  const text = n.text.trim();
  if (text.length === 0 || text === n.hint.trim()) {
    return '';
  }
  switch (kind) {
    case 'name':
      return 'NAME';
    case 'address':
      return 'ADDRESS';
    case 'phone':
      return wholeSpanType(text, 'PHONE');
    case 'email':
      return wholeSpanType(text, 'EMAIL');
    case 'iban':
      return wholeSpanType(text, 'IBAN');
    default:
      return '';
  }
}

// The field's text as one value. Free-text values the session already masked inside it (a name the chat showed word
// by word) take the field's tag too, as they would if the field were masked word by word, so the sink policy keeps
// them out of fields of another kind.
function wholeField(value: string, type: ValueType, vault: Vault, origin: Origin): string {
  if (isFreeText(type)) {
    const lower = value.toLowerCase();
    for (const v of vault.freeTextValues()) {
      if (hasWholeWords(lower, v.toLowerCase())) {
        vault.handleFor(type, v, origin, 'rule');
      }
    }
  }
  return vault.handleFor(type, value, origin, 'rule');
}

function hasWholeWords(text: string, needle: string): boolean {
  let from = text.indexOf(needle);
  while (from >= 0) {
    const end = from + needle.length;
    if ((from === 0 || !isLetter(text.charCodeAt(from - 1))) && (end >= text.length || !isLetter(text.charCodeAt(end)))) {
      return true;
    }
    from = text.indexOf(needle, from + 1);
  }
  return false;
}

function wholeSpanType(text: string, type: ValueType): ValueType {
  const found = findSpans(text);
  return found.length === 1 && found[0].type === type && found[0].start === 0 && found[0].end === text.length ?
    type : 'TEXT';
}

// A number of one or two digits standing alone in the task ("what is 12 times 7", "brightness to 80"): the
// planner needs it to know the goal. Longer numbers, and digits that belong to a decimal, a time, a date or a
// word, stay masked: they can be an amount, a code or part of an address.
const MAX_SMALL_DIGITS = 2;
const NUMBER_JOINERS = '.,:/-';

function isSmallNumber(s: Span, text: string): boolean {
  if (s.type !== 'NUM' || s.value.length > MAX_SMALL_DIGITS || !isAsciiDigits(s.value)) {
    return false;
  }
  return !joinedAt(text, s.start - 1, -1) && !joinedAt(text, s.end, 1);
}

// Whether the character at i ties the number to more: a letter or digit, or a joiner with a digit beyond it.
function joinedAt(text: string, i: number, step: number): boolean {
  if (i < 0 || i >= text.length) {
    return false;
  }
  const c = text.charCodeAt(i);
  if (isLetter(c) || (c >= 48 && c <= 57)) {
    return true;
  }
  const beyond = text.charCodeAt(i + step);
  return NUMBER_JOINERS.indexOf(text.charAt(i)) >= 0 && beyond >= 48 && beyond <= 57;
}

// A count on screen: a small standalone number right before "×" or a lower-case plural common word ("3 items",
// "2 × Milk", "Search 12 contacts", "in 5 minutes"). An age ("34 years") and any other small number stay masked.
const AGE_WORDS: string[] = ['years', 'yrs', 'months', 'weeks', 'jahre', 'monate', 'wochen', 'lat', 'lata'];

function isCount(s: Span, text: string, words: CommonWords): boolean {
  if (!isSmallNumber(s, text) || text.charAt(s.end) !== ' ') {
    return false;
  }
  if (text.charAt(s.end + 1) === '×') {
    return true;
  }
  const start = s.end + 1;
  if (start >= text.length || !isLetter(text.charCodeAt(start))) {
    return false;
  }
  const word = text.substring(start, wordEnd(text, start));
  if (word !== word.toLowerCase() || word.length <= 2) {
    return false;
  }
  // "1 minute", "1 contact": one of a thing whose plural counts too.
  const plural = s.value === '1' ? word + 's' : word;
  return plural.charAt(plural.length - 1) === 's' && words.has(plural) && AGE_WORDS.indexOf(plural) < 0;
}

// A quantity that says nothing about a person: a data size ("772 KB", "78.9 MB", "Used 4 GB of 8 GB") or a zoom
// factor ("10x", "3.5x"). It stays readable, digits and unit as written, unless a rule found more there than plain
// numbers (the end of a phone number or an IBAN before "GB" stays masked).
const SIZE_UNITS: string[] = ['KB', 'kB', 'MB', 'GB', 'TB'];

// Where an installed app's name shows as whole words, in its own letter case, and no typed value (IBAN, email,
// phone, ...) overlaps it.
function labelSpans(text: string, found: Span[], words: CommonWords): Span[] {
  const out: Span[] = [];
  for (const label of words.appLabels()) {
    let from = text.indexOf(label);
    while (from >= 0) {
      const end = from + label.length;
      const whole = (from === 0 || !isWordCharAt(text, from - 1)) && !isWordCharAt(text, end);
      const typed = found.filter((s: Span) => s.start < end && from < s.end && s.type !== 'NUM' && s.type !== 'TEXT');
      if (whole && typed.length === 0 && out.filter((s: Span) => from < s.end && s.start < end).length === 0) {
        out.push(span(from, end, 'TEXT', text));
      }
      from = text.indexOf(label, from + 1);
    }
  }
  return out;
}

function quantities(text: string, found: Span[]): Span[] {
  const out: Span[] = [];
  let i = 0;
  while (i < text.length) {
    if (!numberStartsAt(text, i)) {
      i++;
      continue;
    }
    let j = digitsEnd(text, i);
    const cued = VERSION_CUES.indexOf(wordBefore(text, i).toLowerCase()) >= 0 ? versionShapeEnd(text, i) :
      buildTaggedEnd(text, i);
    if (cued > 0) {
      if (found.filter((s: Span) => s.start < cued && i < s.end &&
        (s.type !== 'NUM' && s.type !== 'DATE' || s.start <= i && s.type === 'DATE' || s.start < i || s.end > cued))
        .length === 0) {
        out.push(span(i, cued, 'NUM', text));
      }
      i = cued;
      continue;
    }
    const version = Math.max(versionEnd(text, i, j), clockEnd(text, i, j));
    if (version > j) {
      if (found.filter((s: Span) => s.start < version && i < s.end &&
        (s.type !== 'NUM' || s.start < i || s.end > version)).length === 0) {
        out.push(span(i, version, 'NUM', text));
      }
      i = version;
      continue;
    }
    if ((text.charAt(j) === '.' || text.charAt(j) === ',') && isDigitAt(text, j + 1)) {
      j = digitsEnd(text, j + 1);
    }
    const end = quantityEnd(text, j);
    if (end > j && found.filter((s: Span) => s.start < end && i < s.end &&
      (s.type !== 'NUM' && s.type !== 'TEXT' || s.start < i || s.end > end)).length === 0) {
      out.push(span(i, end, 'NUM', text));
    }
    i = Math.max(end, j);
  }
  return out;
}

// The end of a version number starting at i (digits up to j): exactly three dotted parts of at most three digits,
// the first of at most two and at least one of a single digit ("1.4.2", "5.12.4", "7.1.205"), else j. Stays
// masked: sort codes and other two-digit groups ("12.34.56"), thousands ("1.234.567"), phone numbers and IP
// addresses in dotted groups (more parts), and a date (the caller keeps a version only where the rules found
// plain numbers).
// Words that name a version: the number right after one is a version, whatever its shape ("API 23",
// "OpenHarmony 6.1", "Version 7.0.0.39"), and so is a lone version-shaped value whose label has one.
const VERSION_CUES: string[] = ['version', 'build', 'api', 'sdk', 'openharmony', 'harmonyos', 'android', 'ios',
  'wersja'];

// The end of a version at i, else -1: a number of at most 3 digits ("API 23"), or 2 to 4 dot-separated numbers
// of at most 3 digits, the first of at most 2 and one of a single digit ("6.1", "7.0.0.39"), then an optional
// "(build)" number. A date ("28.11.2026"), a dotted phone, a sort code ("12.34.56") or an IP address
// ("192.168.4.20") has another shape.
function versionShapeEnd(text: string, i: number): number {
  const parts: string[] = [];
  let k = i;
  while (true) {
    const e = digitsEnd(text, k);
    parts.push(text.substring(k, e));
    k = e;
    if (text.charAt(k) !== '.' || !isDigitAt(text, k + 1)) {
      break;
    }
    k++;
  }
  if (parts.length > 4 || parts.filter((p: string) => p.length > 3).length > 0 ||
    (parts.length > 1 && (parts[0].length > 2 || parts.filter((p: string) => p.length === 1).length === 0))) {
    return -1;
  }
  if (text.charAt(k) === '(' && isDigitAt(text, k + 1)) {
    const e = digitsEnd(text, k + 1);
    if (text.charAt(e) === ')') {
      k = e + 1;
    }
  }
  return isWordCharAt(text, k) ? -1 : k;
}

// A version that says so itself: four or more dotted numbers and a "(build)" number ("7.0.0.39(26)"); -1 otherwise.
function buildTaggedEnd(text: string, i: number): number {
  const end = versionShapeEnd(text, i);
  if (end < 0 || text.charAt(end - 1) !== ')') {
    return -1;
  }
  const dots = text.substring(i, text.indexOf('(', i)).split('.').length - 1;
  return dots >= 3 ? end : -1;
}

// A screen value that is only a version ("7.0.0.39") in a row whose label names one ("Software version": a text
// of the same parent, left of the value).
function isVersionValue(n: RawNode, raw: RawScreen): boolean {
  if (isInputNode(n) || !isDigitAt(n.text, 0) || versionShapeEnd(n.text, 0) !== n.text.length) {
    return false;
  }
  return raw.nodes.filter((o: RawNode) => o.id !== n.id && o.parent === n.parent && o.text.length <= 40 &&
    o.bounds[2] <= n.bounds[0] && o.text.toLowerCase().split(' ').filter((w: string) => VERSION_CUES.indexOf(w) >= 0)
    .length > 0).length > 0;
}

function versionEnd(text: string, i: number, j: number): number {
  const parts: string[] = [text.substring(i, j)];
  let k = j;
  while (text.charAt(k) === '.' && isDigitAt(text, k + 1)) {
    const e = digitsEnd(text, k + 1);
    parts.push(text.substring(k + 1, e));
    k = e;
  }
  if (parts.length !== 3 || isWordCharAt(text, k) || parts[0].length > 2 ||
    parts.filter((p: string) => p.length > 3).length > 0 || parts.filter((p: string) => p.length === 1).length === 0) {
    return j;
  }
  const grouped = parts[1].length === 3 && parts[2].length === 3;
  return grouped ? j : k;
}

// The end of a clock time starting at i (digits up to j): an hour of at most 23, a colon and two-digit minutes, and
// optionally seconds ("19:30", "5:30", "07:05:30"), else j. A time of day says little about a person, and the agent
// must read it to set a time picker (owner, 2026-11-28); a date next to it stays masked.
function clockEnd(text: string, i: number, j: number): number {
  if (j - i > 2 || Number(text.substring(i, j)) > 23) {
    return j;
  }
  let k = j;
  for (let part = 0; part < 2 && text.charAt(k) === ':' && isTwoDigits(text, k + 1, 59); part++) {
    k += 3;
  }
  return k > j && !isWordCharAt(text, k) && text.charAt(k) !== ':' ? k : j;
}

// The [start, end) of every clock time in text, by the rule above: what the floor leaves readable as a time. The
// eval reads it to report leaks of clock times apart from dates.
export function clockTimes(text: string): [number, number][] {
  const out: [number, number][] = [];
  let i = 0;
  while (i < text.length) {
    if (!numberStartsAt(text, i)) {
      i++;
      continue;
    }
    const j = digitsEnd(text, i);
    const k = clockEnd(text, i, j);
    if (k > j) {
      out.push([i, k]);
    }
    i = k;
  }
  return out;
}

// A number starts at i: a digit that touches no letter, digit or joiner before it.
function numberStartsAt(text: string, i: number): boolean {
  return isDigitAt(text, i) && !(i > 0 && (isLetter(text.charCodeAt(i - 1)) || isDigitAt(text, i - 1) ||
    NUMBER_JOINERS.indexOf(text.charAt(i - 1)) >= 0));
}

function isTwoDigits(text: string, at: number, max: number): boolean {
  return isDigitAt(text, at) && isDigitAt(text, at + 1) && !isDigitAt(text, at + 2) &&
    Number(text.substring(at, at + 2)) <= max;
}

// The end of the unit right after a number at j ("x" touching it, or a size unit after at most one space), else j.
function quantityEnd(text: string, j: number): number {
  if (text.charAt(j) === 'x' && !isWordCharAt(text, j + 1)) {
    return j + 1;
  }
  const u = text.charAt(j) === ' ' ? j + 1 : j;
  let k = u;
  while (k < text.length && isLetter(text.charCodeAt(k))) {
    k++;
  }
  return k > u && SIZE_UNITS.indexOf(text.substring(u, k)) >= 0 && !isWordCharAt(text, k) ? k : j;
}

function isDigitAt(text: string, i: number): boolean {
  const c = text.charCodeAt(i);
  return c >= 48 && c <= 57;
}

function isWordCharAt(text: string, i: number): boolean {
  return i < text.length && (isLetter(text.charCodeAt(i)) || isDigitAt(text, i));
}

function digitsEnd(text: string, i: number): number {
  let j = i;
  while (isDigitAt(text, j)) {
    j++;
  }
  return j;
}

function isAsciiDigits(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c < 48 || c > 57) {
      return false;
    }
  }
  return value.length > 0;
}

// A node whose whole text is one or two digits and that is not a field: a keypad key, a quantity, a badge, a
// slider value. What was typed into a field stays masked (a code, a house number).
// So is a lone percentage up to 100 ("100%", the flashlight's level) and a lone rating of one or two digits and a
// plus ("23+").
function isLoneNumber(text: string): boolean {
  const t = text.trim();
  const last = t.charAt(t.length - 1);
  if (t.length > 1 && last === '%') {
    const n = t.substring(0, t.length - 1);
    return n.length <= 3 && isAsciiDigits(n) && parseInt(n, 10) <= 100;
  }
  const digits = last === '+' ? t.substring(0, t.length - 1) : t;
  return digits.length > 0 && digits.length <= MAX_SMALL_DIGITS && isAsciiDigits(digits);
}

// A slider's text is its position ("101.655586" for brightness, "7.000000" for volume): a setting, not a value.
function isSliderValue(n: RawNode): boolean {
  const t = n.text.trim();
  return n.role.toLowerCase() === 'slider' && t.length > 0 && numberEnd(t, 0) === t.length;
}

// An arithmetic expression as a calculator shows it ("12×13", "9,999×999", "6+89-3"): numbers joined by operators,
// at least one of them + × ÷ *. Numbers joined only by - or / stay masked: a date, a phone number, a sort code or a
// postcode looks the same. A number the vault holds keeps the whole text masked.
const OPERATORS = '+-×÷*/';
const SUM_OPERATORS = '+×÷*';

// A calculation as a calculator field shows it: expressions and results joined by = or a line break ("12*7=84",
// "12*7=", "12*7\n=84"), with at least one expression.
function isArithmetic(text: string, values: string[]): boolean {
  const parts = text.split('\n').join('=').split('=').filter((p: string) => p.trim().length > 0);
  let expressions = 0;
  for (const part of parts) {
    if (isExpression(part, values)) {
      expressions++;
    } else if (!isResult(part, values)) {
      return false;
    }
  }
  return expressions > 0;
}

function isExpression(text: string, values: string[]): boolean {
  const t = text.trim();
  let i = t.charAt(0) === '-' ? 1 : 0;
  let operands = 0;
  let sum = false;
  while (i < t.length) {
    const end = numberEnd(t, i);
    if (end === i || isVaultNumber(t.substring(i, end), values)) {
      return false;
    }
    operands++;
    i = spacesEnd(t, end);
    if (i >= t.length) {
      break;
    }
    const op = t.charAt(i);
    if (OPERATORS.indexOf(op) < 0) {
      return false;
    }
    sum = sum || SUM_OPERATORS.indexOf(op) >= 0;
    i = spacesEnd(t, i + 1);
    if (i >= t.length) {
      return false;
    }
  }
  return operands >= 2 && sum;
}

// A result next to an expression: one number, maybe negative, that the vault does not hold.
function isResult(text: string, values: string[]): boolean {
  const t = text.trim();
  const start = t.charAt(0) === '-' ? 1 : 0;
  return start < t.length && numberEnd(t, start) === t.length && !isVaultNumber(t.substring(start), values);
}

// The end of the number at i as a calculator writes it: digits, with thousands commas and a decimal point.
function numberEnd(t: string, i: number): number {
  let j = i;
  while (j < t.length) {
    const c = t.charCodeAt(j);
    if (c >= 48 && c <= 57) {
      j++;
    } else if ((c === 44 || c === 46) && j > i && j + 1 < t.length && isAsciiDigits(t.charAt(j + 1))) {
      j++;
    } else {
      break;
    }
  }
  return j;
}

function spacesEnd(t: string, i: number): number {
  let j = i;
  while (j < t.length && t.charAt(j) === ' ') {
    j++;
  }
  return j;
}

// Whether a number longer than a small one is a vault value's digits ("850.00" of "850.00 EUR").
function isVaultNumber(n: string, values: string[]): boolean {
  if (n.length <= MAX_SMALL_DIGITS) {
    return false;
  }
  for (const v of values) {
    const at = v.indexOf(n);
    if (at >= 0 && !isAsciiDigits(v.charAt(at - 1)) && !isAsciiDigits(v.charAt(at + n.length))) {
      return true;
    }
  }
  return false;
}

// A button, field or other clickable node: its text names the control, not a person.
function isControl(n: RawNode): boolean {
  return n.flags.indexOf('clickable') >= 0 || n.flags.indexOf('editable') >= 0 || n.role.toLowerCase() === 'button';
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

// Fields from the text lines of any photo (a card, an invoice, a letter): label/value pairs found from the layout,
// each value typed by the rules and by its label. Nothing here knows a kind of document. A label is a short line
// of small print without numbers or a typed value; its value is the text after a colon on the same line, the line
// to its right on the same row, or the line just below it (with the aligned lines under that while they hold
// numbers, as a two-line address does). A machine-readable zone (ICAO 9303: the <<< lines on passports and ID
// cards) only adds a signal: a value equal to a zone field whose check digit holds is marked checked. Runs on the
// phone over the OCR lines of the photo; nothing here leaves the phone.

import { kindOf } from './fieldkind';
import { ImageTextLine } from './result';
import { findSpans } from './rules';
import { ValueType } from './rules/span';

export interface PhotoField {
  label: string; // as printed, without a trailing colon
  value: string; // as read; the lines of a multi-line value joined with ', '
  type: ValueType; // from the rules when one span covers the whole value, else from the label, else TEXT
  checked: boolean; // equal to a machine-readable-zone field whose check digit holds
  // A name the zone spells otherwise, after ICAO 9303 transliteration (its check digits hold, but the name line has
  // none of its own, so either read may be wrong): not to be kept without the owner looking at it.
  disputed: boolean;
}

// leftover: lines that are neither a label nor a value (titles, notices, unpaired labels), so the phone can say
// what it did not use instead of guessing. mrz: whether a machine-readable zone was seen and its check digits held.
export interface PhotoFieldsRead {
  kind: 'ok';
  fields: PhotoField[];
  leftover: string[];
  mrz: MrzState;
}

// The photo has no label/value pair at all.
export interface PhotoFieldsNone {
  kind: 'not_found';
  leftover: string[];
}

export type PhotoFieldsResult = PhotoFieldsRead | PhotoFieldsNone;

export type MrzState = 'none' | 'valid' | 'invalid';

const MAX_LABEL_CHARS = 32;
const MAX_LABEL_WORDS = 4;
// A label's print is at most this much taller than its value's (a title above a line is not its label).
const LABEL_HEIGHT_RATIO = 1.15;
// The value below a label starts within this many label heights of the label's bottom...
const BELOW_GAP = 1.6;
// ...and its left edge within this many label heights of the label's left edge.
const ALIGN = 1.5;
const MRZ_MIN_CHARS = 25;

class Line {
  text: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  used: boolean = false;

  constructor(l: ImageTextLine) {
    this.text = l.text.trim();
    const b = l.bounds.length >= 4 ? l.bounds : [0, 0, 0, 0];
    this.x1 = b[0];
    this.y1 = b[1];
    this.x2 = b[2];
    this.y2 = b[3];
  }

  height(): number {
    return Math.max(1, this.y2 - this.y1);
  }
}

export function photoFields(lines: ImageTextLine[]): PhotoFieldsResult {
  const all: Line[] = lines.map((l: ImageTextLine) => new Line(l)).filter((l: Line) => l.text.length > 0);
  const zone = all.filter((l: Line) => isMrzLine(l.text));
  const mrz = readMrz(zone.map((l: Line) => l.text),
    all.filter((l: Line) => zone.indexOf(l) < 0).map((l: Line) => l.text));
  const ordered = all.filter((l: Line) => zone.indexOf(l) < 0).sort((a: Line, b: Line): number =>
    sameRow(a, b) ? a.x1 - b.x1 : a.y1 - b.y1);
  const fields: PhotoField[] = [];
  for (const line of ordered) {
    if (line.used) {
      continue;
    }
    const colon = colonPair(line.text);
    if (colon.length === 2) {
      line.used = true;
      fields.push(field(colon[0], colon[1], mrz));
      continue;
    }
    if (!isLabel(line.text)) {
      continue;
    }
    const value = rightOf(line, ordered) ?? below(line, ordered, false);
    if (value === undefined) {
      continue;
    }
    line.used = true;
    value.used = true;
    const parts: string[] = [value.text];
    let last = value;
    let next = below(last, ordered, true);
    while (next !== undefined && hasDigit(next.text) && !isLabel(next.text)) {
      next.used = true;
      parts.push(next.text);
      last = next;
      next = below(last, ordered, true);
    }
    fields.push(field(stripColon(line.text), parts.join(', '), mrz));
  }
  const leftover = ordered.filter((l: Line) => !l.used).map((l: Line) => l.text);
  if (fields.length === 0) {
    const none: PhotoFieldsNone = { kind: 'not_found', leftover: leftover };
    return none;
  }
  const read: PhotoFieldsRead = { kind: 'ok', fields: fields, leftover: leftover, mrz: mrz.state };
  return read;
}

function field(label: string, value: string, mrz: Mrz): PhotoField {
  // A value of letters only, checked against the zone's names (the label need not say "name": "Surname" doesn't).
  const named = mrz.state === 'valid' && isWords(value) ? mrz.name(value) : '';
  if (named.length > 0) {
    const n: PhotoField = { label: label, value: named, type: typeOf(label, named), checked: true, disputed: false };
    return n;
  }
  const confirmed = mrz.confirm(value);
  if (confirmed.length === 0 && mrz.state === 'valid' && isWords(value) && mrz.nearName(value)) {
    const d: PhotoField = { label: label, value: value, type: typeOf(label, value), checked: false, disputed: true };
    return d;
  }
  const v = confirmed.length > 0 ? confirmed : value;
  const f: PhotoField = { label: label, value: v, type: typeOf(label, v), checked: confirmed.length > 0,
    disputed: false };
  return f;
}

// The rules' type when one span covers the whole value, else NAME or ADDRESS from a name or address label, else
// TEXT.
function typeOf(label: string, value: string): ValueType {
  const spans = findSpans(value);
  if (spans.length === 1 && value.substring(0, spans[0].start).trim() === '' &&
    value.substring(spans[0].end).trim() === '') {
    return spans[0].type;
  }
  const kind = kindOf(label);
  if (kind === 'name') {
    return 'NAME';
  }
  return kind === 'address' ? 'ADDRESS' : 'TEXT';
}

// "Label: value" with a short label before the first colon and a value after it; [] otherwise. A clock time
// ("10:30") has no label before its colon.
function colonPair(text: string): string[] {
  const i = text.indexOf(':');
  if (i <= 0) {
    return [];
  }
  const label = text.substring(0, i).trim();
  const value = text.substring(i + 1).trim();
  return value.length > 0 && isLabel(label) ? [label, value] : [];
}

function isLabel(text: string): boolean {
  const t = stripColon(text);
  if (t.length === 0 || t.length > MAX_LABEL_CHARS || hasDigit(t) || '.?!'.indexOf(t.charAt(t.length - 1)) >= 0) {
    return false;
  }
  if (t.split(' ').filter((w: string) => w.length > 0).length > MAX_LABEL_WORDS) {
    return false;
  }
  return findSpans(t).length === 0;
}

function stripColon(text: string): string {
  const t = text.trim();
  return t.endsWith(':') ? t.substring(0, t.length - 1).trim() : t;
}

function hasDigit(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 48 && c <= 57) {
      return true;
    }
  }
  return false;
}

// More than half of the shorter line's height is shared.
function sameRow(a: Line, b: Line): boolean {
  const shared = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
  return shared > Math.min(a.height(), b.height()) / 2;
}

// The nearest unused line to the right of a label "Label:" on the same row. Only a label that ends in a colon
// pairs sideways: two labels side by side on one row (two columns) are not label and value.
function rightOf(label: Line, lines: Line[]): Line | undefined {
  if (!label.text.trim().endsWith(':')) {
    return undefined;
  }
  let best: Line | undefined = undefined;
  for (const l of lines) {
    if (!l.used && l !== label && sameRow(l, label) && l.x1 >= label.x2 && (best === undefined || l.x1 < best.x1)) {
      best = l;
    }
  }
  return best;
}

// The nearest unused line just below `above` and left-aligned with it; with smaller false, only one whose print is
// not much smaller (a label's value).
function below(above: Line, lines: Line[], smaller: boolean): Line | undefined {
  const h = above.height();
  let best: Line | undefined = undefined;
  for (const l of lines) {
    if (l.used || l === above || l.y1 < above.y2 - h / 2 || l.y1 - above.y2 > BELOW_GAP * h) {
      continue;
    }
    if (Math.abs(l.x1 - above.x1) > ALIGN * h || (!smaller && h > l.height() * LABEL_HEIGHT_RATIO)) {
      continue;
    }
    if (best === undefined || l.y1 < best.y1) {
      best = l;
    }
  }
  return best;
}

// The zone as OCR reads it, in the zone's alphabet: no spaces, a multiplication sign read for X, and a guillemet,
// caret, capital lambda or logical-and sign read for <.
function zoneText(text: string): string {
  return text.split(' ').join('').split('\u00d7').join('X').split('\u00ab').join('<').split('^').join('<')
    .split('\u039b').join('<').split('\u2227').join('<').toUpperCase();
}

// Letters and digits OCR confuses, folded together: O and 0, I and 1, & and 8.
function folded(s: string): string {
  return s.split('O').join('0').split('I').join('1').split('&').join('8');
}

// ICAO 9303 part 3 transliteration of a printed name word to the zone's letters, both ways the standard allows for
// umlauts (Ü as UE or U): ß as SS, Ø as OE, Ł as L, other marks dropped. Hyphens and spaces split words ('<').
const TRANSLIT = new Map<string, string>([['Ä', 'AE'], ['Ö', 'OE'], ['Ü', 'UE'], ['ß', 'SS'], ['ẞ', 'SS'],
  ['Å', 'AA'], ['Æ', 'AE'], ['Ø', 'OE'], ['Œ', 'OE'], ['Þ', 'TH'], ['Ð', 'D'], ['Đ', 'D'], ['Ł', 'L'], ['Ĳ', 'IJ']]);
const UMLAUTS = 'ÄÖÜ';

// Letters (any script's), spaces, hyphens and apostrophes only: a name or a word, never a number or a date.
function isWords(value: string): boolean {
  const t = value.trim();
  for (let i = 0; i < t.length; i++) {
    const c = t.charAt(i);
    if (c !== ' ' && c !== '-' && c !== '\'' && c.toUpperCase() === c.toLowerCase()) {
      return false;
    }
  }
  return t.length > 0;
}

function editDistance(a: string, b: string): number {
  let prev: number[] = [];
  for (let j = 0; j <= b.length; j++) {
    prev.push(j);
  }
  for (let i = 1; i <= a.length; i++) {
    const cur: number[] = [i];
    for (let j = 1; j <= b.length; j++) {
      cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)));
    }
    prev = cur;
  }
  return prev[b.length];
}

function zoneWords(name: string): string[] {
  return name.split('-').join(' ').split(' ').filter((w: string) => w.length > 0);
}

function transliterated(word: string, shortUmlauts: boolean): string {
  let out = '';
  const upper = word.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    const c = upper.charAt(i);
    const t = TRANSLIT.get(c);
    out += shortUmlauts && UMLAUTS.indexOf(c) >= 0 ? c.normalize('NFD').charAt(0) : t !== undefined ? t : c;
  }
  // Remaining marks (É, Ş, Č ...) drop off with their base letter kept: after NFD only A-Z stays.
  const nfd = out.normalize('NFD');
  let letters = '';
  for (let i = 0; i < nfd.length; i++) {
    const c = nfd.charCodeAt(i);
    if (c >= 65 && c <= 90) {
      letters += nfd.charAt(i);
    }
  }
  return letters;
}

function isMrzLine(text: string): boolean {
  const t = zoneText(text);
  if (t.length < MRZ_MIN_CHARS || t.indexOf('<') < 0) {
    return false;
  }
  for (let i = 0; i < t.length; i++) {
    const c = t.charAt(i);
    if (!(c === '<' || (c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z'))) {
      return false;
    }
  }
  return true;
}

// The fields of a machine-readable zone whose check digits hold: document number, dates of birth and expiry as
// YYMMDD, and the name words.
class Mrz {
  state: MrzState = 'none';
  numbers: string[] = [];
  dates: string[] = [];
  names: string[] = [];

  cut: boolean = false; // the name line is full: its last name word may be cut short

  // The name as printed when every word of it is one of the zone's name words after transliteration, with a B the
  // OCR read for ß put back where only that makes it so ('' otherwise). A word past the end of a full name line,
  // or cut by it, matches the start it has there.
  name(value: string): string {
    const words = zoneWords(value);
    if (words.length === 0) {
      return '';
    }
    const out: string[] = [];
    for (const w of words) {
      if (this.inZone(w)) {
        out.push(w);
        continue;
      }
      const fixed = this.withSharpS(w);
      if (fixed.length === 0) {
        return '';
      }
      out.push(fixed);
    }
    let i = 0;
    let named = '';
    for (const w of words) {
      const at = value.indexOf(w, i);
      named += value.substring(i, at) + out[words.indexOf(w)];
      i = at + w.length;
    }
    return named + value.substring(i);
  }

  // A value the zone holds no match for, but one of whose words the zone lacks is within two letters of a zone
  // name word after transliteration (OSTERGAARD for OESTERGAARD): the same name, read differently by one of the
  // two reads.
  nearName(value: string): boolean {
    return zoneWords(value).some((w: string) => {
      if (this.inZone(w)) {
        return false;
      }
      const t = transliterated(w, false);
      return t.length >= 4 && this.names.some((n: string) => n.length >= 4 && editDistance(t, n) <= 2);
    });
  }

  private inZone(word: string): boolean {
    for (const short of [false, true]) {
      const t = transliterated(word, short);
      if (this.names.indexOf(t) >= 0) {
        return true;
      }
      // A word the zone cuts to one letter would confirm any name with that initial.
      const last = this.names.length > 0 ? this.names[this.names.length - 1] : '';
      if (this.cut && last.length >= 2 && t.startsWith(last)) {
        return true;
      }
    }
    return false;
  }

  // The word with one or more of its B as ß when that spells a zone name word; '' when none does.
  private withSharpS(word: string): string {
    const bs: number[] = [];
    for (let i = 0; i < word.length; i++) {
      if (word.charAt(i) === 'B' || word.charAt(i) === 'b') {
        bs.push(i);
      }
    }
    for (let mask = 1; mask < (1 << Math.min(bs.length, 4)); mask++) {
      let w = word;
      for (let k = bs.length - 1; k >= 0; k--) {
        if ((mask & (1 << k)) !== 0) {
          w = w.substring(0, bs[k]) + 'ß' + w.substring(bs[k] + 1);
        }
      }
      if (this.inZone(w)) {
        return w;
      }
    }
    return '';
  }

  // The value when it equals a field of the zone ('' otherwise). OCR often drops the spaces between words of
  // bold print ("LIANAMAREN"): a value of letters only that spells a run of the zone's name words gets them back.
  confirm(value: string): string {
    if (this.state !== 'valid') {
      return '';
    }
    const compact = value.split(' ').join('').split('-').join('').toUpperCase();
    if (this.numbers.indexOf(compact) >= 0) {
      return value;
    }
    // A number printed with O for 0 or I for 1: the zone's, whose check digit holds, is the right one.
    const zoneNumber = this.numbers.filter((n: string) => folded(n) === folded(compact));
    if (zoneNumber.length > 0) {
      return zoneNumber[0];
    }
    const date = yymmdd(value);
    if (date.length > 0 && this.dates.indexOf(date) >= 0) {
      return value;
    }
    const words = value.toUpperCase().split(' ').filter((w: string) => w.length > 0);
    if (words.length > 0 && words.filter((w: string) => this.names.indexOf(w) < 0).length === 0) {
      return value;
    }
    return words.length === 1 ? this.spaced(value.trim()) : '';
  }

  private spaced(word: string): string {
    const upper = word.toUpperCase();
    for (let start = 0; start < this.names.length; start++) {
      let joined = '';
      for (let end = start; end < this.names.length && joined.length < upper.length; end++) {
        joined += this.names[end];
        if (joined === upper && end > start) {
          let out = '';
          let at = 0;
          for (let k = start; k <= end; k++) {
            out += (k > start ? ' ' : '') + word.substring(at, at + this.names[k].length);
            at += this.names[k].length;
          }
          return out;
        }
      }
    }
    return '';
  }
}

// The document number at `start` and its check digit. When the check fails, the OCR may have added a letter: a
// number with one character dropped counts only if its check holds and a printed line of the card reads the same
// number (O and 0, I and 1 alike), so two reads agree.
function numberAt(line: string, start: number, printed: string[]): string[] {
  const number = line.substring(start, start + 9);
  const check = line.substring(start + 9, start + 10);
  if (number.length === 9 && checkDigit(number) === check) {
    return [number, check];
  }
  for (let i = start; i < start + 10 && i < line.length; i++) {
    const t = line.substring(0, i) + line.substring(i + 1);
    const n = t.substring(start, start + 9);
    if (n.length === 9 && checkDigit(n) === t.substring(start + 9, start + 10) &&
      printed.some((p: string) => folded(p.split(' ').join('').toUpperCase()) === folded(n))) {
      return [n, t.substring(start + 9, start + 10)];
    }
  }
  return [number, check];
}

// TD1 (three lines of 30: ID cards) or TD3 (two lines of 44: passports). The OCR may drop or add filler '<', so
// only the leading fields of each line are read by position; the name is split at '<'. `printed` are the card's
// other lines, which may confirm a document number the zone holds with an added letter.
function readMrz(zone: string[], printed: string[]): Mrz {
  const m = new Mrz();
  const z = zone.map((t: string) => zoneText(t));
  if (z.length === 0) {
    return m;
  }
  let number = '';
  let numberCheck = '';
  let dates = '';
  let nameLine = '';
  if (z.length >= 3) {
    const n = numberAt(z[0], 5, printed);
    number = n[0];
    numberCheck = n[1];
    dates = z[1];
    nameLine = z[2];
  } else if (z.length === 2) {
    nameLine = z[0].substring(5);
    const n = numberAt(z[1], 0, printed);
    number = n[0];
    numberCheck = n[1];
    dates = z[1].substring(13);
  }
  const birth = dates.substring(0, 6);
  const expiry = dates.substring(8, 14);
  const ok = number.length === 9 && checkDigit(number) === numberCheck &&
    birth.length === 6 && checkDigit(birth) === dates.substring(6, 7) &&
    expiry.length === 6 && checkDigit(expiry) === dates.substring(14, 15);
  m.state = ok ? 'valid' : 'invalid';
  if (ok) {
    m.numbers.push(number.split('<').join(''));
    m.dates.push(birth);
    m.dates.push(expiry);
    // A zone name holds letters only, so a 0 or 1 there is the phone's read of O or I.
    m.names = nameLine.split('0').join('O').split('1').join('I').split('<').filter((w: string) => w.length > 0);
    m.cut = nameLine.length >= (z.length >= 3 ? 30 : 39) && !nameLine.endsWith('<');
  }
  return m;
}

// ICAO 9303 check digit: weights 7, 3, 1; digits count as themselves, A-Z as 10-35, '<' as 0. '' for a character
// outside the zone's alphabet.
export function checkDigit(s: string): string {
  const weights = [7, 3, 1];
  let sum = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    let v = -1;
    if (c === 60) {
      v = 0;
    } else if (c >= 48 && c <= 57) {
      v = c - 48;
    } else if (c >= 65 && c <= 90) {
      v = c - 55;
    }
    if (v < 0) {
      return '';
    }
    sum += v * weights[i % 3];
  }
  return String(sum % 10);
}

// A day-first numeric date ("12.03.1994", "12/03/94") or an ISO one ("1994-03-12") as YYMMDD; '' otherwise.
function yymmdd(value: string): string {
  const t = value.trim();
  const sep = t.indexOf('-') === 4 ? '-' : t.indexOf('/') > 0 ? '/' : '.';
  const parts = t.split(sep);
  if (parts.length !== 3 || !parts.every((p: string) => p.length > 0 && !hasNonDigit(p))) {
    return '';
  }
  const iso = sep === '-';
  const day = iso ? parts[2] : parts[0];
  const month = iso ? parts[1] : parts[1];
  const year = iso ? parts[0] : parts[2];
  return two(year.substring(year.length - 2)) + two(month) + two(day);
}

function hasNonDigit(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 48 || c > 57) {
      return true;
    }
  }
  return false;
}

function two(s: string): string {
  return s.length === 1 ? '0' + s : s;
}

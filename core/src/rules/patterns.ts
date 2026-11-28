// Pattern rules: email, URL, phone, date, money amount, digit runs. Patterns are strings for new RegExp
// (ArkTS has no RegExp literals).

import { digitsOf, isInvisible, isLetter, matchAll, Span, span, ValueType } from './span';

const EMAIL = '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}';

const URL_SCHEME = '\\b(?:https?://|www\\.)[^\\s<>"]+';
const URL_BARE = '\\b[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.(?:com|org|net|eu|de|pl|uk|fr|io|info|app|dev)(?:[/?#][^\\s<>"]*)?\\b';

// International (+CC or 00CC) or national (leading 0, or a 9-digit PL mobile in 3-3-3 groups).
const PHONE_INTL = '(?:\\+|\\b00)[1-9][0-9]{0,2}(?:[ ./-]?\\(?[0-9]{1,4}\\)?){2,6}';
const PHONE_NATIONAL = '(?:\\(0[0-9]{1,4}\\)|\\b0[0-9]{1,4})(?:[ ./-]?[0-9]{2,8}){1,4}\\b';
const PHONE_PL_MOBILE = '\\b[4-8][0-9]{2}[ -][0-9]{3}[ -][0-9]{3}\\b';

const MONTHS =
  'jan|january|januar|feb|february|februar|mar|march|märz|maerz|apr|april|may|mai|jun|june|juni|jul|july|juli|' +
  'aug|august|sep|sept|september|oct|october|okt|oktober|nov|november|dec|december|dez|dezember|' +
  'stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|wrzesnia|października|pazdziernika|' +
  'listopada|grudnia';
const DATE_ISO = '\\b[12][0-9]{3}-[01]?[0-9]-[0-3]?[0-9]\\b';
const DATE_NUMERIC = '\\b[0-3]?[0-9][./-][01]?[0-9][./-](?:[12][0-9]{3}|[0-9]{2})\\b';
const DATE_WORDS =
  '\\b[0-3]?[0-9](?:\\.|st|nd|rd|th)? (?:of )?(?:' + MONTHS + ')\\.?,?(?: [12][0-9]{3})?(?![A-Za-zÀ-ž])';
// Month first, as English screens write it ("March 7, 1988", "Mar 7th").
const DATE_MONTH_FIRST =
  '\\b(?:' + MONTHS + ')\\.? [0-3]?[0-9](?:st|nd|rd|th)?(?:,? [12][0-9]{3})?(?![A-Za-zÀ-ž0-9])';
// Day and month without a year as chats show it ("27.11."), also as DATE. A clock time ("22:14") is not masked
// (owner, 2026-11-28): the agent must read an event's time to set a picker, and a time alone identifies no one.
const DATE_SHORT = '\\b[0-3]?[0-9]\\.[01]?[0-9]\\.(?![0-9])';

const CURRENCY = '(?:€|EUR|PLN|zł|zl|£|GBP|\\$|USD|CHF)';
const NUMBER = '[0-9]{1,3}(?:[ .,\u00a0\']?[0-9]{3})*(?:[.,][0-9]{1,2})?';
const MONEY_PREFIX = CURRENCY + ' ?' + '-?' + NUMBER;
const MONEY_SUFFIX = '-?\\b' + NUMBER + ' ?' + CURRENCY + '(?![A-Za-z])';


function collect(source: string, flags: string, text: string, type: ValueType, out: Span[]): void {
  const m = matchAll(source, flags, text);
  for (let k = 0; k < m.length; k += 2) {
    out.push(span(m[k], m[k + 1], type, text));
  }
}

export function findEmails(text: string): Span[] {
  const out: Span[] = [];
  collect(EMAIL, 'g', text, 'EMAIL', out);
  return out;
}

export function findUrls(text: string): Span[] {
  const raw: Span[] = [];
  collect(URL_SCHEME, 'gi', text, 'URL', raw);
  collect(URL_BARE, 'gi', text, 'URL', raw);
  const out: Span[] = [];
  for (const s of raw) {
    let end = s.end;
    while (end > s.start && '.,;:!?)\''.indexOf(text.charAt(end - 1)) >= 0) {
      end--;
    }
    out.push(span(s.start, end, 'URL', text));
  }
  return out;
}

export function findPhones(text: string): Span[] {
  const raw: Span[] = [];
  collect(PHONE_INTL, 'g', text, 'PHONE', raw);
  collect(PHONE_NATIONAL, 'g', text, 'PHONE', raw);
  collect(PHONE_PL_MOBILE, 'g', text, 'PHONE', raw);
  const out: Span[] = [];
  for (const s of raw) {
    const n = digitsOf(s.value).length;
    if (n >= 7 && n <= 15) {
      out.push(s);
    }
  }
  return out;
}

export function findDates(text: string): Span[] {
  const out: Span[] = [];
  collect(DATE_ISO, 'g', text, 'DATE', out);
  collect(DATE_NUMERIC, 'g', text, 'DATE', out);
  collect(DATE_WORDS, 'gi', text, 'DATE', out);
  collect(DATE_MONTH_FIRST, 'gi', text, 'DATE', out);
  collect(DATE_SHORT, 'g', text, 'DATE', out);
  return out;
}

export function findAmounts(text: string): Span[] {
  const out: Span[] = [];
  collect(MONEY_PREFIX, 'gi', text, 'AMOUNT', out);
  collect(MONEY_SUFFIX, 'gi', text, 'AMOUNT', out);
  return out;
}

// Codes that mix letters and digits ("Summer2024", "sunset42river", "HELLO-WORLD-77", "42a"), as one TEXT
// span: their letter part may be a common word, and the whole code is the secret. Parts may be joined by "-"
// or "_", and invisible characters inside do not split it.
export function findCodes(text: string): Span[] {
  const out: Span[] = [];
  let i = 0;
  while (i < text.length) {
    if (!isCodeChar(text.charCodeAt(i))) {
      i++;
      continue;
    }
    let j = i;
    let letters = false;
    let digits = false;
    while (j < text.length) {
      const c = text.charCodeAt(j);
      if (isNumeric(c)) {
        digits = true;
      } else if (isLetter(c)) {
        letters = true;
      } else if (!isInvisible(c) && !(isJoiner(c) && j + 1 < text.length && isCodeChar(text.charCodeAt(j + 1)))) {
        break;
      }
      j++;
    }
    if (letters && digits) {
      out.push(span(i, j, 'TEXT', text));
    }
    i = j;
  }
  return out;
}

function isCodeChar(c: number): boolean {
  return isNumeric(c) || isLetter(c);
}

function isJoiner(c: number): boolean {
  return c === 45 || c === 95; // - _
}

// Runs of digits, ASCII or not ("①②③④", "¹²", "½", "Ⅻ"), so no numeric character is copied as punctuation.
export function findDigitRuns(text: string): Span[] {
  const out: Span[] = [];
  let i = 0;
  while (i < text.length) {
    if (!isNumeric(text.charCodeAt(i))) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < text.length && isNumeric(text.charCodeAt(j))) {
      j++;
    }
    out.push(span(i, j, 'NUM', text));
    i = j;
  }
  return out;
}

// Numeric characters by code-point range: ASCII digits, then the ones the masker would otherwise copy as
// punctuation (Latin-1 superscripts and fractions, super- and subscripts, number forms, enclosed and dingbat
// numbers, CJK numerals). Other scripts' digits are word characters for the masker and get masked as words.
const NUMERIC_RANGES: number[] = [
  0x30, 0x39, 0xb2, 0xb3, 0xb9, 0xb9, 0xbc, 0xbe, 0x2070, 0x2070, 0x2074, 0x2079, 0x2080, 0x2089, 0x2150, 0x2189,
  0x2460, 0x249b, 0x24ea, 0x24ff, 0x2776, 0x2793, 0x3007, 0x3007, 0x3021, 0x3029, 0x3038, 0x303a,
];

function isNumeric(c: number): boolean {
  for (let k = 0; k < NUMERIC_RANGES.length; k += 2) {
    if (c >= NUMERIC_RANGES[k] && c <= NUMERIC_RANGES[k + 1]) {
      return true;
    }
  }
  return false;
}

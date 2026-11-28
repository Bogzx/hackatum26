// The Utopia SPECIMEN identity card for "Add from photo": the person's checks, the machine-readable zone (ICAO 9303
// TD1, specimen state code UTO, real check digits, names transliterated per Doc 9303 Part 3) and the drawing
// (ImageMagick 7 `magick`, Noto Sans fonts). Used by make-specimens.mjs (the fixed specimen) and make-id.mjs (a
// card with anyone's made-up details). Importing it runs nothing.
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';

const FONTS = '/usr/share/fonts/truetype/noto';
const REG = `${FONTS}/NotoSans-Regular.ttf`;
const BOLD = `${FONTS}/NotoSans-Bold.ttf`;
const MONO = `${FONTS}/NotoMono-Regular.ttf`;
export const FONT_FILES = [REG, BOLD, MONO];

// What one card line holds, so the value stays inside the card at 28 pt bold (names in capitals).
export const LIMITS = { surname: 26, given: 30, addressLine: 40, addressLines: 2 };

// ICAO 9303 check digit: weights 7, 3, 1; digits as themselves, A-Z as 10-35, '<' as 0.
export function checkDigit(s) {
  const w = [7, 3, 1];
  let sum = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const v = c === '<' ? 0 : c >= '0' && c <= '9' ? Number(c) : c.charCodeAt(0) - 55;
    sum += v * w[i % 3];
  }
  return String(sum % 10);
}

// Doc 9303 Part 3, 6.A: the letters with a fixed transliteration; any other accented Latin letter loses its mark.
const TRANSLIT = {
  'Ä': 'AE', 'Æ': 'AE', 'Å': 'AA', 'Ö': 'OE', 'Ø': 'OE', 'Œ': 'OE', 'Ü': 'UE', 'ß': 'SS', 'ẞ': 'SS', 'Þ': 'TH',
  'Ð': 'D', 'Đ': 'D', 'Ł': 'L', 'Ħ': 'H', 'Ŀ': 'L', 'Ŋ': 'N', 'Ĳ': 'IJ', 'ı': 'I',
};

/** A name as the zone writes it: capitals A-Z, '<' for a space or hyphen, an apostrophe left out. */
export function mrzName(name) {
  let out = '';
  // toUpperCase already writes ß as SS.
  for (const c of name.toUpperCase()) {
    if (TRANSLIT[c] !== undefined) out += TRANSLIT[c];
    else if (c === ' ' || c === '-') out += '<';
    else if (c === "'" || c === '’') continue;
    else {
      const base = c.normalize('NFD').replace(/[̀-ͯ]/g, '');
      if (/^[A-Z]$/.test(base)) out += base;
      else out += '<';
    }
  }
  return out;
}

const pad = (s, n) => (s + '<'.repeat(n)).slice(0, n);

/** DD.MM.YYYY as YYMMDD. */
export function yymmdd(date) {
  const [d, m, y] = date.split('.');
  return y.slice(2) + m + d;
}

/**
 * The three TD1 lines. The name line keeps the surname and as many given names as fit in 30 characters; a given
 * name that does not fit whole is cut (Doc 9303 Part 3, 4.6: truncation of the secondary identifier first).
 */
export function td1(p) {
  const l1 = pad('I<UTO' + p.document + checkDigit(p.document), 30);
  const l2head = yymmdd(p.birth) + checkDigit(yymmdd(p.birth)) + p.sex + yymmdd(p.expiry) +
    checkDigit(yymmdd(p.expiry)) + 'UTO';
  const l2body = pad(l2head, 29);
  const composite = l1.slice(5, 30) + l2body.slice(0, 7) + l2body.slice(8, 15) + l2body.slice(18, 29);
  const l2 = l2body + checkDigit(composite);
  const l3 = pad((mrzName(p.surname) + '<<' + mrzName(p.given)).slice(0, 30), 30);
  return [l1, l2, l3];
}

/** Capitals as an identity card prints a name; ß stays ß (it has no capital in print on German cards). */
export function printedName(name) {
  return name.split('ß').map((part) => part.toUpperCase()).join('ß');
}

const NAME = /^[\p{Script=Latin}]+(?:[ '’-][\p{Script=Latin}]+)*$/u;
const ADDRESS = /^[\p{Script=Latin}0-9 .,'’/-]+$/u;

/** The address split into card lines: one line, or two at the last ", " that keeps the first line short enough. */
export function addressLines(address) {
  const a = address.trim().replace(/\s+/g, ' ');
  if (a.length <= LIMITS.addressLine) return [a];
  for (let i = a.lastIndexOf(', '); i > 0; i = a.lastIndexOf(', ', i - 1)) {
    if (i <= LIMITS.addressLine) return [a.slice(0, i), a.slice(i + 2)];
  }
  return [a];
}

/** A real calendar date DD.MM.YYYY between 1900 and today's year. */
function validDate(s, nowYear) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s);
  if (!m) return false;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return y >= 1900 && y <= nowYear && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/**
 * Checks what a person typed. Returns { kind: 'ok', person } with the values as the card prints them, or
 * { kind: 'invalid', errors: [{ field, code }] }.
 */
export function checkPerson(input, nowYear = new Date().getUTCFullYear()) {
  const errors = [];
  const surname = (input.surname ?? '').trim().replace(/\s+/g, ' ');
  const given = (input.given ?? '').trim().replace(/\s+/g, ' ');
  const birth = (input.birth ?? '').trim();
  const address = (input.address ?? '').trim().replace(/\s+/g, ' ');
  const name = (field, v, max) => {
    if (v.length === 0) errors.push({ field, code: 'empty' });
    else if (!NAME.test(v)) errors.push({ field, code: 'letters' });
    else if (v.length > max) errors.push({ field, code: 'too_long' });
  };
  name('surname', surname, LIMITS.surname);
  name('given', given, LIMITS.given);
  if (!validDate(birth, nowYear)) errors.push({ field: 'birth', code: 'date' });
  if (address.length === 0) errors.push({ field: 'address', code: 'empty' });
  else if (!ADDRESS.test(address) || !/\d/.test(address)) errors.push({ field: 'address', code: 'address' });
  else {
    const lines = addressLines(address);
    if (lines.length > LIMITS.addressLines || lines.some((l) => l.length > LIMITS.addressLine)) {
      errors.push({ field: 'address', code: 'too_long' });
    }
  }
  if (errors.length > 0) return { kind: 'invalid', errors };
  return {
    kind: 'ok',
    person: { surname: printedName(surname), given: printedName(given), birth, address, nationality: 'UTOPIAN' },
  };
}

// Document numbers use the letters and digits of German ID numbers (no vowels, nothing that reads like another),
// without 0 and 8, which the phone reads as O and &: a judge's card should read cleanly on stage.
const DOC_CHARS = 'CFGHJKLMNPRTVWXYZ12345679';

/** A random document number, expiry date (2029-2036) and sex marker, from `random` (0 <= x < 1). */
export function randomDocument(random = Math.random) {
  let document = '';
  for (let i = 0; i < 9; i++) document += DOC_CHARS[Math.floor(random() * DOC_CHARS.length)];
  const year = 2029 + Math.floor(random() * 8);
  const month = 1 + Math.floor(random() * 12);
  const day = 1 + Math.floor(random() * 28);
  const expiry = `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
  return { document, expiry, sex: '<' };
}

const text = (font, size, fill, x, y, s) => ['-font', font, '-pointsize', String(size), '-fill', fill,
  '-annotate', `+${x}+${y}`, s];

/** The magick arguments that draw the card (without the output file). A two-line address moves the zone down. */
export function cardArgs(p) {
  const mrz = td1(p);
  const lines = addressLines(p.address);
  const extra = lines.length === 2 ? 34 : 0;
  const label = (x, y, s) => text(REG, 18, '#4A5470', x, y, s);
  const value = (x, y, s) => text(BOLD, 28, '#151A2D', x, y, s);
  const h = 630 + extra;
  return [
    '-size', `1000x${h}`, 'xc:#EEF3F8',
    '-fill', '#C9D8EA', '-draw', 'rectangle 0,0 1000,70',
    ...text(BOLD, 30, '#1C3A5E', 28, 46, 'UTOPIA  IDENTITY CARD'),
    ...text(BOLD, 30, '#B3261E', 700, 46, 'SPECIMEN'),
    '-fill', '#D5DCE6', '-stroke', '#9AA6B8', '-strokewidth', '2', '-draw', 'rectangle 28,96 238,356',
    '-stroke', 'none',
    ...text(REG, 20, '#6B768C', 58, 236, 'NO PHOTO'),
    ...label(270, 112, 'Surname'),
    ...value(270, 146, p.surname),
    ...label(270, 180, 'Given names'),
    ...value(270, 214, p.given),
    ...label(270, 248, 'Date of birth'),
    ...value(270, 282, p.birth),
    ...label(620, 248, 'Nationality'),
    ...value(620, 282, p.nationality),
    ...label(270, 316, 'Document number'),
    ...value(270, 350, p.document),
    ...label(620, 316, 'Date of expiry'),
    ...value(620, 350, p.expiry),
    ...label(28, 390, 'Address'),
    ...lines.flatMap((l, i) => value(28, 424 + 34 * i, l)),
    ...text(REG, 16, '#B3261E', 28, 456 + extra, 'Synthetic specimen for a software demo. Not a real document.'),
    '-fill', '#FFFFFF', '-draw', `rectangle 0,${478 + extra} 1000,${h}`,
    ...text(MONO, 34, '#151A2D', 30, 522 + extra, mrz[0]),
    ...text(MONO, 34, '#151A2D', 30, 568 + extra, mrz[1]),
    ...text(MONO, 34, '#151A2D', 30, 614 + extra, mrz[2]),
    '-fill', 'none', '-stroke', '#9AA6B8', '-strokewidth', '2', '-draw', `rectangle 1,1 998,${h - 2}`,
  ];
}

/** Draws the card into `file` (PNG). Returns the zone's three lines. */
export function drawCard(p, file) {
  execFileSync('magick', [...cardArgs(p), '-strip', '-depth', '8', file]);
  return td1(p);
}

export const PROMPTS = [
  ['surname', 'Surname'],
  ['given', 'Given names'],
  ['birth', 'Date of birth (DD.MM.YYYY)'],
  ['address', 'Address (street and number, post code and city)'],
];

/**
 * Asks for each of PROMPTS still missing in `values` (an empty answer asks again), from a terminal or from piped
 * lines: answers are read from the line iterator, which keeps lines that arrive before their prompt (rl.question
 * drops them, so a pipe answered only the first). Returns false when the input ends before every answer.
 */
export async function askPerson(values, input, output) {
  const rl = createInterface({ input, output });
  const lines = rl[Symbol.asyncIterator]();
  try {
    for (const [key, prompt] of PROMPTS) {
      while (values[key] === undefined || values[key].trim() === '') {
        rl.setPrompt(`${prompt}: `);
        rl.prompt();
        const next = await lines.next();
        if (next.done) return false;
        values[key] = next.value;
      }
    }
    return true;
  } finally {
    rl.close();
  }
}

/** The card files a manifest names, as make-id wrote them: plain file names ending in .png, nothing else. */
export function madeCards(manifest) {
  return manifest.split('\n').map((l) => l.trim()).filter((l) => /^[\w.-]+\.png$/.test(l) && !l.startsWith('.'));
}

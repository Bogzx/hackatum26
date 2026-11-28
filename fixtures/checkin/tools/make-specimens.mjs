#!/usr/bin/env node
// Draws the two synthetic documents for "Add from photo": a SPECIMEN identity card of the made-up state Utopia
// (ICAO 9303 specimen code UTO, TD1 machine-readable zone with real check digits) and a SPECIMEN health insurance
// card. Every person, number and address is made up; the phone number is from the Bundesnetzagentur's block for
// fiction (+49 30 23125 xxx). Needs ImageMagick 7 (`magick`) and the Noto Sans fonts.
//
//   node fixtures/checkin/tools/make-specimens.mjs     writes fixtures/checkin/specimens/*.png and the same files
//                                                      into the agent's on-device test resources (rawfile/photo)
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '..', 'specimens');
const DEVICE_TEST = join(HERE, '..', '..', '..', 'device', 'entry', 'src', 'ohosTest', 'resources', 'rawfile', 'photo');
const FONTS = '/usr/share/fonts/truetype/noto';
const REG = `${FONTS}/NotoSans-Regular.ttf`;
const BOLD = `${FONTS}/NotoSans-Bold.ttf`;
const MONO = `${FONTS}/NotoMono-Regular.ttf`;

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

const pad = (s, n) => (s + '<'.repeat(n)).slice(0, n);

function td1(p) {
  const l1 = pad('I<UTO' + p.docNo + checkDigit(p.docNo), 30);
  const l2head = p.birth + checkDigit(p.birth) + p.sex + p.expiry + checkDigit(p.expiry) + 'UTO';
  const l2body = pad(l2head, 29);
  const composite = l1.slice(5, 30) + l2body.slice(0, 7) + l2body.slice(8, 15) + l2body.slice(18, 29);
  const l2 = l2body + checkDigit(composite);
  const l3 = pad(p.surname + '<<' + p.given.split(' ').join('<'), 30);
  return [l1, l2, l3];
}

function draw(file, args) {
  execFileSync('magick', [...args, '-strip', '-depth', '8', join(OUT, file)]);
  copyFileSync(join(OUT, file), join(DEVICE_TEST, file));
  console.log(`make-specimens: wrote ${join(OUT, file)} and its copy in ${DEVICE_TEST}`);
}

const text = (font, size, fill, x, y, s) => ['-font', font, '-pointsize', String(size), '-fill', fill,
  '-annotate', `+${x}+${y}`, s];

function idCard() {
  const p = { docNo: 'L7X4K2P9R', birth: '940312', sex: 'F', expiry: '310830', surname: 'VOSSBERG',
    given: 'LIANA MAREN' };
  const mrz = td1(p);
  const label = (x, y, s) => text(REG, 18, '#4A5470', x, y, s);
  const value = (x, y, s) => text(BOLD, 28, '#151A2D', x, y, s);
  draw('specimen-id.png', [
    '-size', '1000x630', 'xc:#EEF3F8',
    '-fill', '#C9D8EA', '-draw', 'rectangle 0,0 1000,70',
    ...text(BOLD, 30, '#1C3A5E', 28, 46, 'UTOPIA  IDENTITY CARD'),
    ...text(BOLD, 30, '#B3261E', 700, 46, 'SPECIMEN'),
    '-fill', '#D5DCE6', '-stroke', '#9AA6B8', '-strokewidth', '2', '-draw', 'rectangle 28,96 238,356',
    '-stroke', 'none',
    ...text(REG, 20, '#6B768C', 58, 236, 'NO PHOTO'),
    ...label(270, 112, 'Surname'),
    ...value(270, 146, 'VOSSBERG'),
    ...label(270, 180, 'Given names'),
    ...value(270, 214, 'LIANA MAREN'),
    ...label(270, 248, 'Date of birth'),
    ...value(270, 282, '12.03.1994'),
    ...label(620, 248, 'Nationality'),
    ...value(620, 282, 'UTOPIAN'),
    ...label(270, 316, 'Document number'),
    ...value(270, 350, 'L7X4K2P9R'),
    ...label(620, 316, 'Date of expiry'),
    ...value(620, 350, '30.08.2031'),
    ...label(28, 390, 'Address'),
    ...value(28, 424, 'Kastanienweg 14, 80331 Musterstadt'),
    ...text(REG, 16, '#B3261E', 28, 456, 'Synthetic specimen for a software demo. Not a real document.'),
    '-fill', '#FFFFFF', '-draw', 'rectangle 0,478 1000,630',
    ...text(MONO, 34, '#151A2D', 30, 522, mrz[0]),
    ...text(MONO, 34, '#151A2D', 30, 568, mrz[1]),
    ...text(MONO, 34, '#151A2D', 30, 614, mrz[2]),
    '-fill', 'none', '-stroke', '#9AA6B8', '-strokewidth', '2', '-draw', 'rectangle 1,1 998,628',
  ]);
  return mrz;
}

function insuranceCard() {
  const label = (x, y, s) => text(REG, 18, '#3F5A4A', x, y, s);
  const value = (x, y, s) => text(BOLD, 28, '#12261B', x, y, s);
  draw('specimen-insurance.png', [
    '-size', '1000x630', 'xc:#F1F7F2',
    '-fill', '#CFE6D6', '-draw', 'rectangle 0,0 1000,70',
    ...text(BOLD, 30, '#1E4D33', 28, 46, 'Demo Health Insurance'),
    ...text(BOLD, 30, '#B3261E', 700, 46, 'SPECIMEN'),
    ...label(28, 120, 'Member'),
    ...value(28, 154, 'Liana Maren Vossberg'),
    ...label(28, 196, 'Member ID'),
    ...value(28, 230, 'K883-417-2209'),
    ...label(520, 196, 'Policy number'),
    ...value(520, 230, 'HP-5520-0931'),
    ...label(28, 272, 'Date of birth'),
    ...value(28, 306, '12.03.1994'),
    ...label(520, 272, 'Valid until'),
    ...value(520, 306, '31.12.2028'),
    ...label(28, 348, 'Insurer'),
    ...value(28, 382, 'Demo Health Mutual'),
    ...label(520, 348, 'Emergency line'),
    ...value(520, 382, '+49 30 23125 847'),
    ...label(28, 424, 'Email'),
    ...value(28, 458, 'claims@demo-health.example'),
    ...text(REG, 16, '#B3261E', 28, 590, 'Synthetic specimen for a software demo. Not a real card.'),
    '-fill', 'none', '-stroke', '#9AAE9F', '-strokewidth', '2', '-draw', 'rectangle 1,1 998,628',
  ]);
}

mkdirSync(OUT, { recursive: true });
mkdirSync(DEVICE_TEST, { recursive: true });
const mrz = idCard();
console.log('make-specimens: MRZ\n' + mrz.join('\n'));
insuranceCard();

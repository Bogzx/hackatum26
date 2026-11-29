#!/usr/bin/env node
// Draws the two synthetic documents for "Add from photo": a SPECIMEN identity card of the made-up state Utopia
// (idcard.mjs: ICAO 9303 specimen code UTO, TD1 machine-readable zone with real check digits) and a SPECIMEN health
// insurance card. Every person, number and address is made up; the phone number is from the Bundesnetzagentur's
// block for fiction (+49 30 23125 xxx). Needs ImageMagick 7 (`magick`) and the Noto Sans fonts.
//
//   node fixtures/checkin/tools/make-specimens.mjs     writes fixtures/checkin/specimens/*.png and the same files
//                                                      into the agent's on-device test resources (rawfile/photo)
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cardArgs, td1 } from './idcard.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '..', 'specimens');
const DEVICE_TEST = join(HERE, '..', '..', '..', 'device', 'entry', 'src', 'ohosTest', 'resources', 'rawfile', 'photo');
const FONTS = '/usr/share/fonts/truetype/noto';
const REG = `${FONTS}/NotoSans-Regular.ttf`;
const BOLD = `${FONTS}/NotoSans-Bold.ttf`;

function draw(file, args) {
  execFileSync('magick', [...args, '-strip', '-depth', '8', join(OUT, file)]);
  copyFileSync(join(OUT, file), join(DEVICE_TEST, file));
  console.log(`make-specimens: wrote ${join(OUT, file)} and its copy in ${DEVICE_TEST}`);
}

const text = (font, size, fill, x, y, s) => ['-font', font, '-pointsize', String(size), '-fill', fill,
  '-annotate', `+${x}+${y}`, s];

function idCard() {
  const p = { surname: 'VOSSBERG', given: 'LIANA MAREN', birth: '12.03.1994', nationality: 'UTOPIAN',
    document: 'L7X4K2P9R', expiry: '30.08.2031', sex: 'F', address: 'Kastanienweg 14, 80331 Musterstadt' };
  draw('specimen-id.png', cardArgs(p));
  return td1(p);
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

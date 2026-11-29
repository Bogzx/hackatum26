#!/usr/bin/env node
// A Utopia SPECIMEN identity card with anyone's made-up details, for the ID-scan demo: asks for surname, given
// names, date of birth and address (or takes them as flags), draws the card with a random document number and
// expiry, and pushes it into an emulator's Download folder, where Add from photo's file picker finds it.
// The cards it pushed earlier are removed from Download first (only those: it keeps their names in .make-id.txt).
// Needs Node 22+, ImageMagick 7 (`magick`), the Noto Sans fonts, and hdc for the push.
//
//   node fixtures/checkin/tools/make-id.mjs --serial 127.0.0.1:55564
//   node fixtures/checkin/tools/make-id.mjs --surname Müller --given "Anna Lena" --birth 03.07.1988 \
//        --address "Musterstraße 12a, 10115 Musterstadt" --serial 127.0.0.1:55556 [--name my-id.png] [--out DIR]
//        [--json FILE] [--no-push] [--seed N]
//
// --json writes what the card prints (and the phone should read) as JSON: { path, file, surname, given, birth,
// nationality, document, expiry, address }; GOLDEN9_CARD=<that file> makes golden path 9 use the card.
// --seed makes the document number and expiry repeatable.
// hdc: --hdc, else $HDC, else `oniro-app hdc --path`, else the command-line tools' default path.
// Exit codes: 0 card drawn (and pushed); 2 bad input or missing tool; 3 the push failed.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { askPerson, checkPerson, drawCard, FONT_FILES, madeCards, PROMPTS, randomDocument } from './idcard.mjs';

const DOWNLOAD = '/storage/media/100/local/files/Docs/Download';
// The cards make-id pushed, one name per line; not an image, so the file picker does not list it.
const MANIFEST = `${DOWNLOAD}/.make-id.txt`;
const ERRORS = {
  empty: 'is empty',
  letters: 'may hold only Latin letters (accents and umlauts too), spaces, hyphens and apostrophes',
  too_long: 'is too long for the card',
  date: 'must be a real date DD.MM.YYYY',
  address: 'needs a house number and only letters, digits, spaces and , . / - \'',
};

function die(code, message) {
  console.error(`make-id: ${message}`);
  process.exit(code);
}

// Mulberry32: a small repeatable generator for --seed.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hdcPath(flag) {
  if (flag) return flag;
  if (process.env.HDC) return process.env.HDC;
  const viaOniro = spawnSync('oniro-app', ['hdc', '--path'], { encoding: 'utf8' });
  if (viaOniro.status === 0 && viaOniro.stdout.trim()) return viaOniro.stdout.trim();
  const fallback = join(homedir(), 'command-line-tools/sdk/default/openharmony/toolchains/hdc');
  return existsSync(fallback) ? fallback : '';
}

const { values } = parseArgs({
  options: {
    surname: { type: 'string' }, given: { type: 'string' }, birth: { type: 'string' }, address: { type: 'string' },
    serial: { type: 'string' }, name: { type: 'string', default: 'my-id.png' }, out: { type: 'string' },
    json: { type: 'string' }, 'no-push': { type: 'boolean', default: false }, seed: { type: 'string' },
    hdc: { type: 'string' },
  },
});
if (!/^[\w.-]+\.png$/.test(values.name)) die(2, '--name must be a file name ending in .png');
if (!values['no-push'] && !values.serial) die(2, 'pass --serial HOST:PORT (instance N = 127.0.0.1:$((55555+N))) or --no-push');
if (spawnSync('magick', ['-version']).status !== 0) die(2, 'ImageMagick 7 (magick) is not on PATH');
for (const f of FONT_FILES) if (!existsSync(f)) die(2, `font missing: ${f} (Debian: fonts-noto-core, fonts-noto-mono)`);

if (PROMPTS.some(([k]) => values[k] === undefined) && !(await askPerson(values, process.stdin, process.stdout))) {
  die(2, 'the input ended before all four answers');
}
const checked = checkPerson(values);
if (checked.kind === 'invalid') {
  const names = Object.fromEntries(PROMPTS);
  die(2, checked.errors.map((e) => `${names[e.field]} ${ERRORS[e.code]}`).join('; '));
}
const random = values.seed === undefined ? Math.random : seeded(Number(values.seed));
const person = { ...checked.person, ...randomDocument(random) };

const outDir = resolve(values.out ?? join(process.cwd(), 'dist', 'ids'));
mkdirSync(outDir, { recursive: true });
const file = join(outDir, values.name);
const mrz = drawCard(person, file);
console.log(`make-id: drew ${file}`);
console.log(mrz.join('\n'));
const card = { path: file, file: values.name, surname: person.surname, given: person.given, birth: person.birth,
  nationality: person.nationality, document: person.document, expiry: person.expiry, address: person.address };
if (values.json) writeFileSync(values.json, JSON.stringify(card, null, 1) + '\n');

if (!values['no-push']) {
  const hdc = hdcPath(values.hdc);
  if (!hdc) die(2, 'hdc not found: pass --hdc PATH or set HDC');
  const shell = (command) => execFileSync(hdc, ['-t', values.serial, 'shell', command], { encoding: 'utf8' });
  try {
    // The cards make-id pushed before go first (only those), so the picker shows the new card and no clutter.
    for (const old of madeCards(shell(`cat ${MANIFEST} 2>/dev/null`))) shell(`rm -f ${DOWNLOAD}/${old}`);
    const out = execFileSync(hdc, ['-t', values.serial, 'file', 'send', file, `${DOWNLOAD}/${values.name}`],
      { encoding: 'utf8' });
    if (!/finish|success/i.test(out)) die(3, `push to ${values.serial} failed: ${out.trim()}`);
    shell(`echo ${values.name} > ${MANIFEST}`);
  } catch (err) {
    die(3, `push to ${values.serial} failed: ${err.message}`);
  }
  console.log(`make-id: pushed to ${values.serial}:${DOWNLOAD}/${values.name} (Add from photo > My phone > Download)`);
}

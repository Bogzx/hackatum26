// The ID-scan demo's card generator (fixtures/checkin/tools/idcard.mjs): what a judge types becomes a card the phone
// can read, with a machine-readable zone whose check digits hold and names transliterated as ICAO 9303 writes them.
//   node --test scripts/e2e/make-id.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  addressLines, checkDigit, checkPerson, madeCards, mrzName, printedName, randomDocument, td1,
} from '../../fixtures/checkin/tools/idcard.mjs';
import { fieldResults } from '../../fixtures/checkin/tools/golden9-people.mjs';
import { idCardOf, importFailure, oomKills, parseLayout, pickerShown, specimenLeaks } from './golden.mjs';

const SPECIMEN = { surname: 'VOSSBERG', given: 'LIANA MAREN', birth: '12.03.1994', document: 'L7X4K2P9R',
  expiry: '30.08.2031', sex: 'F' };

test('the fixed specimen card keeps the zone the phone tests and goldens were cut from', () => {
  assert.deepEqual(td1(SPECIMEN), [
    'I<UTOL7X4K2P9R0<<<<<<<<<<<<<<<',
    '9403121F3108309UTO<<<<<<<<<<<6',
    'VOSSBERG<<LIANA<MAREN<<<<<<<<<',
  ]);
});

test('names in the zone are transliterated as ICAO 9303 writes them', () => {
  assert.equal(mrzName('Müller-Lüdenscheidt'), 'MUELLER<LUEDENSCHEIDT');
  assert.equal(mrzName('Groß'), 'GROSS');
  assert.equal(mrzName("O'Brien"), 'OBRIEN');
  assert.equal(mrzName('José Ángel'), 'JOSE<ANGEL');
  assert.equal(mrzName('Østergård'), 'OESTERGAARD');
  assert.equal(mrzName('Łukasz Wiśniewski'), 'LUKASZ<WISNIEWSKI');
  assert.equal(mrzName('Çelik'), 'CELIK');
});

test('a judge card has a zone whose check digits hold and a name line cut to 30 characters', () => {
  const p = { surname: 'MÜLLER-LÜDENSCHEIDT', given: 'ANNA LENA', birth: '03.07.1988', document: 'ZCX99MZ2T',
    expiry: '14.06.2036', sex: '<' };
  const [l1, l2, l3] = td1(p);
  assert.equal(l1.length, 30);
  assert.equal(l2.length, 30);
  assert.equal(l3, 'MUELLER<LUEDENSCHEIDT<<ANNA<LE');
  assert.equal(l1[14], checkDigit('ZCX99MZ2T'));
  assert.equal(l2.slice(0, 7), '8807032');
  assert.equal(l2.slice(8, 15), '3606148');
});

test('names print in capitals as a card does, with ß kept', () => {
  assert.equal(printedName('Weiß'), 'WEIß');
  assert.equal(printedName('élodie'), 'ÉLODIE');
});

test('what the judge types is checked before a card is drawn', () => {
  const ok = checkPerson({ surname: ' Weiß ', given: 'Anna  Lena', birth: '29.02.1996',
    address: 'Musterstraße 12a, 10115 Musterstadt' }, 2026);
  assert.equal(ok.kind, 'ok');
  assert.deepEqual(ok.person, { surname: 'WEIß', given: 'ANNA LENA', birth: '29.02.1996',
    address: 'Musterstraße 12a, 10115 Musterstadt', nationality: 'UTOPIAN' });
  const codes = (input) => {
    const r = checkPerson(input, 2026);
    return r.kind === 'invalid' ? r.errors.map((e) => `${e.field}:${e.code}`) : [];
  };
  const good = { surname: 'Weiß', given: 'Anna', birth: '01.01.1990', address: 'Musterstraße 12a, 10115 Musterstadt' };
  assert.deepEqual(codes({ ...good, surname: 'R2D2' }), ['surname:letters']);
  assert.deepEqual(codes({ ...good, given: '' }), ['given:empty']);
  assert.deepEqual(codes({ ...good, given: 'Maximiliane Theresia Konstanze' + ' Anna' }), ['given:too_long']);
  assert.deepEqual(codes({ ...good, surname: 'Иванов' }), ['surname:letters']);
  assert.deepEqual(codes({ ...good, birth: '31.02.1990' }), ['birth:date']);
  assert.deepEqual(codes({ ...good, birth: '1990-01-01' }), ['birth:date']);
  assert.deepEqual(codes({ ...good, birth: '01.01.2030' }), ['birth:date']);
  assert.deepEqual(codes({ ...good, address: 'Musterstraße, Musterstadt' }), ['address:address']);
  assert.deepEqual(codes({ ...good, address: 'Sehr lange Straße mit einem wirklich langen Namen 1, 12345 Ort' }),
    ['address:too_long']);
});

test('a long address goes on two card lines at its last comma that fits', () => {
  assert.deepEqual(addressLines('Kastanienweg 14, 80331 Musterstadt'), ['Kastanienweg 14, 80331 Musterstadt']);
  assert.deepEqual(addressLines('Große Musterallee 12a, 10115 Musterstadt-Mitte'),
    ['Große Musterallee 12a', '10115 Musterstadt-Mitte']);
});

test('the document number and expiry are random but repeatable from one generator', () => {
  let x = 0.1;
  const random = () => (x = (x * 7.3 + 0.17) % 1);
  const a = randomDocument(random);
  assert.match(a.document, /^[CFGHJKLMNPRTVWXYZ0-9]{9}$/);
  const [, , year] = a.expiry.split('.').map(Number);
  assert.ok(year >= 2029 && year <= 2036);
  x = 0.1;
  assert.deepEqual(randomDocument(random), a);
});

test("a judge card's document number has no 0, O or 8, which the phone reads as O, 0 or &", () => {
  let x = 0.1;
  const random = () => (x = (x * 7.3 + 0.17) % 1);
  for (let i = 0; i < 200; i++) assert.doesNotMatch(randomDocument(random).document, /[0O8]/);
});

test('golden path 9 checks the card make-id drew when GOLDEN9_CARD names its JSON, else the fixed specimen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'make-id-test-'));
  const json = join(dir, 'card.json');
  writeFileSync(json, JSON.stringify({ file: 'id-1.png', surname: 'WEIß', given: 'ANNA', birth: '01.01.1990',
    nationality: 'UTOPIAN', document: 'C4K7M2P9R', expiry: '01.02.2030', address: 'Musterstraße 12a, 10115 Musterstadt' }));
  const card = idCardOf({ GOLDEN9_CARD: json }, '/repo');
  assert.equal(card.path, join(dir, 'id-1.png'));
  assert.equal(card.file, 'id-1.png');
  assert.deepEqual(card.values, { given: 'ANNA', surname: 'WEIß', birth: '01.01.1990', nationality: 'UTOPIAN',
    document: 'C4K7M2P9R', address: 'Musterstraße 12a, 10115 Musterstadt' });
  const specimen = idCardOf({}, '/repo');
  assert.equal(specimen.path, '/repo/fixtures/checkin/specimens/specimen-id.png');
  assert.equal(specimen.values.surname, 'VOSSBERG');
});

test('the many-IDs table marks each field exact only when the review shows it letter for letter', () => {
  const card = { surname: 'WEIß', given: 'JÖRG', birth: '15.11.1975', nationality: 'UTOPIAN', document: 'C4K7M2P9R',
    address: 'Am Grünen Beispielweg 3, 04109 Beispielstadt' };
  const r = fieldResults(card, { review_name: 'JÖRG WEIB', review_birth: '15.11.1975', review_nationality: 'UTOPIAN',
    review_document: 'C4K7M2P9R', review_address: 'Am Grunen Beispielweg 3, 04109 Beispielstadt' });
  assert.deepEqual(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.exact])), { surname: false, given: true,
    birth: true, nationality: true, document: true, address: false });
  assert.equal(r.address.shown, 'Am Grunen Beispielweg 3, 04109 Beispielstadt');
});

const testdata = (name) => readFileSync(new URL(`./testdata/${name}`, import.meta.url), 'utf8');

test("a judge named Bo Li is no leak: values under 4 letters count only as whole words in the recording", () => {
  const card = { given: 'BO', surname: 'LI', birth: '17.08.1999', nationality: 'UTOPIAN', document: 'W714VVKGC',
    address: 'Musterring 100, 1010 Musterstadt' };
  const recorded = testdata('golden9-session-short-names.jsonl');
  assert.deepEqual(specimenLeaks(recorded, card),
    { given: 0, surname: 0, birth: 0, nationality: 0, document: 0, address: 0 });
  assert.deepEqual(specimenLeaks(`${recorded}\n{"text":"Guest Bo LI"}`, card),
    { given: 1, surname: 1, birth: 0, nationality: 0, document: 0, address: 0 });
  assert.equal(specimenLeaks('{"text":"Musterring 100"}', card).address, 1);
});

test('the driver sees the system file picker over the agent app, so a failed import can close it', () => {
  assert.equal(pickerShown(parseLayout(testdata('agent-file-picker.json'))), true);
  assert.equal(pickerShown(parseLayout(testdata('agent-details.json'))), false);
});

test('a failed import names what the guest kernel killed for memory during it, so a sweep says why it failed', () => {
  const dmesg = testdata('dmesg-oom.txt');
  assert.deepEqual(oomKills(dmesg, 990).map((k) => k.name), ['ohos.sceneboard', 'actsdataability', 'cker/filePicker']);
  assert.deepEqual(oomKills(dmesg, 995).map((k) => k.name), ['actsdataability', 'cker/filePicker']);
  const text = importFailure('picker: Download', oomKills(dmesg, 990));
  assert.match(text, /^picker: Download/);
  assert.match(text, /out of memory/);
  for (const name of ['ohos.sceneboard', 'actsdataability', 'cker/filePicker']) assert.ok(text.includes(name), name);
  assert.equal(importFailure('picker: Download', oomKills(dmesg, 2000)), 'picker: Download');
});

test('a card word inside another word is no leak: LENA in "bundle name", SAMPLE in an app called ohos.samples', () => {
  const recorded = testdata('golden9-session-word-parts.jsonl');
  const card = { given: 'ANNA LENA', surname: 'MÜLLER-LÜDENSCHEIDT', birth: '03.07.1988', nationality: 'UTOPIAN',
    document: 'ZCX99MZ2T', address: 'Sample Harbour Road 41b, 9120 Sampletown' };
  assert.deepEqual(specimenLeaks(recorded, card),
    { given: 0, surname: 0, birth: 0, nationality: 0, document: 0, address: 0 });
  assert.equal(specimenLeaks(`${recorded}\n{"text":"Lena"}`, card).given, 1);
  assert.equal(specimenLeaks('{"text":"ANNALENA"}', card).given, 1);
  assert.equal(specimenLeaks('{"text":"sample harbour"}', card).address, 2);
  assert.equal(specimenLeaks('{"text":"03071988"}', card).birth, 1);
  assert.equal(specimenLeaks('{"text":"bundle name"}', { ...card, given: 'LENA' }).given, 0);
});

// A judge types the four answers at a terminal, or a stage script pipes them in: both must reach the card.
const ASK = `import { askPerson } from ${JSON.stringify(new URL('../../fixtures/checkin/tools/idcard.mjs', import.meta.url).href)};
const values = {};
await askPerson(values, process.stdin, process.stdout);
console.log('\\nANSWERS ' + JSON.stringify(values));`;
const ANSWERS = 'Weiß\nJörg\n15.11.1975\nMusterstraße 12a, 10115 Musterstadt\n';
const WANT = { surname: 'Weiß', given: 'Jörg', birth: '15.11.1975', address: 'Musterstraße 12a, 10115 Musterstadt' };
const answers = (out) => JSON.parse(/ANSWERS (.*)/.exec(out)?.[1] ?? 'null');

test('make-id takes all four answers piped into it, not only the first', () => {
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', ASK], { input: ANSWERS, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(answers(run.stdout), WANT);
});

test('make-id takes the four answers typed at a terminal', () => {
  const dir = mkdtempSync(join(tmpdir(), 'make-id-tty-'));
  const script = join(dir, 'ask.mjs');
  writeFileSync(script, ASK);
  const run = spawnSync('script', ['-qec', `${process.execPath} ${script}`, '/dev/null'],
    { input: ANSWERS, encoding: 'utf8', timeout: 20_000 });
  assert.equal(run.status, 0, `${run.stdout}${run.stderr}`);
  assert.deepEqual(answers(run.stdout.replace(/\r/g, '')), WANT);
  assert.match(run.stdout, /Surname: .*\n?.*Given names: /s);
});

test('make-id clears only the cards it pushed before from the Download folder, never a path or another file', () => {
  assert.deepEqual(madeCards('my-id.png\nid-3.png\n'), ['my-id.png', 'id-3.png']);
  assert.deepEqual(madeCards('../secret.png\nphoto.jpg\n/etc/x.png\n\nmy id.png\nok.png'), ['ok.png']);
  assert.deepEqual(madeCards(''), []);
});

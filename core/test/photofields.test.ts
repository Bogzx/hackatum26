// "Add from photo": the owner photographs a document and the phone turns its text into fields to save. The lines are
// the synthetic specimens (fixtures/checkin/specimens) as the phone reads them (device PhotoText on the emulator:
// PP-OCRv4 det in tiles + PP-OCRv6 rec), and as another PP-OCR reader reads them (*.host.json: RapidOCR on the
// host), which drops the spaces of bold print ("LIANAMAREN", "Documentnumber") and reads the zone's X as a
// multiplication sign.
import { describe, expect, it } from 'vitest';
import { checkDigit, PhotoField, photoFields, PhotoFieldsRead } from '../src/photofields';
import { ImageTextLine } from '../src/result';
import idLines from './fixtures/photo-specimen-id.json';
import insuranceLines from './fixtures/photo-specimen-insurance.json';
import idHostLines from './fixtures/photo-specimen-id.host.json';
import insuranceHostLines from './fixtures/photo-specimen-insurance.host.json';
import person2Lines from './fixtures/photo-person-2.json';
import person4Lines from './fixtures/photo-person-4.json';
import person6Lines from './fixtures/photo-person-6.json';
import person12Lines from './fixtures/photo-person-12.json';
import person5Lines from './fixtures/photo-person-5.json';
import vision03Lines from './fixtures/photo-vision-03.json';
import vision04Lines from './fixtures/photo-vision-04.json';
import vision08Lines from './fixtures/photo-vision-08.json';
import vision13Lines from './fixtures/photo-vision-13.json';
import vision15Lines from './fixtures/photo-vision-15.json';
import vision21Lines from './fixtures/photo-vision-21.json';

function read(lines: ImageTextLine[]): PhotoFieldsRead {
  const r = photoFields(lines);
  expect(r.kind).toBe('ok');
  return r as PhotoFieldsRead;
}

// Label, value, whether the zone confirmed it, whether the zone contradicts it.
function names(r: PhotoFieldsRead): (string | boolean)[][] {
  return r.fields.filter((f) => f.label === 'Surname' || f.label === 'Given names')
    .map((f) => [f.label, f.value, f.checked, f.disputed]);
}

function pairs(fields: PhotoField[]): string[][] {
  return fields.map((f) => [f.label, f.value, f.type]);
}

describe('fields from a photo', () => {
  it('an ID card gives each printed label its value, typed; the zone confirms number, dates and names', () => {
    const r = read(idLines as ImageTextLine[]);
    expect(pairs(r.fields)).toEqual([
      ['Surname', 'VOSSBERG', 'TEXT'],
      ['Given names', 'LIANA MAREN', 'NAME'],
      ['Date of birth', '12.03.1994', 'DATE'],
      ['Nationality', 'UTOPIAN', 'TEXT'],
      ['Document number', 'L7X4K2P9R', 'TEXT'],
      ['Date of expiry', '30.08.2031', 'DATE'],
      ['Address', 'Kastanienweg 14, 80331 Musterstadt', 'ADDRESS'],
    ]);
    expect(r.mrz).toBe('valid');
    expect(r.fields.filter((f) => f.checked).map((f) => f.label)).toEqual(
      ['Surname', 'Given names', 'Date of birth', 'Document number', 'Date of expiry']);
  });

  it('a reader that drops spaces and misreads the zone\'s X still gets the fields, names spaced again by the zone', () => {
    const r = read(idHostLines as ImageTextLine[]);
    expect(idHostLines.some((l) => l.text === 'LIANAMAREN')).toBe(true);
    expect(r.mrz).toBe('valid');
    expect(pairs(r.fields).map((p) => p.slice(0, 2))).toEqual([
      ['Surname', 'VOSSBERG'],
      ['Given names', 'LIANA MAREN'],
      ['Date of birth', '12.03.1994'],
      ['Nationality', 'UTOPIAN'],
      ['Documentnumber', 'L7X4K2P9R'],
      ['Date of expiry', '30.08.2031'],
      ['Address', 'Kastanienweg 14, 80331 Musterstadt'],
    ]);
    const insurance = read(insuranceHostLines as ImageTextLine[]);
    expect(insurance.fields.map((f) => f.label)).toEqual(['Member', 'Member ID', 'Policy number', 'Date of birth',
      'Valid until', 'Insurer', 'Emergency line', 'Email']);
  });

  it('the title, the notice and the empty photo box are not taken as fields but reported as unused', () => {
    const r = read(idLines as ImageTextLine[]);
    expect(r.leftover).toContain('SPECIMEN');
    expect(r.leftover.some((t) => t.startsWith('Synthetic specimen'))).toBe(true);
    expect(r.fields.map((f) => f.value)).not.toContain('SPECIMEN');
  });

  it('a different document goes through the same code: phone, email and plain numbers by their labels', () => {
    const r = read(insuranceLines as ImageTextLine[]);
    expect(pairs(r.fields)).toEqual([
      ['Member', 'Liana Maren Vossberg', 'TEXT'],
      ['Member ID', 'K883-417-2209', 'TEXT'],
      ['Policy number', 'HP-5520-0931', 'TEXT'],
      ['Date of birth', '12.03.1994', 'DATE'],
      ['Valid until', '31.12.2028', 'DATE'],
      ['Insurer', 'Demo Health Mutual', 'TEXT'],
      ['Emergency line', '+49 30 23125 847', 'PHONE'],
      ['Email', 'claims@demo-health.example', 'EMAIL'],
    ]);
    expect(r.mrz).toBe('none');
    expect(r.fields.every((f) => !f.checked)).toBe(true);
  });

  it('a misread zone confirms nothing, and the fields are still read from their labels', () => {
    const lines = (idLines as ImageTextLine[]).map((l) =>
      l.text.startsWith('I<UT') ? { text: l.text.replace('L7X4K2P9R', 'L7X4K2P8R'), bounds: l.bounds } : l);
    const r = read(lines);
    expect(r.mrz).toBe('invalid');
    expect(r.fields.every((f) => !f.checked)).toBe(true);
    expect(r.fields.find((f) => f.label === 'Document number')?.value).toBe('L7X4K2P9R');
  });

  it('"Label: value" on one line is a field; a clock time or a sentence is not', () => {
    const lines: ImageTextLine[] = [
      { text: 'Policy number: 4471-22', bounds: [10, 10, 300, 40] },
      { text: 'Open 10:30 to 18:00', bounds: [10, 60, 300, 90] },
      { text: 'Call us if anything is unclear: we help.', bounds: [10, 110, 400, 140] },
    ];
    const r = read(lines);
    expect(pairs(r.fields)).toEqual([['Policy number', '4471-22', 'TEXT']]);
    expect(r.leftover).toHaveLength(2);
  });

  it('a photo with no label and value says so instead of guessing', () => {
    const r = photoFields([{ text: 'Happy birthday!', bounds: [0, 0, 200, 30] }]);
    expect(r).toEqual({ kind: 'not_found', leftover: ['Happy birthday!'] });
  });

  it('computes ICAO 9303 check digits as the specimen in Doc 9303 part 5 prints them', () => {
    expect(checkDigit('D23145890')).toBe('7');
    expect(checkDigit('740812')).toBe('2');
    expect(checkDigit('120415')).toBe('9');
  });

// Made-up judge cards (fixtures/checkin/tools/make-id.mjs, people.json) as the phone read them on the emulator:
// its recognizer reads the zone's '<' as '^' or 'Λ', '0' as 'O', and may add a letter.
describe('a machine-readable zone the phone misread', () => {
  it("a zone read with '∧' for '<' is a zone too", () => {
    const r = read(person4Lines as ImageTextLine[]);
    expect(r.mrz).toBe('valid');
    expect(r.fields.find((f) => f.label === 'Date of birth')?.checked).toBe(true);
  });

  it("a zone read with '^' and 'Λ' for '<' still confirms the card and gives a run-together name its space back", () => {
    const r = read(person12Lines as ImageTextLine[]);
    expect(r.mrz).toBe('valid');
    expect(pairs(r.fields).map((p) => p.slice(0, 2))).toEqual([
      ['Surname', 'VAN DER BERG'],
      ['Given names', 'PIETER JAN'],
      ['Date of birth', '23.10.1964'],
      ['Nationality', 'UTOPIAN'],
      ['Document number', 'MGY8JC10X'],
      ['Date of expiry', '26.01.2034'],
      ['Address', 'Nepgracht 263-1, 1016 GV Voorbeeldstad'],
    ]);
    expect(read(person2Lines as ImageTextLine[]).mrz).toBe('valid');
  });

  it('a document number printed with O for 0 is taken from the zone, whose check digit holds once an added letter is dropped', () => {
    const r = read(person6Lines as ImageTextLine[]);
    expect(person6Lines.some((l) => l.text === 'XCOKXFC79')).toBe(true);
    expect(r.mrz).toBe('valid');
    const doc = r.fields.find((f) => f.label === 'Document number');
    expect([doc?.value, doc?.checked]).toEqual(['XC0KXFC79', true]);
  });
});
});

// photo-vision-*.json: made-up cards in the same layout read by the phone on the emulator (vision's 30-card run,
// .agents/reports/vision-v2.md); each zone holds the names as ICAO 9303 transliterates them.
describe('names checked against a valid machine-readable zone', () => {
  it('a surname read with B for ß gets its ß back from the zone and is confirmed', () => {
    const straub = read(vision21Lines as ImageTextLine[]);
    expect(straub.mrz).toBe('valid');
    expect(names(straub)).toEqual([['Surname', 'STRAUß', true, false], ['Given names', 'GRETA', true, false]]);
    expect(names(read(person2Lines as ImageTextLine[]))).toEqual([
      ['Surname', 'WEIß', true, false],
      ['Given names', 'JÖRG', true, false],
    ]);
  });

  it('umlauts and hyphens are confirmed after transliteration; a name the zone cuts to one letter is not', () => {
    const r = read(vision03Lines as ImageTextLine[]);
    expect(r.mrz).toBe('valid');
    // The zone ends with KLAUS<D: one letter says nothing about DIETER.
    expect(names(r)).toEqual([
      ['Surname', 'SCHÄFER-LÜDENSCHEID', true, false],
      ['Given names', 'KLAUS-DIETER', false, false],
    ]);
  });

  it('a given name the full zone cuts short is confirmed by the letters the zone keeps', () => {
    const r = read(vision15Lines as ImageTextLine[]);
    expect(r.mrz).toBe('valid');
    expect(names(r)).toEqual([
      ['Surname', 'WOJCIECHOWSKA-KRAWCZYK', true, false],
      ['Given names', 'MAŁGORZATA', true, false],
    ]);
  });

  it('a name the zone spells differently is not confirmed but disputed, so the owner looks at it', () => {
    const r = read(vision13Lines as ImageTextLine[]);
    expect(r.mrz).toBe('valid');
    expect(names(r)).toEqual([['Surname', 'OSTERGAARD', false, true], ['Given names', 'MADS', true, false]]);
  });

  it('a name read without its Ø or Å is not confirmed but disputed: the zone writes Ö and Ø both as OE', () => {
    const r = read(person5Lines as ImageTextLine[]);
    expect(r.mrz).toBe('valid');
    expect(names(r)).toEqual([['Surname', 'OSTERGARD', false, true], ['Given names', 'SOREN', false, true]]);
  });

  it('a name is confirmed when the phone read an O of the zone as 0, since a zone name holds no digits', () => {
    const r = read(vision04Lines as ImageTextLine[]);
    expect(r.mrz).toBe('valid');
    expect(names(r)).toEqual([['Surname', 'DUBOIS', true, false], ['Given names', 'ÉLODIE', true, false]]);
  });

  it('a document number read with & for 8 is taken from the zone', () => {
    const r = read(vision08Lines as ImageTextLine[]);
    const doc = r.fields.find((f) => f.label === 'Document number');
    expect([doc?.value, doc?.checked]).toEqual(['P8P39VRFP', true]);
  });
});

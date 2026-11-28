// "Add from photo": the owner photographs a document and the phone turns its text into fields to save. The lines are
// the synthetic specimens (fixtures/checkin/specimens) as a PP-OCR reader returns them (RapidOCR, PP-OCRv4 det):
// bold print loses its spaces ("LIANAMAREN", "Documentnumber") and the zone's X comes back as a multiplication sign.
import { describe, expect, it } from 'vitest';
import { checkDigit, PhotoField, photoFields, PhotoFieldsRead } from '../src/photofields';
import { ImageTextLine } from '../src/result';
import idLines from './fixtures/photo-specimen-id.json';
import insuranceLines from './fixtures/photo-specimen-insurance.json';

function read(lines: ImageTextLine[]): PhotoFieldsRead {
  const r = photoFields(lines);
  expect(r.kind).toBe('ok');
  return r as PhotoFieldsRead;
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
      ['Documentnumber', 'L7X4K2P9R', 'TEXT'],
      ['Date of expiry', '30.08.2031', 'DATE'],
      ['Address', 'Kastanienweg 14, 80331 Musterstadt', 'ADDRESS'],
    ]);
    expect(r.mrz).toBe('valid');
    expect(r.fields.filter((f) => f.checked).map((f) => f.label)).toEqual(
      ['Surname', 'Given names', 'Date of birth', 'Documentnumber', 'Date of expiry']);
  });

  it('names whose spaces the OCR dropped get them back from the zone', () => {
    const r = read(idLines as ImageTextLine[]);
    expect(idLines.some((l) => l.text === 'LIANAMAREN')).toBe(true);
    expect(r.fields.find((f) => f.label === 'Given names')?.value).toBe('LIANA MAREN');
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
      ['Insurer', 'DemoHealthMutual', 'TEXT'],
      ['Emergency line', '+493055501847', 'PHONE'],
      ['Email', 'claims@demo-health.example', 'EMAIL'],
    ]);
    expect(r.mrz).toBe('none');
    expect(r.fields.every((f) => !f.checked)).toBe(true);
  });

  it('a misread zone confirms nothing, and the fields are still read from their labels', () => {
    const lines = (idLines as ImageTextLine[]).map((l) =>
      l.text.startsWith('I<UT') ? { text: l.text.replace('L7\u00d74K2P9R', 'L7X4K2P8R'), bounds: l.bounds } : l);
    const r = read(lines);
    expect(r.mrz).toBe('invalid');
    expect(r.fields.every((f) => !f.checked)).toBe(true);
    expect(r.fields.find((f) => f.label === 'Documentnumber')?.value).toBe('L7X4K2P9R');
    expect(r.fields.find((f) => f.label === 'Given names')?.value).toBe('LIANAMAREN');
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
});

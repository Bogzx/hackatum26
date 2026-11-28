import { describe, expect, it } from 'vitest';
import { findSpans, isValidIban, luhnValid } from '../src/rules/index';

function found(text: string): string[] {
  return findSpans(text).map((s) => s.type + ':' + s.value);
}

describe('IBAN rule (mod-97 and country length) on real formats', () => {
  it('accepts the registry example IBANs for DE, PL, GB and FR, grouped or compact', () => {
    expect(isValidIban('DE89 3704 0044 0532 0130 00')).toBe(true);
    expect(isValidIban('DE89370400440532013000')).toBe(true);
    expect(isValidIban('PL61 1090 1014 0000 0712 1981 2874')).toBe(true);
    expect(isValidIban('GB29 NWBK 6016 1331 9268 19')).toBe(true);
    expect(isValidIban('FR14 2004 1010 0505 0001 3M02 606')).toBe(true);
    expect(isValidIban('de89 3704 0044 0532 0130 00')).toBe(true);
  });

  it('rejects a wrong checksum, a wrong length and an unknown country', () => {
    expect(isValidIban('DE89 3704 0044 0532 0130 01')).toBe(false);
    expect(isValidIban('DE89 3704 0044 0532 0130 0')).toBe(false);
    expect(isValidIban('XX89 3704 0044 0532 0130 00')).toBe(false);
  });

  it('finds an IBAN inside a chat message and stops at its country length', () => {
    expect(found('Please send it to DE89 3704 0044 0532 0130 00 by Friday')).toEqual([
      'IBAN:DE89 3704 0044 0532 0130 00',
    ]);
    expect(found('Konto: PL61109010140000071219812874.')).toEqual(['IBAN:PL61109010140000071219812874']);
  });

  it('an IBAN with a typo (bad checksum or a digit missing) is still one IBAN, so no field but an IBAN field takes it', () => {
    expect(found('send to DE89 3704 0044 0532 0130 01 please')).toEqual(['IBAN:DE89 3704 0044 0532 0130 01']);
    expect(found('send to DE89 3704 0044 0532 0130 0 Thanks')).toEqual(['IBAN:DE89 3704 0044 0532 0130 0']);
    expect(found('Konto PL61109010140000071219812875.')).toEqual(['IBAN:PL61109010140000071219812875']);
    expect(found('IBAN: DE89 3704 0044 0532 0130 01')).toEqual(['IBAN:DE89 3704 0044 0532 0130 01']);
    expect(found('PL61109010140000071219812875')).toEqual(['IBAN:PL61109010140000071219812875']);
    expect(found('DE89 3704 0044 0532 0130 01 ABCD')).toEqual(['IBAN:DE89 3704 0044 0532 0130 01']);
  });

  it('an IBAN-shaped code with a lower-case or unknown country prefix is not taken for an IBAN', () => {
    expect(found('de89 3704 0044 0532 0130 01').map((t) => t.split(':')[0])).not.toContain('IBAN');
    expect(found('XX89 3704 0044 0532 0130 01').map((t) => t.split(':')[0])).not.toContain('IBAN');
    expect(found('XX89 3704 0044 0532 0130 01').length).toBeGreaterThan(0);
  });
});

describe('card rule (Luhn)', () => {
  it('finds a grouped Visa test number and rejects a Luhn failure', () => {
    expect(luhnValid('4111111111111111')).toBe(true);
    expect(luhnValid('4111111111111112')).toBe(false);
    expect(found('card 4111 1111 1111 1111 exp')).toEqual(['CARD:4111 1111 1111 1111']);
  });

  it('a phone number whose digits pass Luhn stays a phone number: an international prefix or phone grouping', () => {
    expect(found('+49 151 2345 0004')).toEqual(['PHONE:+49 151 2345 0004']);
    expect(found('call +4915123450004 now')).toEqual(['PHONE:+4915123450004']);
    expect(found('0049 151 2345 0004')).toEqual(['PHONE:0049 151 2345 0004']);
    expect(found('49 151 2345 0004')[0]).not.toMatch(/^CARD:/);
  });

  it('card numbers stay cards: compact, in groups of four, and Amex 4-6-5', () => {
    expect(found('4111111111111111')).toEqual(['CARD:4111111111111111']);
    expect(found('4111-1111-1111-1111')).toEqual(['CARD:4111-1111-1111-1111']);
    expect(found('Visa 4012 8888 8888 1881, exp 12/29')[0]).toBe('CARD:4012 8888 8888 1881');
    expect(found('Amex 3782 822463 10005')).toEqual(['CARD:3782 822463 10005']);
  });
});

describe('email, URL, phone, date, amount and digit rules', () => {
  it('email and URL', () => {
    expect(found('mail anna.k+rent@example-mail.pl now')).toEqual(['EMAIL:anna.k+rent@example-mail.pl']);
    expect(found('see https://pay.example.com/inv?id=7.')).toEqual(['URL:https://pay.example.com/inv?id=7']);
    expect(found('or www.example.de')).toEqual(['URL:www.example.de']);
  });

  it('phones in E.164 and local DE, PL, FR formats', () => {
    expect(found('call +48 600 123 456')).toEqual(['PHONE:+48 600 123 456']);
    expect(found('call +4915123456789')).toEqual(['PHONE:+4915123456789']);
    expect(found('Tel. 030 12345678')).toEqual(['PHONE:030 12345678']);
    expect(found('Tel. (030) 1234567')).toEqual(['PHONE:(030) 1234567']);
    expect(found('tel 600-123-456')).toEqual(['PHONE:600-123-456']);
    expect(found('tél 01 23 45 67 89')).toEqual(['PHONE:01 23 45 67 89']);
  });

  it('dates', () => {
    expect(found('due 2026-12-01')).toEqual(['DATE:2026-12-01']);
    expect(found('bis 01.12.2026')).toEqual(['DATE:01.12.2026']);
    expect(found('do 1 grudnia 2026')).toEqual(['DATE:1 grudnia 2026']);
    expect(found('by 1 December 2026')).toEqual(['DATE:1 December 2026']);
    // A clock time is no date (the masker keeps it readable: overmasking.test.ts "clock times").
    expect(found('27.11. 22:14').filter((f) => f.startsWith('DATE'))).toEqual(['DATE:27.11.']);
    expect(found('at 7:05:30').filter((f) => f.startsWith('DATE'))).toEqual([]);
  });

  it('money amounts with a currency, in EU and UK notation', () => {
    expect(found('rent is 850,00 EUR')).toEqual(['AMOUNT:850,00 EUR']);
    expect(found('rent is €1,250.50')).toEqual(['AMOUNT:€1,250.50']);
    expect(found('czynsz 2 300,00 zł')).toEqual(['AMOUNT:2 300,00 zł']);
    expect(found('Miete 1.250 €')).toEqual(['AMOUNT:1.250 €']);
  });

  it('any other digit run', () => {
    expect(found('invoice 2026/117 flat 4')).toEqual(['NUM:2026', 'NUM:117', 'NUM:4']);
  });
});

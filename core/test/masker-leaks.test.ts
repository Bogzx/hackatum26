// Adversarial corpus: private values in the shapes real phone screens show them. All values are synthetic
// (made up for this test; checksums are valid where the format has one), never real people's data.

import { describe, expect, it } from 'vitest';
import { defaultWords, maskTask, maskText } from '../src/masker';
import { Origin, Vault } from '../src/vault';

const origin: Origin = { app: 'org.example.any', node: 1, fieldKind: 'unknown' };

// [shape, [the line a screen shows, the private values in it]]
const CORPUS: [string, [string, string[]][]][] = [
  ['IBANs', [
    ['IBAN: DE89 3704 0044 0532 0130 00', ['DE89 3704 0044 0532 0130 00']],
    ['to DE89370400440532013000 please', ['DE89370400440532013000']],
    ['iban de89 3704 0044 0532 0130 00', ['de89 3704 0044 0532 0130 00']],
    ['PL61 1090 1014 0000 0712 1981 2874', ['PL61 1090 1014 0000 0712 1981 2874']],
    ['GB29 NWBK 6016 1331 9268 19 is mine', ['GB29 NWBK 6016 1331 9268 19']],
    ['FR1420041010050500013M02606', ['FR1420041010050500013M02606']],
    ['NL91ABNA0417164300', ['NL91ABNA0417164300']],
    ['gb29nwbk60161331926819', ['gb29nwbk60161331926819']],
    ['AT61 1904 3002 3457 3201', ['AT61 1904 3002 3457 3201']],
  ]],
  ['cards', [
    ['Card 4111 1111 1111 1111 exp 12/27 CVV 123', ['4111 1111 1111 1111', '12/27']],
    ['5500-0000-0000-0004', ['5500-0000-0000-0004']],
    ['Amex 3782 822463 10005', ['3782 822463 10005']],
    ['card ending ••••1111', ['1111']],
  ]],
  ['phones', [
    ['Call me: +49 (0) 30 1234567', ['+49 (0) 30 1234567']],
    ['Tel. 030/123 456 78', ['030/123 456 78']],
    ['+48 600-123-456', ['+48 600-123-456']],
    ['tel 0048 600 123 456', ['0048 600 123 456']],
    ['UK: 07700 900123 or +44 7700 900123', ['07700 900123', '7700 900123']],
    ['US (415) 555-0132', ['(415) 555-0132']],
    ['call 415.555.0132', ['415.555.0132']],
    ['+1-415-555-0132', ['+1-415-555-0132']],
    ['0171 2345678', ['0171 2345678']],
    ['+33 6 12 34 56 78', ['+33 6 12 34 56 78']],
  ]],
  ['emails', [
    ['write to anna.k+bank@mail.example.co.uk', ['anna.k+bank@mail.example.co.uk']],
    ['From: Jan.Kowalski@firma-xyz.pl', ['Jan.Kowalski@firma-xyz.pl']],
    ['reply to j_doe99@sub.example.org.', ['j_doe99@sub.example.org']],
  ]],
  ['addresses', [
    ['Lindenstraße 42a, 80331 München', ['Lindenstraße', '42a', '80331']],
    ['ul. Marszałkowska 107/12, 00-110 Warszawa', ['Marszałkowska', '107/12', '00-110']],
    ['221B Baker Street, London NW1 6XE', ['221B', 'Baker', 'NW1 6XE']],
    ['1600 Amphitheatre Pkwy, Mountain View, CA 94043', ['1600', 'Amphitheatre', '94043']],
  ]],
  ['cities in an address', [
    ['Lindenstraße 42a, 80331 München', ['München']],
    ['ul. Marszałkowska 107/12, 00-110 Warszawa', ['Warszawa']],
    ['Torstraße 1, 10119 Berlin', ['Berlin']],
    ['Floriańska 3, 31-019 Kraków', ['Kraków']],
    ['Mariahilfer Str. 5, 1060 Wien', ['Wien']],
    ['Jungfernstieg 7, 20354 Hamburg', ['Hamburg']],
    ['10 Downing St, London SW1A 2AA', ['London']],
    ['Rue de Rivoli 99, 75001 Paris', ['Paris']],
    ['ul. Piotrkowska 12, 90-001 Łódź', ['Łódź']],
    ['Domplatz 1, 48143 Münster', ['Münster']],
  ]],
  ['dates and times', [
    ['Geburtstag 03.07.1988', ['03.07.1988']],
    ['born 7 March 1988', ['7 March 1988']],
    // Clock times stay readable (owner, 2026-11-28); the dates next to them do not.
    ['am 3. Juli 1988 um 14:30 Uhr', ['3. Juli 1988']],
    ['on 07/03/1988 at 2:30 pm', ['07/03/1988']],
    ['1988-07-03T14:30', ['1988-07-03']],
    ['March 7, 1988', ['March 7, 1988']],
  ]],
  ['amounts', [
    ['Saldo: 12.345,67 €', ['12.345,67']],
    ['balance $1,234,567.89', ['1,234,567.89']],
    ['EUR 2 500,00', ['2 500,00']],
    ['zapłać 1 250,50 zł', ['1 250,50']],
    ['£ 99.99 due', ['99.99']],
    ['−1.250,00 EUR', ['1.250,00']],
    ['CHF 1\'250.00', ['1\'250.00']],
  ]],
  ['names', [
    ['Jürgen Müller-Lüdenscheidt', ['Jürgen', 'Müller-Lüdenscheidt']],
    ['Zoë Ångström', ['Zoë', 'Ångström']],
    ['Łukasz Żółkiewski', ['Łukasz', 'Żółkiewski']],
    ['Dmitri: Привет, это Дмитрий Иванов', ['Dmitri', 'Дмитрий', 'Иванов']],
    ['Γιώργος Παπαδόπουλος', ['Γιώργος', 'Παπαδόπουλος']],
    ['محمد العلي', ['محمد', 'العلي']],
    ['王小明 发来消息', ['王小明']],
    ['田中太郎さん', ['田中太郎']],
    ['김민준', ['김민준']],
    ['Siobhán O\'Sullivan', ['Siobhán', 'O\'Sullivan']],
  ]],
  ['URLs, tokens, codes', [
    ['Reset: https://bank.example.com/reset?token=Zx81Qp0LmA&uid=88213', ['Zx81Qp0LmA', '88213']],
    ['https://example.com/u/AnnaK/photos', ['AnnaK']],
    ['example.com/invite/QWERTYAB', ['QWERTYAB']],
    ['Your code is 482913', ['482913']],
    ['G-482913 is your verification code', ['482913']],
    ['Ihr Code: 48 29 13', ['48 29 13']],
    ['OTP 4829-1365', ['4829-1365']],
    ['Kod BLIK: 731 904', ['731 904']],
    ['PIN ①②③④', ['①②③④']],
    ['passcode a7Kp9Q', ['a7Kp9Q']],
    ['Order #A1B2C3D4 shipped', ['A1B2C3D4']],
    ['Tracking 1Z999AA10123456784', ['1Z999AA10123456784']],
    ['PESEL 44051401359', ['44051401359']],
    ['Steuer-ID 12 345 678 901', ['12 345 678 901']],
    ['SSN 078-05-1120', ['078-05-1120']],
    ['IP 192.168.13.37', ['192.168.13.37']],
    ['plate M-AB 1234', ['1234']],
  ]],
  ['tokens that mix letters and digits: their letter part can be a common word', [
    ['Your temporary password is Summer2024', ['Summer2024']],
    ['WiFi key: sunset42river', ['sunset42river']],
    ['Voucher HELLO-WORLD-77', ['WORLD-77']],
    ['code: river7dawn', ['river7dawn']],
  ]],
  ['invisible characters inside a word must not split it into common fragments', [
    ['Ros\u00ade\u200bmary Will\u200bough\u200bby', ['Ros\u00ade\u200bmary', 'Will\u200bough\u200bby']],
  ]],
  ['more date shapes', [
    ['Mar 7th, 2026', ['Mar 7th, 2026']],
    ['7th March 1988', ['7th March 1988']],
    ['Tue, 07 Mar 2026 14:30', ['07 Mar 2026']],
  ]],
  ['more shapes', [
    ['IBAN DE89-3704-0044-0532-0130-00', ['DE89-3704-0044-0532-0130-00']],
    ['card 4111.1111.1111.1111', ['4111.1111.1111.1111']],
    ['code ４８２９１３', ['４８２９１３']],
    ['رمز ٤٨٢٩١٣', ['٤٨٢٩١٣']],
    ['Dear D’Angelo', ['D’Angelo']],
  ]],
  ['secrets in the query or fragment of a bare URL', [
    ['Open example.com?token=correct', ['example.com?token=correct']],
    ['see example.org#access=river now', ['example.org#access=river']],
    ['link shop.example.de/pay?code=summer&user=field', ['shop.example.de/pay?code=summer&user=field']],
  ]],
  ['a full name made of words a bank screen also uses', [
    ['Pay Bill Hall now', ['Bill Hall']],
  ]],
  ['words split by directional format controls', [
    ['Summer\u200efield', ['Summer\u200efield']],
    ['Summer\u200ffield', ['Summer\u200ffield']],
    ['Summer\u202afield', ['Summer\u202afield']],
    ['Summer\u202efield', ['Summer\u202efield']],
    ['Summer\u2066field', ['Summer\u2066field']],
    ['River\u2069bank', ['River\u2069bank']],
  ]],
];

// Known limit: these names are also common words in the allow-list, so they pass in clear (docs/KNOWN.md).
const KNOWN_LIMIT: [string, string[]][] = [
  ['Will is here', ['Will']],
  ['from Faith and Hope', ['Faith', 'Hope']],
];

// Private substrings of length >= 4 that appear in the masked text.
function leaks(line: string, values: string[]): string[] {
  const out = maskText(line, new Vault(), defaultWords(), origin);
  const found: string[] = [];
  for (const v of values) {
    const rest = line.replace(v, ' '); // the same letters in a common word elsewhere on the line are no leak
    for (let i = 0; i + 4 <= v.length; i++) {
      for (let j = v.length; j >= i + 4; j--) {
        const sub = v.substring(i, j);
        if (out.indexOf(sub) >= 0 && rest.indexOf(sub) < 0) {
          found.push(sub + '  <=  ' + out);
          j = 0;
          i = v.length;
        }
      }
    }
    if (v.length < 4 && new RegExp('(^|[^<A-Z_0-9])' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^>0-9])').test(out)) {
      found.push(v + '  <=  ' + out);
    }
  }
  return found;
}

describe('masker leak hunt', () => {
  for (const [shape, lines] of CORPUS) {
    it('no part of a private value survives masking: ' + shape, () => {
      const all: string[] = [];
      for (const [line, values] of lines) {
        all.push(...leaks(line, values));
      }
      expect(all).toEqual([]);
    });
  }

  it('the known limit is exactly the common words listed, nothing else of those lines leaks', () => {
    for (const [line, values] of KNOWN_LIMIT) {
      const out = maskText(line, new Vault(), defaultWords(), origin);
      for (const v of values) {
        expect(out).toContain(v);
      }
    }
  });

  it('the task leaks none of them either: URL queries, names made of UI words, directional controls', () => {
    const lines: [string, string[]][] = [
      ['Open example.com?token=correct', ['correct']],
      ['Pay Bill Hall now', ['Bill', 'Hall']],
      ['send it to Summer\u2066field', ['Summer', 'field']],
    ];
    for (const [line, values] of lines) {
      const out = maskTask(line, new Vault(), defaultWords());
      for (const v of values) {
        expect(out).not.toContain(v);
      }
    }
  });
});

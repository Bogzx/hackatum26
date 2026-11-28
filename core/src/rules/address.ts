// Street addresses in running text, as one value: the street with its house number ("Landsberger Str. 12",
// "Lindenstraße 12", "27 Orchard Way", "ul. Długa 5/3"), so the phone types it into one location or street field.
// The post code and city after it stay values of their own: forms ask for them in fields of their own.
// A street needs its house number: "the street 12 times" or "Chapter 12" is no address.

import { isLetter, matchAll, Span, span } from './span';

const UPPER = 'A-ZÀ-ÖØ-ÞĄĆĘŁŃŚŹŻ';
const LOWER = 'a-zß-öø-ÿąćęłńóśźż';
const CAP = '[' + UPPER + '][' + LOWER + ']+';
// A capitalised word that ends in a street word, hyphens allowed ("Lindenstraße", "Hauptstr.", "Karl-Marx-Allee").
const COMPOUND = '[' + UPPER + '][' + LOWER + ']*(?:-[' + UPPER + ']?[' + LOWER + ']*)*-?(?:straße|strasse|str\\.|weg|platz|allee|gasse|damm|ufer|Straße|' +
  'Strasse|Weg|Platz|Allee|Gasse|Damm|Ufer)';
const STREET_WORD = '(?:Str\\.|Straße|Strasse|Street|St\\.|Road|Rd\\.|Avenue|Ave\\.|Lane|Way|Weg|Platz|Allee|Gasse)';
const HOUSE = '[0-9]{1,4}(?: ?[a-zA-Z](?![' + UPPER + LOWER + ']))?(?:/[0-9]{1,4})?';
const END = '(?![0-9' + UPPER + LOWER + '])';

const STREET_FIRST = '(?:' + COMPOUND + '|' + CAP + ' ' + STREET_WORD + ') ' + HOUSE +
  END;
const NUMBER_FIRST = '[0-9]{1,4}[a-zA-Z]? (?:' + CAP + ' ){1,2}(?:Street|St\\.|Road|Rd\\.|Avenue|Ave\\.|' +
  'Lane|Way|Drive|Close|Court|Place|Square|Terrace|Crescent)' + END;
const POLISH = '(?:ul|al|pl|os)\\. ' + CAP + '(?: ' + CAP + ')? ' + HOUSE + END;

export function findAddresses(text: string): Span[] {
  const out: Span[] = [];
  for (const source of [STREET_FIRST, NUMBER_FIRST, POLISH]) {
    const m = matchAll(source, 'g', text);
    for (let k = 0; k < m.length; k += 2) {
      const before = m[k] > 0 ? text.charCodeAt(m[k] - 1) : 32;
      if (!isLetter(before) && !(before >= 48 && before <= 57)) {
        out.push(span(m[k], m[k + 1], 'ADDRESS', text));
      }
    }
  }
  return out;
}

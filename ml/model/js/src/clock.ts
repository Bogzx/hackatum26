// The scorer view "excluding clock-time-only DATE spans": core leaves clock times readable by design, so a gold
// DATE value that is nothing but a time is not a leak of the system under test. Labels are untouched. The rule is
// py/relabel.py's: TIME mirrors core's clock-time pattern plus AM/PM; day words and joiners left over are no date.

const TIME = /\b[0-2]?[0-9]:[0-5][0-9](?::[0-5][0-9])?\b(?:\s?(?:[AaPp]\.?[Mm]\.?)(?!\w))?/g;

const NOT_A_DATE = [
  'today', 'yesterday', 'tomorrow', 'tonight', 'now', 'heute', 'gestern', 'morgen', 'jetzt', 'dziś', 'dzisiaj',
  'wczoraj', 'jutro', 'teraz',
  'at', 'um', 'o', 'godz', 'gegen', 'ab', 'from', 'von', 'bis', 'to', 'until',
];

export function clockOnly(value: string): boolean {
  const rest = value.replace(TIME, ' ');
  if (rest === value) {
    return false;
  }
  return rest.toLowerCase().split(/[^\p{L}\p{N}]+/u).every((w) => w.length === 0 || NOT_A_DATE.includes(w));
}

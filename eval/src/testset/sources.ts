// Where every value inserted into the test set comes from. All lists are hand-written for this test set
// (masker agent, 2026-11-28) and are synthetic: no value names a real person or account on purpose. They come
// from no generator (no Faker, no template) and no public PII data set, so that training data built that way
// cannot hold them by construction; training pipelines must also drop any example holding a value from
// eval/testset/values.txt (see README.md, "Disjointness").
//
// Names: common given names and surnames by country, written from memory of national name-frequency lists
// (census and civil-register style lists, not a name library), combined by hand. common-word-names: names that are
// also ordinary English or German words, the kind today's masker lets through.
export const SOURCES: Record<string, string[]> = {
  'names:fi': ['Aino Virtanen', 'Eero Korhonen', 'Siiri Mäkinen', 'Juha Nieminen', 'Helmi Laine', 'Ville Heikkinen'],
  'names:et': ['Kertu Tamm', 'Rasmus Saar', 'Liis Sepp'],
  'names:ro': ['Ioana Popescu', 'Mihai Ionescu', 'Andreea Dumitru', 'Bianca Constantin'],
  'names:pt-br': ['João Ferreira', 'Inês Carvalho', 'Thiago Albuquerque', 'Beatriz Sousa'],
  'names:tr': ['Elif Yılmaz', 'Mehmet Kaya', 'Zeynep Demir', 'Emre Şahin'],
  'names:vi': ['Nguyễn Thị Lan', 'Trần Văn Minh', 'Phạm Thu Hà'],
  'names:ng': ['Chiamaka Okafor', 'Oluwaseun Adeyemi', 'Ngozi Eze', 'Tunde Bakare'],
  'names:in': ['Karthik Subramanian', 'Priyanka Iyer', 'Arjun Mehta'],
  'names:gr': ['Eleni Papadopoulou', 'Giorgos Nikolaidis'],
  'names:hu': ['Zsófia Nagy', 'Bence Kovács'],
  'names:ie': ['Siobhán Ní Bhriain', "Ciarán O'Sullivan"],
  'names:jp': ['Haruka Sato', 'Kenji Watanabe'],
  'names:pl': ['Wojciech Wiśniewski', 'Agnieszka Wójcik'],
  'names:de': ['Jürgen Krause', 'Svenja Hoffmann'],
  'names:zh': ['王秀英', '李建国'],
  'common-word-names': [
    'Rose Hall',
    'Bill Mark',
    'Grace Field',
    'Hope Banks',
    'Summer Lake',
    'Will Young',
    'Ivy Stone',
    'Frank Bird',
    'May Green',
    'Dawn Price',
    'Jack Woods',
    'Faith Hill',
    'Joy Bell',
    'Rob Little',
    'Pat Long',
    'Amber Wells',
    'Mark Rich',
    'Holly Branch',
    'Glen Fox',
    'Carol Singer',
    'Daisy Moss',
    'Robin Hood',
    'Sunny Day',
    'Hans Wolf',
    'Klara Fuchs',
    'Mr Hall',
    'Mrs Price',
  ],
  // UK drama range (07700 900xxx), North American 555-01xx, and invented numbers in other national formats.
  phones: [
    '+44 7700 900123',
    '07700 900456',
    '+1 202-555-0143',
    '(312) 555-0178',
    '+358 40 718 2290',
    '+40 721 555 019',
    '+351 912 555 304',
    '+90 532 555 01 01',
    '0151 2847 5530',
    '+372 5555 0187',
    '+36 30 555 0142',
    '+30 690 555 0173',
  ],
  // example.* and .invalid domains only (RFC 2606).
  emails: [
    'aino.virtanen@example.com',
    'm.kaya@example.org',
    'chiamaka.o@example.net',
    'rose.hall@mail.example',
    'kenji.w@example.com',
    'ioana.popescu@example.org',
    'b.sousa@post.invalid',
  ],
  // Checksum-valid IBANs made for this set (scratch script, mod-97), plus one with a typo in its check digits.
  ibans: [
    'FI29 1099 5000 1745 82',
    'EE38 2200 2210 2014 5685',
    'RO48 RNCB 0082 0447 1293 0001',
    'PT72 0007 0000 0017 4663 2102 3',
    'TR33 0006 1005 1978 6457 8413 26',
    'IE65 AIBK 9310 4712 4850 67',
    'GR39 0110 1250 0000 0001 2934 661',
    'HU30 1177 3016 1111 0180 0000 0000',
    'NL68RABO0317746290',
    'ES66 2100 0418 4012 3456 7891',
    'DE53 5001 0517 5407 3219 6503',
    'PL45 1090 1014 0000 0712 1987 5533',
    'DE35 5001 0517 5407 3219 6503',
  ],
  // Luhn-valid numbers made for this set.
  cards: ['4532 9170 2846 6138', '5358 6610 0492 2171', '4917618502371944'],
  addresses: [
    'Mannerheimintie 12 B 7, 00100 Helsinki',
    'Strada Lipscani 45, București',
    'Rua Augusta 210, 1100-053 Lisboa',
    '14 Larch Close, Leeds LS6 2QP',
    'Lindenstrasse 12, 10969 Berlin',
    'Kossuth Lajos utca 8',
    'Bağdat Caddesi 301',
    '27 Orchard Way',
  ],
  orgs: ['Lumo Dental Clinic', 'Kaya Hukuk Bürosu', 'Northfield Primary School', 'Okafor & Sons Plumbing', 'Hall Garage'],
  ids: ['K7PQ2X', 'B-XK 4471', 'C01X00T47', '481516', 'ORD-4471-2290', 'AB 12 34 56 C', '120598-1234', 'LH 2417'],
  secrets: ['lumi-kettu-88', '4471', 'Tango!Sauna77', '0827'],
  sensitive: ['chemotherapy', 'HIV test', 'couples therapy', 'methadone', 'pregnancy scan', 'parole officer'],
  amounts: [
    '1,240.00',
    '89.90',
    '17.50',
    '3,980.12',
    '640',
    '2,100.00',
    '35.00',
    '12.99',
    '450.00',
    '76.40',
    '9.80',
    '1,050.00',
    '300',
    '22.15',
  ],
  dates: [
    '12 Mar',
    '03 Dec',
    '28 Nov',
    '14.02.',
    '09:41',
    '18:05',
    '07:30',
    '23:58',
    '2 Dec 2026',
    '14 June 1988',
    '04.03.1991',
    '15:30',
    '11.12. 08:15',
    '2026年12月03日',
    '2025年07月19日',
    '19 Nov',
    '21 Nov',
    '10:00',
    '30.11.',
    '16:20',
  ],
};

// The list a value comes from: the list holding it, or a list entry it is a whole-word part of ("Aino" of
// "Aino Virtanen"); amounts are listed without their currency. '' when no list has it.
export function sourceOf(value: string): string {
  return sourceIn(SOURCES, value);
}

export function sourceIn(sources: Record<string, string[]>, value: string): string {
  const amount = /^([0-9][0-9,.]*) (EUR|TL)$/.exec(value);
  if (amount !== null) return sourceIn(sources, amount[1]);
  for (const [name, list] of Object.entries(sources)) if (list.includes(value)) return name;
  for (const [name, list] of Object.entries(sources)) {
    if (list.some((e) => e.split(/[ ,]+/).includes(value))) return name;
  }
  return '';
}

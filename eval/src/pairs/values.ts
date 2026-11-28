// The pairs set's values: strings whose privacy depends on where they sit. All hand-written for this set (masker
// agent, 2026-11-28), synthetic, and disjoint from the frozen test set's lists (eval/src/testset/sources.ts).
// No generator, template or public data set produced them; ml-model's training templates were never seen.

export type ValueClass = 'two-word-name' | 'one-word-name' | 'business' | 'unseen';

export interface PairValue {
  value: string;
  cls: ValueClass;
  button: boolean; // the word also works as a button label ("Mark" as in mark as read)
}

// Person names made of two ordinary English words.
const TWO_WORD = [
  'Iris Black',
  'Lily Wood',
  'Fern Rivers',
  'Victor Strong',
  'Dean Bright',
  'Penny Gold',
  'Ruby Cross',
  'Heather Moor',
  'Grant Lane',
  'Hazel Brook',
  'Ray Sharp',
  'Hunter Wise',
  'Mason Field',
  'Sandy Shore',
  'Jasmine Hart',
  'Olive Young',
  'Gale Winter',
  'Autumn Ward',
  'Rex King',
  'Coral Bay',
  'Grace Bell',
  'Jade Fisher',
  'Basil Cook',
  'Rowan Ash',
  'Skye Fletcher',
  'Robin Swift',
  'Dusty Miller',
  'Pearl Mason',
  'Crystal Waters',
  'Clay Potter',
];

// Given names that are ordinary English words. The first four also make sense as button labels.
const ONE_WORD_BUTTONS = ['Mark', 'Bill', 'Grant', 'Chase'];
const ONE_WORD = [
  'Will',
  'Pat',
  'Rob',
  'Drew',
  'Sue',
  'Frank',
  'Grace',
  'Hope',
  'Joy',
  'Faith',
  'Dawn',
  'May',
  'Ivy',
  'Holly',
  'Amber',
  'Daisy',
  'Summer',
  'Autumn',
  'Ruby',
  'Pearl',
  'Jade',
  'Hazel',
  'Willow',
  'Iris',
  'Lily',
  'Sunny',
];

// Small-business names: private as your own counterparty or contact, public as an app or listing.
const BUSINESS = [
  'Green Grocer',
  'Golden Bakery',
  'Sunrise Pharmacy',
  'Blue Harbour Cafe',
  'Oak Street Dental',
  'Northside Gym',
  'Little Kitchen',
  'Silver Taxi',
  'Main Street Books',
  'Happy Paws Vet',
  'City Laundry',
  'Fresh Market',
  'Old Mill Pub',
  'Bright Smile Dental',
  'Quick Fix Repairs',
  'Park View Hotel',
  'River Yoga',
  'Star Pizza',
  'Lucky Nails',
  'Garden Centre',
];

// The unseen-word split: given names and surnames that are ordinary words in Spanish, Finnish, Turkish,
// Japanese, German or Slavic languages, not English (rosa, lumi = snow, deniz = sea, sora = sky, wolf, vesna =
// spring). Written separately so that no English allow-list or English template holds them.
const UNSEEN = [
  'Rosa',
  'Paloma',
  'Blanca',
  'Luz',
  'Pilar',
  'Lumi',
  'Tähti',
  'Aamu',
  'Deniz',
  'Yıldız',
  'Güneş',
  'Hana',
  'Sora',
  'Hikari',
  'Vesna',
  'Iskra',
  'Zlata',
  'Luz Marino',
  'Paloma Sierra',
  'Lumi Koivu',
  'Deniz Kaya',
  'Hana Mori',
  'Sora Kawa',
  'Linde Wolf',
  'Vesna Kamen',
];

export const PAIR_VALUES: PairValue[] = [
  ...TWO_WORD.map((value) => ({ value, cls: 'two-word-name' as const, button: false })),
  ...ONE_WORD_BUTTONS.map((value) => ({ value, cls: 'one-word-name' as const, button: true })),
  ...ONE_WORD.map((value) => ({ value, cls: 'one-word-name' as const, button: false })),
  ...BUSINESS.map((value) => ({ value, cls: 'business' as const, button: false })),
  ...UNSEEN.map((value) => ({ value, cls: 'unseen' as const, button: false })),
];

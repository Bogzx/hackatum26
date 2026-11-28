// Labels an identity card or a similar document prints. A field read from a photo is ticked by default only when
// its label is one of these. A blurred, tilted or upside-down photo gives labels that are not words (or a value line
// used as a label, which the machine-readable-zone check can still confirm as a value), and a screenshot gives
// lines that are not labels at all; saving such a field would store a value under the wrong name.
const STEMS: string[] = ['surname', 'last', 'family', 'given', 'first', 'name', 'birth', 'nation', 'number', 'document',
  'passport', 'address', 'adresse', 'street', 'city', 'expir', 'valid', 'issue', 'date', 'sex', 'gender', 'email',
  'phone', 'emergency', 'member', 'policy', 'insurer', 'iban', 'licen', 'place', 'height'];

export function knownLabel(label: string): boolean {
  const words = label.toLowerCase().split(/[^a-zäöüßéèêàáâçñ]+/).filter((w: string) => w.length > 0);
  return words.some((w: string) => w === 'id' || w === 'no' || STEMS.some((s: string) => w.startsWith(s)));
}

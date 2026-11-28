// The people lexicon for any labelled set, built from that set's own screens with no hand input: the names the
// phone would hold as contacts or chat partners. A gold NAME counts as known on its screen when it sits in a
// standalone name label (a contact's title, a chat's title, a list row): a read-only node of at most four words
// with no lower-case word or digit outside parentheses ("Sky Bishop", "Mr Haddad", "Ingrid (neighbour)"), and no
// label naming it (a value under "Deliver to" is a form's value, not a people list's entry). A name inside a
// sentence, or typed into a field, is not known. Gold labels say only which words are a name, as the
// contacts store knows its entries are people; the layout says which names the phone knows.
import { isInputNode, nearestLabel } from '../../../core/src/fieldkind';
import { defaultWords } from '../../../core/src/masker';
import type { TestSet } from '../testset/load';
import type { TestNode } from '../testset/types';

const MAX_LABEL_WORDS = 4;

function isNameLabel(n: TestNode, excluded: boolean): boolean {
  if (excluded || n.context.role.toLowerCase() === 'button') return false;
  const outside = n.text.replace(/\([^)]*\)/g, ' ');
  const words = outside.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0 || words.length > MAX_LABEL_WORDS) return false;
  return words.every((w) => !/\p{N}/u.test(w) && w.charAt(0) !== w.charAt(0).toLowerCase());
}

// A label that names a value next to it: at most four words, no digit, at least one lower-case word ("Deliver
// to"); not a time, a message preview, an avatar's initials or another name above it in a list.
function isFieldLabel(label: string): boolean {
  const words = label.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0 || words.length > MAX_LABEL_WORDS || /\p{N}/u.test(label)) return false;
  return words.some((w) => w.charAt(0) === w.charAt(0).toLowerCase());
}

// An entry that is one common word ("Mobile", "Landlord") reads as chrome, so a shipped lexicon drops it
// (B9, eval/b9-people cc197e1).
export function guarded(entries: string[]): string[] {
  const words = defaultWords();
  return entries.filter((e) => {
    const parts = e.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 0);
    return !(parts.length === 1 && words.has(parts[0]));
  });
}

// Per screen: the guarded names of its standalone name labels.
export function autoLexicon(set: TestSet): Map<string, string[]> {
  const excluded = new Set<string>();
  for (const s of set.screens) {
    for (const r of s.raw.nodes) {
      if (isInputNode(r) || isFieldLabel(nearestLabel(r, s.raw))) excluded.add(`${s.screen}:${r.id}`);
    }
  }
  const out = new Map<string, string[]>();
  for (const n of set.nodes) {
    if (!isNameLabel(n, excluded.has(`${n.screen}:${n.node}`))) continue;
    const list = out.get(n.screen) ?? [];
    for (const g of n.spans) if (g.type === 'NAME' && list.indexOf(g.value) < 0) list.push(g.value);
    out.set(n.screen, list);
  }
  for (const [k, v] of out) out.set(k, guarded(v));
  return out;
}

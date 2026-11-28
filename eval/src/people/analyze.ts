// B9, development-only measurement: how many of the floor's leaks would a local lexicon of the people the phone
// already knows (contacts, chat partners) catch, and what it costs in harmless words and time. The lexicon goes
// through core's existing owner-secret path (Vault.setOwnerSecrets -> ownerSpans), so this measures the code that
// would ship, not a model of it. Reads realdev, or any folder in the same format (devhard); never the test sets.
import { defaultWords, maskScreen } from '../../../core/src/masker';
import type { OwnerSecret, RawScreen } from '../../../core/src/result';
import { Vault } from '../../../core/src/vault';
import { alignMasked } from '../testset/floor';
import { loadTestSet, type TestSet } from '../testset/load';
import { type Hidden, scoreNodes, type Score } from '../testset/score';
import type { TestNode } from '../testset/types';

// Where the phone could know a named value from, by the screen it was cut from and its node there.
// contact: the stock Contacts app shows it as a saved contact (contact.queryContacts holds it).
// partner: a chat's title or a chat-list row: the person the user talks to (a saved contact on most phones, and a
//          name the accessibility extension sees in the messaging app's list).
// owner:   the owner's own name (device name, the shop's delivery name): the owner vault's job today.
// Everything else (a third party named inside a message or note, a name being typed into a new contact) is
// something the phone does not know yet.
export type Source = 'contact' | 'partner' | 'owner';

export const SOURCES: Record<string, Source> = {
  'contact-1:17': 'contact',
  'contact-2:17': 'contact',
  'contact-3:17': 'contact',
  'chat-thread-1:3': 'partner',
  'chat-thread-2:3': 'partner',
  'chat-short-1:3': 'partner',
  'chat-short-2:3': 'partner',
  'chat-list:11': 'partner',
  'chat-list:16': 'partner',
  'chat-list:21': 'partner',
  'settings-about:20': 'owner',
  'shop-review-1:15': 'owner',
  'shop-review-2:15': 'owner',
  'shop-done-1:3': 'owner',
  'shop-done-2:3': 'owner',
};

// "chat-list~v07" -> "chat-list": devhard's variants share the base screen's node ids.
export function baseScreen(screen: string): string {
  const cut = screen.indexOf('~');
  return cut < 0 ? screen : screen.slice(0, cut);
}

export function sourceOf(n: TestNode): Source | undefined {
  return SOURCES[baseScreen(n.screen) + ':' + n.node];
}

// What the lexicon holds for a source node: the person's name without title or relation ("Greta Wolff" of
// "Dr Greta Wolff", "Ingrid" of "Ingrid (neighbour)"), as @ohos.contact's Name keeps givenName and familyName
// apart from namePrefix. The gold span is that name. Taking the whole display text instead hides the harmless
// "Dr", "Mr", "neighbour", "sister" (measured: 4 extra harmless words on realdev).
export function entriesOf(n: TestNode): string[] {
  return n.spans.filter((g) => g.type === 'NAME' || g.type === 'ORG').map((g) => g.value);
}

// The lexicon each screen's phone holds, for the given sources: the entries of that screen's own source nodes
// (each realdev screen, and each devhard variant, is its own phone).
export function screenLexicons(set: TestSet, sources: Source[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const n of set.nodes) {
    const s = sourceOf(n);
    if (s === undefined || sources.indexOf(s) < 0) continue;
    const list = out.get(n.screen) ?? [];
    for (const e of entriesOf(n)) if (list.indexOf(e) < 0) list.push(e);
    out.set(n.screen, list);
  }
  return out;
}

// The guard a shipped lexicon needs: an entry that is one common word ("Mobile", "Home", "Landlord") reads as
// chrome, so it is dropped. Multi-word names of common words ("Sky Bishop") are kept: that is the whole point.
export function guarded(entries: string[]): string[] {
  const words = defaultWords();
  return entries.filter((e) => {
    const parts = e.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 0);
    return !(parts.length === 1 && words.has(parts[0]));
  });
}

// Which characters of each node the masker hides when the vault holds `names` as owner secrets of kind name.
export function hiddenWith(raw: RawScreen, names: string[]): Map<number, boolean[]> {
  const vault = new Vault();
  const secrets: OwnerSecret[] = names.map((v) => ({ kind: 'name', value: v }));
  vault.setOwnerSecrets(secrets);
  const masked = maskScreen(raw, vault, defaultWords());
  const out = new Map<number, boolean[]>();
  const value = (handle: string): string => {
    const hit = vault.lookup(handle);
    return hit.kind === 'ok' ? hit.entry.value : '';
  };
  for (let i = 0; i < raw.nodes.length; i++) {
    const a = alignMasked(raw.nodes[i].text, masked.nodes[i].text, value);
    if (a.kind !== 'ok') throw new Error(`misaligned: ${raw.app} node ${raw.nodes[i].id}`);
    out.set(raw.nodes[i].id, a.hidden);
  }
  return out;
}

// The floor's score with each screen's vault holding `lexicon(screen)`.
export function scoreWith(set: TestSet, lexicon: (screen: string) => string[]): Score {
  const byId = new Map<string, boolean[]>();
  for (const s of set.screens) {
    const hidden = hiddenWith(s.raw, lexicon(s.screen));
    for (const n of set.nodes) if (n.screen === s.screen) byId.set(n.id, hidden.get(n.node) ?? []);
  }
  const h: Hidden = (n) => byId.get(n.id) ?? new Array<boolean>(n.text.length).fill(false);
  return scoreNodes(set.nodes, h);
}

export interface Row {
  system: string;
  leaked: number;
  values: number;
  harmlessHidden: number;
  harmless: number;
  leaks: string[];
}

function row(system: string, s: Score): Row {
  return {
    system,
    leaked: s.leaked,
    values: s.values,
    harmlessHidden: s.harmlessHidden,
    harmless: s.harmless,
    leaks: s.leaks.map((l) => `${l.type} "${l.value}" (${l.id})`),
  };
}

// Single-word names people save in a phone book that are also screen words. A stress list for the guard, not a
// claim about any one user's contacts.
export const CHROME_LIKE_CONTACTS = ['Mom', 'Dad', 'Home', 'Work', 'Office', 'Mobile', 'Landlord', 'Plumber',
  'Doctor', 'Bank', 'Pharmacy', 'Taxi', 'Pizza', 'Emergency', 'Voicemail', 'Messages', 'Contacts', 'Default'];

export interface Study {
  rows: Row[];
  // The floor's leaks, by where the phone could know them from.
  leakSources: Record<string, number>;
}

export function study(set: TestSet): Study {
  const floor = scoreWith(set, () => []);
  const tier = (sources: Source[], guard: boolean) => {
    const lex = screenLexicons(set, sources);
    return (screen: string) => (guard ? guarded(lex.get(screen) ?? []) : lex.get(screen) ?? []);
  };
  // Every partner and contact name of the whole set on every screen: a phone book of hundreds of common-word
  // names, plus the chrome-like single words, to see what a big lexicon hides that it should not.
  const all = [...new Set([...screenLexicons(set, ['contact', 'partner']).values()].flat())];
  const big = [...all, ...CHROME_LIKE_CONTACTS];
  const rows = [
    row('floor', floor),
    row('+ contacts', scoreWith(set, tier(['contact'], true))),
    row('+ contacts + chat partners', scoreWith(set, tier(['contact', 'partner'], true))),
    row('+ contacts + partners + owner vault', scoreWith(set, tier(['contact', 'partner', 'owner'], true))),
    row(`stress: ${all.length} names + ${CHROME_LIKE_CONTACTS.length} chrome-like, every screen, no guard`,
      scoreWith(set, () => big)),
    row(`stress: same, guarded`, scoreWith(set, () => guarded(big))),
  ];
  const byId = new Map(set.nodes.map((n) => [n.id, n]));
  const leakSources: Record<string, number> = {};
  for (const l of floor.leaks) {
    const n = byId.get(l.id);
    const s = n === undefined ? undefined : sourceOf(n);
    const unknown = n === undefined ? 'unknown' : `unknown: ${baseScreen(n.screen)}`;
    const key = l.type !== 'NAME' && l.type !== 'ORG' ? `${l.type} (not a person)` : s ?? unknown;
    leakSources[key] = (leakSources[key] ?? 0) + 1;
  }
  return { rows, leakSources };
}

export function load(dir: string): TestSet {
  return loadTestSet(dir);
}

import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import {
  CHROME_LIKE_CONTACTS, entriesOf, guarded, hiddenWith, load, screenLexicons, SOURCES, sourceOf,
} from '../src/people/analyze';
import { words } from '../src/testset/score';
import type { TestNode } from '../src/testset/types';

const set = load(join(import.meta.dirname, '..', 'realdev'));

function node(id: string): TestNode {
  const n = set.nodes.find((x) => x.id === id);
  if (n === undefined) throw new Error(`no node ${id}`);
  return n;
}

function hiddenOn(id: string, names: string[]): boolean[] {
  const n = node(id);
  const screen = set.screens.find((s) => s.screen === n.screen);
  if (screen === undefined) throw new Error(`no screen ${n.screen}`);
  return hiddenWith(screen.raw, names).get(n.node) ?? [];
}

function nameHidden(id: string, names: string[]): boolean {
  const n = node(id);
  const h = hiddenOn(id, names);
  return n.spans.filter((g) => g.type === 'NAME').every((g) => h.slice(g.start, g.end).every(Boolean));
}

// Harmless words (outside gold spans) the masker hides on a screen with `names` in the vault.
function harmlessHidden(screen: string, names: string[]): string[] {
  const raw = set.screens.find((s) => s.screen === screen)?.raw;
  if (raw === undefined) throw new Error(`no screen ${screen}`);
  const hidden = hiddenWith(raw, names);
  const out: string[] = [];
  for (const n of set.nodes.filter((x) => x.screen === screen)) {
    const h = hidden.get(n.node) ?? [];
    for (const [a, b] of words(n.text)) {
      if (!n.spans.some((g) => a < g.end && b > g.start) && h.slice(a, b).some(Boolean)) out.push(`${n.id}:${a}`);
    }
  }
  return out;
}

describe('a lexicon of the people the phone knows', () => {
  it('hides a saved contact whose name is two common words on the contact screen', () => {
    const lex = screenLexicons(set, ['contact']).get('contact-2') ?? [];
    expect(lex).toContain('Sky Bishop');
    expect(nameHidden('contact-2:17', lex)).toBe(true);
  });

  it('hides a chat partner in the thread title and where a message names them', () => {
    const lex = screenLexicons(set, ['partner']).get('chat-thread-2') ?? [];
    expect(nameHidden('chat-thread-2:3', lex)).toBe(true);
    expect(nameHidden('chat-thread-2:10', lex)).toBe(true);
  });

  it('keeps the title and relation out of an entry, so "Dr" and "(neighbour)" stay readable', () => {
    expect(entriesOf(node('chat-short-2:3'))).toEqual(['Greta Wolff']);
    expect(entriesOf(node('chat-short-1:3'))).toEqual(['Ingrid']);
    expect(harmlessHidden('chat-short-2', entriesOf(node('chat-short-2:3'))))
      .toEqual(harmlessHidden('chat-short-2', []));
  });

  it('drops a contact saved as one common word, which would hide that word as a button or label', () => {
    expect(guarded(['Mobile', 'Landlord', 'Sky Bishop', 'Ingrid'])).toEqual(['Sky Bishop', 'Ingrid']);
    expect(harmlessHidden('contact-1', CHROME_LIKE_CONTACTS).length)
      .toBeGreaterThan(harmlessHidden('contact-1', []).length);
    expect(harmlessHidden('contact-1', guarded(CHROME_LIKE_CONTACTS))).toEqual(harmlessHidden('contact-1', []));
  });

  it('hides no harmless word the floor shows when every contact and partner of realdev is on every screen', () => {
    const all = guarded([...new Set([...screenLexicons(set, ['contact', 'partner']).values()].flat())]);
    for (const s of set.screens) expect(harmlessHidden(s.screen, all)).toEqual(harmlessHidden(s.screen, []));
  });

  it('does not credit the lexicon with a name the user is typing into a new contact', () => {
    expect(sourceOf(node('contact-new-2:32'))).toBeUndefined();
    expect(screenLexicons(set, ['contact', 'partner', 'owner']).get('contact-new-2')).toBeUndefined();
  });

  it('names in its source table only realdev nodes that hold a name', () => {
    for (const id of Object.keys(SOURCES)) {
      expect(node(id).spans.some((g) => g.type === 'NAME' || g.type === 'ORG'), id).toBe(true);
    }
  });
});

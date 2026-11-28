// Name memory: what is taken from a screen (strong slots only), how the list is kept, and what a remembered name
// masks on a later screen.
import { describe, expect, it } from 'vitest';
import { defaultWords, maskScreenWith, maskText } from '../src/masker';
import { capturedNames, MAX_NAMES, mergeNames } from '../src/memory';
import { candidateKeys, controlLabels, encodeCandidate, screenCandidates, VOCAB } from '../src/pii-encode';
import { RawNode, RawScreen } from '../src/result';
import { Origin, Vault } from '../src/vault';
import golden from './fixtures/pii-encode-memory.json';
import contactsFormFilled from './fixtures/contacts-form-filled.json';
import { Dump, loadDump } from './support/dump';

const words = defaultWords();
const origin: Origin = { app: 'org.example.chat', node: 3, fieldKind: 'unknown' };

// The stock Contacts form cut from the emulator, its Name field holding `name`.
function formWithName(name: string): RawScreen {
  const raw = loadDump(contactsFormFilled as Dump).screen;
  return { ...raw, nodes: raw.nodes.map((n: RawNode) => (n.hint === 'Name' ? { ...n, text: name } : n)) };
}

function textScreen(nodes: [string, string, string[]][]): RawScreen {
  const out: RawNode[] = [{ id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 360, 720], flags: [], parent: -1 }];
  nodes.forEach(([role, text, flags], i) =>
    out.push({ id: i + 1, role, text, hint: '', bounds: [0, 40 * i + 40, 360, 40 * i + 80], flags, parent: 0 }));
  return { kind: 'ok', app: 'org.example.chat', nodes: out };
}

describe('what the phone remembers from a screen', () => {
  it('the name in a contact form\'s Name field, whole, so it can be masked wherever it shows later', () => {
    expect(capturedNames(formWithName('Marek Zielinski'), words)).toEqual(['Marek Zielinski']);
    expect(capturedNames(formWithName('Will Young'), words)).toEqual(['Will Young']);
  });

  it('a single word only when it is on no word list, so "Will" in a name field does not mask the word will', () => {
    expect(capturedNames(formWithName('Zielinski'), words)).toEqual(['Zielinski']);
    expect(capturedNames(formWithName('Will'), words)).toEqual([]);
  });

  it('never a placeholder, a UI phrase or a value that is not a name: nothing over-masks from a form', () => {
    for (const t of ['Name', 'New contact', '+49 171 3920017', 'anna@example.com', 'a b c d e']) {
      expect(capturedNames(formWithName(t), words)).toEqual([]);
    }
  });

  it('never from plain text or a list row: a name-like word in a chat line is not a name slot', () => {
    expect(capturedNames(textScreen([['Text', 'Will Young says hi', []], ['Text', 'Will Young', ['clickable']]]), words))
      .toEqual([]);
  });
});

describe('the list of remembered names', () => {
  it('adds a name once whatever its letter case, so the list does not fill with copies', () => {
    expect(mergeNames(['Will Young'], ['WILL YOUNG', 'Marek Zielinski'], MAX_NAMES)).toEqual(['Will Young', 'Marek Zielinski']);
  });

  it('keeps the newest names when it is full: the oldest go first', () => {
    const full = Array.from({ length: MAX_NAMES }, (_, i) => 'Name' + i);
    const next = mergeNames(full, ['Will Young'], MAX_NAMES);
    expect(next.length).toBe(MAX_NAMES);
    expect(next[0]).toBe('Name1');
    expect(next[MAX_NAMES - 1]).toBe('Will Young');
  });
});

describe('a remembered name on a later screen', () => {
  const remembering = words.withRemembered(['Will Young', 'Zielinski']);

  it('is masked whole in a chat line, in any letter case, where the rules alone let part of it through', () => {
    expect(maskText('Will Young says hi', new Vault(), words, origin)).toContain('Will');
    for (const t of ['Will Young says hi', 'ask WILL YOUNG', 'from will young.']) {
      const out = maskText(t, new Vault(), remembering, origin);
      expect(out).not.toMatch(/will|young/i);
    }
  });

  it('only as whole words: a longer word that starts like the name stays as the rules leave it', () => {
    expect(maskText('Willy Youngster', new Vault(), remembering, origin)).toBe(maskText('Willy Youngster', new Vault(), words, origin));
  });

  it('is not masked in a control label, so a button keeps its text', () => {
    const raw = textScreen([['Button', 'Will Young', ['clickable']], ['Text', 'Will Young says hi', []]]);
    const out = maskScreenWith(raw, new Vault(), remembering, new Map(), controlLabels(raw)).nodes.map((n) => n.text);
    expect(out[1]).toBe(maskText('Will Young', new Vault(), words, origin));
    expect(out[2]).toMatch(/^<TEXT_\d+> says hi$/);
  });

  it('does not split a value a rule already masks: a web address with the name in it stays one handle', () => {
    expect(maskText('see https://zielinski.example.com', new Vault(), remembering, origin)).toMatch(/^see <URL_\d+>$/);
  });

  it('wins over an app label that contains it: memory only adds masking', () => {
    const both = words.withLabels(['Will Young Radio']).withRemembered(['Will Young']);
    expect(maskText('Open Will Young Radio', new Vault(), words.withLabels(['Will Young Radio']), origin)).toBe('Open Will Young Radio');
    expect(maskText('Open Will Young Radio', new Vault(), both, origin)).toMatch(/^Open <TEXT_\d+> Radio$/);
  });
});

describe('the detector input for a remembered name', () => {
  it('a word of a remembered name carries the m:name key, so the model can learn that the phone knows it', () => {
    const raw = textScreen([['Text', golden.nodeText, []]]);
    const c = screenCandidates(raw, words.withRemembered(golden.remembered))[0];
    const k = candidateKeys(c, words);
    expect(k.kind === 'ok' && k.keys).toEqual(golden.keys);
    const e = encodeCandidate(c, words, VOCAB);
    expect(e.kind === 'ok' && e.ids).toEqual(golden.ids);
    const plain = candidateKeys(screenCandidates(raw, words)[0], words);
    expect(plain.kind === 'ok' && plain.keys.indexOf('m:name')).toBe(-1);
  });
});

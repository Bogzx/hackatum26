import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { hiddenSet, hiddenWith, load, ruleSpans, type Rule } from '../src/fieldread/analyze';
import { scoreNodes } from '../src/testset/score';
import type { RawNode, RawScreen } from '../../core/src/result';
import { autoLexicon } from '../src/fieldread/people';
import { scoreRows } from '../src/fieldread/prereg';

const set = load(join(import.meta.dirname, '..', 'realdev'));

function screen(id: string): RawScreen {
  const s = set.screens.find((x) => x.screen === id);
  if (s === undefined) throw new Error(`no screen ${id}`);
  return s.raw;
}

function rawNode(id: string, node: number): RawNode {
  const n = screen(id).nodes.find((x) => x.id === node);
  if (n === undefined) throw new Error(`no node ${id}:${node}`);
  return n;
}

function covered(text: string, spans: number[]): string[] {
  const out: string[] = [];
  for (let k = 0; k + 1 < spans.length; k += 2) out.push(text.slice(spans[k], spans[k + 1]));
  return out;
}

describe('read-side field and container rules', () => {
  it('hides a name typed into a name field even when its words are ordinary', () => {
    const name = rawNode('contact-new-2', 32);
    expect(name.text).toBe('Dawn Rivers');
    expect(hiddenWith(screen('contact-new-2'), ['form']).get(32)?.every(Boolean)).toBe(true);
  });

  it('leaves a field of no personal kind alone (the calculator expression)', () => {
    expect(ruleSpans('form', rawNode('calculator', 11), screen('calculator'))).toEqual([]);
  });

  // realdev's note title with devhard's value for the same slot: a name made of two common words.
  function withTitle(text: string): RawScreen {
    const raw = screen('note-1');
    return { ...raw, nodes: raw.nodes.map((n) => (n.id === 5 ? { ...n, text } : n)) };
  }

  it('masks the name in a clickable note title but keeps the verb that opens it readable', () => {
    const raw = withTitle('Ask Peace Lake about the spare key');
    const title = raw.nodes.find((n) => n.id === 5) as RawNode;
    expect(covered(title.text, ruleSpans('clickable-prose', title, raw))).toEqual(['Peace Lake']);
    expect(hiddenWith(raw, []).get(5)?.slice(4, 14).every(Boolean)).toBe(false);
    expect(hiddenWith(raw, ['clickable-prose']).get(5)?.slice(4, 14).every(Boolean)).toBe(true);
  });

  it('gives a button no prose treatment', () => {
    const send = screen('chat-thread-1').nodes.find((n) => n.role === 'Button' && n.text === 'Send');
    expect(send).toBeDefined();
    if (send !== undefined) expect(ruleSpans('clickable-prose', send, screen('chat-thread-1'))).toEqual([]);
  });

  it('hides no harmless word the floor shows when form and clickable-prose are on', () => {
    const rules: Rule[] = ['form', 'clickable-prose'];
    const with_ = scoreNodes(set.nodes, hiddenSet(set, rules));
    const floor = scoreNodes(set.nodes, hiddenSet(set, []));
    expect(with_.harmlessHidden).toBe(floor.harmlessHidden);
    expect(with_.leaked).toBeLessThanOrEqual(floor.leaked);
  });

  it('cannot tell a name opening a sentence from an imperative verb: opening-run hides "Ask"', () => {
    const raw = withTitle('Ask Peace Lake about the spare key');
    const title = raw.nodes.find((n) => n.id === 5) as RawNode;
    expect(covered(title.text, ruleSpans('opening-run', title, raw))).toEqual(['Ask Peace Lake']);
  });

  it('reads a label that only mentions a personal kind as one: labelled hides harmless words', () => {
    const floor = scoreNodes(set.nodes, hiddenSet(set, []));
    expect(scoreNodes(set.nodes, hiddenSet(set, ['labelled'])).harmlessHidden).toBeGreaterThan(floor.harmlessHidden);
  });
});

describe('the pre-registered candidate', () => {
  it('builds the people lexicon from the set alone: titles and list rows, not sentences, fields or form values', () => {
    const lex = autoLexicon(set);
    const all = [...lex.values()].flat().sort();
    expect(all).toEqual(['Aisling Doyle', 'Camille Laurent', 'Greta Wolff', 'Haddad', 'Ingrid', 'Mateo Fernández',
      'Oskar Lindgren', 'Penny Lord', 'Saoirse', 'Sky Bishop']);
    expect(all).not.toContain('Dawn Rivers'); // typed into a name field
    expect(all).not.toContain('Derya Aydın'); // under "Deliver to"
    expect(all).not.toContain('Teodor Marinov'); // named inside a message
  });

  it('reports floor, floor+form, floor+B10 and floor+B9+B10 in that order, each adding catches', () => {
    const rows = scoreRows(set);
    expect(rows.map((r) => r.system)).toEqual(['floor', 'floor+form', 'floor+B10', 'floor+B9+B10']);
    const leaked = rows.map((r) => r.score.leaked);
    for (let k = 1; k < leaked.length; k++) expect(leaked[k]).toBeLessThanOrEqual(leaked[k - 1]);
  });

  it('hides at least as many harmless words down the rows, and on realdev no more than the floor', () => {
    const rows = scoreRows(set);
    const harmless = rows.map((r) => r.score.harmlessHidden);
    for (let k = 1; k < harmless.length; k++) expect(harmless[k]).toBeGreaterThanOrEqual(harmless[k - 1]);
    expect(harmless[harmless.length - 1]).toBe(harmless[0]);
  });
});

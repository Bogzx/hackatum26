// Builds the contextual-pairs set (eval/pairs/nodes.jsonl, screens.jsonl, values.txt). Each pair is one string S
// on two real screens: private on one, harmless on the other. In a `node` pair the scored node's text is S on
// both screens, so a system that reads only the text gets the same input twice; in a `word` pair the private
// node holds S inside a longer text. Labels follow from the slot (README.md, "Labelling policy"). The files have
// the frozen test set's format, so any runner of that set runs on this one. `npm run pairs:build` writes them.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultWords } from '../../../core/src/masker';
import type { RawScreen } from '../../../core/src/result';
import { type Dump, loadDump } from '../../../core/test/support/dump';
import { context, type DumpNode, preorder, TESTSET_DIR } from '../testset/build';
import { words } from '../testset/score';
import type { GoldSpan, TestNode, TestScreen } from '../testset/types';
import { NOTE, type Range, RANGES, SLOTS, type Slot, TRANSACTION } from './slots';
import { PAIR_VALUES, type PairValue, type ValueClass } from './values';

export const PAIRS_DIR = join(import.meta.dirname, '..', '..', 'pairs');

export type PairType = 'node' | 'word';

export interface PairNode extends TestNode {
  pair: string; // "<n>"; both members share it
  member: 'private' | 'harmless';
  pairType: PairType;
  range: Range; // the pair's range: the closer of its two members' slots
  slot: string;
  cls: ValueClass;
  split: 'seen' | 'unseen';
  target: { start: number; end: number }; // where S sits in `text`, UTF-16, end exclusive
}

// A pairs-set screen: a frozen-set screen plus the replacements that made it from its dump.
export interface PairScreen extends TestScreen {
  subs: [string, string][];
}

export interface PairsMeta {
  kind: 'meta';
  synthetic: true;
  labelled: string;
  rules: string;
  pairs: number;
  decisions: number;
}

export interface PairsBuilt {
  meta: PairsMeta;
  screens: PairScreen[];
  nodes: PairNode[];
  values: string[];
}

export type PairsBuildResult = { kind: 'ok'; built: PairsBuilt } | { kind: 'invalid'; errors: string[] };

// One side of a pair: which dump, what to replace, and the scored node's text with S at `start`.
interface Member {
  slot: string;
  range: Range;
  from: string;
  subs: [string, string][];
  text: string;
  start: number;
  note: string;
}

const closer = (a: Range, b: Range): Range => RANGES[Math.min(RANGES.indexOf(a), RANGES.indexOf(b))];

// A dump as the device's screen reader produces it (some dumps name the app on the node under the root).
function baseScreen(from: string): RawScreen {
  const dump = JSON.parse(readFileSync(join(TESTSET_DIR, 'dumps', from), 'utf8')) as Dump;
  const flat = preorder(dump.tree as DumpNode);
  return { ...loadDump(dump).screen, app: flat.find((d) => (d.bundle ?? '') !== '')?.bundle ?? '' };
}

function apply(base: RawScreen, subs: [string, string][]): RawScreen {
  return {
    ...base,
    nodes: base.nodes.map((n) => ({ ...n, text: subs.reduce((t, [at, value]) => t.split(at).join(value), n.text) })),
  };
}

const slotMember = (s: Slot, v: PairValue): Member => ({
  slot: s.id,
  range: s.range,
  from: s.from,
  subs: [[s.at, v.value]],
  text: v.value,
  start: 0,
  note: s.note,
});

function eligible(v: PairValue, priv: boolean): Slot[] {
  return SLOTS.filter((s) => s.private === priv && s.classes.includes(v.cls) && (!s.buttonOnly || v.button));
}

// The pairs one value makes: two decided at L, two at R (slots rotated by the value's index so every slot is
// used), one note-title flip at S, a contact-list/app-title pair at S for businesses, and one word pair.
function pairsFor(v: PairValue, j: number): { a: Member; b: Member; type: PairType }[] {
  const priv = eligible(v, true);
  const harm = eligible(v, false);
  const combos = priv.flatMap((p) => harm.map((h) => ({ p, h, range: closer(p.range, h.range) })));
  const at = (range: Range) => combos.filter((c) => c.range === range);
  const pick = <T>(xs: T[], i: number): T[] => (xs.length === 0 ? [] : [xs[i % xs.length]]);
  const L = at('L');
  const lPicks = v.button
    ? [...pick(L.filter((c) => c.h.buttonOnly), j), ...pick(L.filter((c) => !c.h.buttonOnly), j)]
    : [...pick(L, 2 * j), ...pick(L, 2 * j + 1)];
  const R = at('R');
  const chosen = [...lPicks, ...pick(R, 2 * j), ...pick(R, 2 * j + 1), ...pick(at('S'), j)];
  const out = chosen.map((c) => ({ a: slotMember(c.p, v), b: slotMember(c.h, v), type: 'node' as PairType }));
  const group = v.cls === 'business' ? 'business' : 'people';
  const note = (titles: string[], label: string): Member => ({
    slot: `note-${label}`,
    range: 'S',
    from: NOTE.from,
    subs: [
      [NOTE.body, v.value],
      [NOTE.title, titles[j % titles.length]],
    ],
    text: v.value,
    start: 0,
    note: `Notes: a note whose body is the value, titled "${titles[j % titles.length]}"`,
  });
  out.push({ a: note(NOTE.privateTitles[group], 'private'), b: note(NOTE.harmlessTitles[group], 'harmless'), type: 'node' });
  const prefix = TRANSACTION.prefix[group];
  const row: Member = {
    slot: TRANSACTION.id,
    range: TRANSACTION.range,
    from: TRANSACTION.from,
    subs: [[TRANSACTION.at, prefix + v.value]],
    text: prefix + v.value,
    start: prefix.length,
    note: 'Demo Bank: a transaction row, "<payment>, <counterparty>"',
  };
  out.push({ a: row, b: slotMember(harm[j % harm.length], v), type: 'word' });
  return out;
}

// The screen with the member in place, and the leaf node that now holds its text.
function place(m: Member, base: RawScreen, errors: string[]): { raw: RawScreen; node: number } {
  const raw = apply(base, m.subs);
  if (raw.nodes.some((n, i) => n.text !== base.nodes[i].text && !m.subs.some(([at]) => base.nodes[i].text.includes(at)))) {
    errors.push(`${m.slot}: a replacement changed a node it does not name`);
  }
  const leaves = raw.nodes.filter((n) => n.text === m.text && !raw.nodes.some((c) => c.parent === n.id && c.text !== ''));
  if (leaves.length !== 1) errors.push(`${m.slot} "${m.text}": ${leaves.length} leaf nodes hold it, want 1`);
  return { raw, node: leaves[0]?.id ?? -1 };
}

export function buildPairs(): PairsBuildResult {
  const errors: string[] = [];
  const bases = new Map<string, RawScreen>();
  const base = (from: string): RawScreen => {
    if (!bases.has(from)) bases.set(from, baseScreen(from));
    return bases.get(from) as RawScreen;
  };
  const screens: PairScreen[] = [];
  const nodes: PairNode[] = [];
  const common = defaultWords();
  let pair = 0;
  PAIR_VALUES.forEach((v, j) => {
    for (const { a, b, type } of pairsFor(v, j)) {
      const id = String(pair++).padStart(3, '0');
      const range = closer(a.range, b.range);
      for (const [m, member] of [
        [a, 'private'],
        [b, 'harmless'],
      ] as const) {
        const screen = `p${id}-${member === 'private' ? 'a' : 'b'}`;
        const { raw, node } = place(m, base(m.from), errors);
        screens.push({ kind: 'screen', screen, from: m.from, note: m.note, raw, subs: m.subs });
        const n = raw.nodes.find((x) => x.id === node);
        if (n === undefined) continue;
        const target = { start: m.start, end: m.start + v.value.length };
        const spans: GoldSpan[] =
          member === 'private'
            ? [
                {
                  ...target,
                  type: v.cls === 'business' ? 'ORG' : 'NAME',
                  value: v.value,
                  source: `pairs:${v.cls}`,
                  wordName: v.cls !== 'business',
                  onWordList: words(v.value).every(([s, e]) => common.has(v.value.slice(s, e))),
                },
              ]
            : [];
        nodes.push({
          kind: 'node',
          id: `${screen}:${node}`,
          screen,
          node,
          app: raw.app,
          text: m.text,
          personal: member === 'private',
          spans,
          context: context(raw, n),
          pair: id,
          member,
          pairType: type,
          range,
          slot: m.slot,
          cls: v.cls,
          split: v.cls === 'unseen' ? 'unseen' : 'seen',
          target,
        });
      }
    }
  });
  if (errors.length > 0) return { kind: 'invalid', errors };
  const meta: PairsMeta = {
    kind: 'meta',
    synthetic: true,
    labelled: 'by construction from the slot (masker agent, 2026-11-28); every value is synthetic',
    rules: 'eval/pairs/README.md',
    pairs: pair,
    decisions: nodes.length,
  };
  const values = PAIR_VALUES.map((v) => `${v.cls}\t${v.value}`);
  return { kind: 'ok', built: { meta, screens, nodes, values } };
}

export interface PairsFiles {
  nodes: string;
  screens: string;
  values: string;
}

export function serializePairs(b: PairsBuilt): PairsFiles {
  const lines = (xs: object[]): string => xs.map((x) => JSON.stringify(x)).join('\n') + '\n';
  return { nodes: lines([b.meta, ...b.nodes]), screens: lines(b.screens), values: b.values.join('\n') + '\n' };
}

// B10, development-only measurement: read-side rules that decide from the field or the container, not from the
// word, layered on today's floor through maskScreenWith's `personal` input (which only adds masking). Knows no app:
// every rule reads role, flags, hint, bounds and the nearest label. Reads realdev, or a folder in the same format
// (devhard); never the test sets.
import { classifyField, isInputNode, kindOf, nearestLabel, type FieldKind } from '../../../core/src/fieldkind';
import { defaultWords, maskScreenWith } from '../../../core/src/masker';
import type { OwnerSecret, RawNode, RawScreen } from '../../../core/src/result';
import { Vault } from '../../../core/src/vault';
import { alignMasked } from '../testset/floor';
import { loadTestSet, type TestSet } from '../testset/load';
import { type Hidden, scoreNodes, type Score } from '../testset/score';
import type { TestNode } from '../testset/types';

// Field kinds whose value is the user's data whatever the words are.
export const PERSONAL_KINDS: FieldKind[] = ['name', 'phone', 'address', 'email', 'iban'];

export type Rule = 'form' | 'labelled' | 'clickable-prose' | 'opening-run';
export const RULES: Rule[] = ['form', 'labelled', 'clickable-prose', 'opening-run'];

const WORDS = defaultWords();
// A sentence, as opposed to a control's label: at least this many words.
export const MIN_PROSE_WORDS = 4;
const MAX_LABEL_CHARS = 32;
const MAX_LABEL_WORDS = 4;

interface Word {
  start: number;
  end: number;
  text: string;
}

function wordsOf(text: string): Word[] {
  const out: Word[] = [];
  for (const m of text.matchAll(/[\p{L}\p{M}]+(?:['’][\p{L}]+)?/gu)) {
    out.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  }
  return out;
}

function isTitle(w: string): boolean {
  if (w.length < 2) return false;
  const first = w.charAt(0);
  const rest = w.slice(1);
  return first !== first.toLowerCase() && rest === rest.toLowerCase();
}

function opensSentence(text: string, i: number): boolean {
  let k = i - 1;
  while (k >= 0 && text.charAt(k) === ' ') k--;
  return k < 0 || '.!?'.indexOf(text.charAt(k)) >= 0;
}

function isButton(n: RawNode): boolean {
  return n.role.toLowerCase() === 'button';
}

function isShortLabel(label: string): boolean {
  const t = label.trim();
  if (t.length === 0 || t.length > MAX_LABEL_CHARS || '.?!'.indexOf(t.charAt(t.length - 1)) >= 0) return false;
  return t.split(' ').filter((w) => w.length > 0).length <= MAX_LABEL_WORDS;
}

// Runs of title-case words joined by one space or hyphen, as [start, end] of each word.
function titleRuns(text: string): Word[][] {
  const runs: Word[][] = [];
  let run: Word[] = [];
  for (const w of wordsOf(text)) {
    const joined = run.length > 0 && w.start - run[run.length - 1].end === 1 &&
      ' -'.indexOf(text.charAt(w.start - 1)) >= 0;
    if (!isTitle(w.text) || !joined) {
      if (run.length > 0) runs.push(run);
      run = [];
    }
    if (isTitle(w.text)) run.push(w);
  }
  if (run.length > 0) runs.push(run);
  return runs;
}

function hasCommon(run: Word[]): boolean {
  return run.some((w) => WORDS.has(w.text));
}

// form: text inside an editable field whose kind is personal (a name, phone, address, email or IBAN field), when it
// is not the field's own placeholder.
function formSpans(n: RawNode, raw: RawScreen): number[] {
  const t = n.text.trim();
  if (!isInputNode(n) || t.length === 0 || t === n.hint.trim()) return [];
  return PERSONAL_KINDS.indexOf(classifyField(n, raw)) >= 0 ? [0, n.text.length] : [];
}

// labelled: a read-only value whose nearest label is short and names a personal kind ("Name" / "Anna Weber"),
// unless the value is itself such a label.
function labelledSpans(n: RawNode, raw: RawScreen): number[] {
  if (isInputNode(n) || isButton(n) || n.text.trim().length === 0 || kindOf(n.text) !== 'unknown') return [];
  const label = nearestLabel(n, raw);
  return isShortLabel(label) && PERSONAL_KINDS.indexOf(kindOf(label)) >= 0 ? [0, n.text.length] : [];
}

// clickable-prose: a sentence in a clickable text (a note's title in a list, a message preview) gets the same
// name-run rule the floor gives non-clickable prose: two or more title-case words with a common word among them,
// not counting a sentence's first word.
function clickableProseSpans(n: RawNode): number[] {
  if (isInputNode(n) || isButton(n) || n.flags.indexOf('clickable') < 0) return [];
  if (wordsOf(n.text).length < MIN_PROSE_WORDS) return [];
  const out: number[] = [];
  for (const run of titleRuns(n.text)) {
    const body = opensSentence(n.text, run[0].start) ? run.slice(1) : run;
    if (body.length >= 2 && hasCommon(body)) out.push(body[0].start, body[body.length - 1].end);
  }
  return out;
}

// opening-run: in a sentence, two or more title-case words that open it and are followed by a lower-case word
// ("Sky Moon says we meet"), with a common word among them.
function openingRunSpans(n: RawNode): number[] {
  if (isInputNode(n) || isButton(n) || wordsOf(n.text).length < MIN_PROSE_WORDS) return [];
  const out: number[] = [];
  const all = wordsOf(n.text);
  for (const run of titleRuns(n.text)) {
    if (run.length < 2 || !opensSentence(n.text, run[0].start) || !hasCommon(run)) continue;
    const next = all.find((w) => w.start > run[run.length - 1].end);
    if (next !== undefined && next.start === run[run.length - 1].end + 1 && next.text === next.text.toLowerCase()) {
      out.push(run[0].start, run[run.length - 1].end);
    }
  }
  return out;
}

export function ruleSpans(rule: Rule, n: RawNode, raw: RawScreen): number[] {
  switch (rule) {
    case 'form':
      return formSpans(n, raw);
    case 'labelled':
      return labelledSpans(n, raw);
    case 'clickable-prose':
      return clickableProseSpans(n);
    default:
      return openingRunSpans(n);
  }
}

// Which characters of each node the masker hides with `rules` on and `names` as owner secrets of kind name.
export function hiddenWith(raw: RawScreen, rules: Rule[], names: string[] = []): Map<number, boolean[]> {
  const vault = new Vault();
  const secrets: OwnerSecret[] = names.map((v) => ({ kind: 'name', value: v }));
  vault.setOwnerSecrets(secrets);
  const personal = new Map<number, number[]>();
  for (const n of raw.nodes) {
    const spans = rules.flatMap((r) => ruleSpans(r, n, raw));
    if (spans.length > 0) personal.set(n.id, spans);
  }
  const masked = maskScreenWith(raw, vault, defaultWords(), personal, new Set<number>());
  const value = (handle: string): string => {
    const hit = vault.lookup(handle);
    return hit.kind === 'ok' ? hit.entry.value : '';
  };
  const out = new Map<number, boolean[]>();
  for (let i = 0; i < raw.nodes.length; i++) {
    const a = alignMasked(raw.nodes[i].text, masked.nodes[i].text, value);
    if (a.kind !== 'ok') throw new Error(`misaligned: ${raw.app} node ${raw.nodes[i].id}`);
    out.set(raw.nodes[i].id, a.hidden);
  }
  return out;
}

// Per-node hidden characters over the whole set for one variant.
export function hiddenSet(set: TestSet, rules: Rule[], lexicon: (screen: string) => string[] = () => []): Hidden {
  const byId = new Map<string, boolean[]>();
  for (const s of set.screens) {
    const hidden = hiddenWith(s.raw, rules, lexicon(s.screen));
    for (const n of set.nodes) if (n.screen === s.screen) byId.set(n.id, hidden.get(n.node) ?? []);
  }
  return (n) => byId.get(n.id) ?? new Array<boolean>(n.text.length).fill(false);
}

// Every subset of the rules, smallest first.
export function variants(): Rule[][] {
  const out: Rule[][] = [];
  for (let mask = 0; mask < 1 << RULES.length; mask++) out.push(RULES.filter((_, i) => (mask & (1 << i)) !== 0));
  return out.sort((a, b) => a.length - b.length);
}

export function nameOf(rules: Rule[]): string {
  return rules.length === 0 ? 'floor' : rules.join(' + ');
}

export interface Fold {
  app: string;
  chosen: string;
  floorLeaked: number;
  leaked: number;
  values: number;
  extraHarmless: number;
}

// Leave one app out: on the other apps, keep the variants that hide no more harmless words than the floor, pick
// the one that leaks least (fewest rules on a tie), then score it on the held-out app.
export function loao(nodes: TestNode[], hidden: Map<string, Hidden>): Fold[] {
  const apps = [...new Set(nodes.map((n) => n.app))].sort();
  const floor = hidden.get('floor');
  if (floor === undefined) throw new Error('no floor');
  return apps.map((app) => {
    const train = nodes.filter((n) => n.app !== app);
    const test = nodes.filter((n) => n.app === app);
    const budget = scoreNodes(train, floor).harmlessHidden;
    let best = 'floor';
    let bestLeaked = scoreNodes(train, floor).leaked;
    for (const [name, h] of hidden) {
      const s = scoreNodes(train, h);
      if (s.harmlessHidden <= budget && s.leaked < bestLeaked) {
        best = name;
        bestLeaked = s.leaked;
      }
    }
    const chosen = hidden.get(best) ?? floor;
    const f = scoreNodes(test, floor);
    const t = scoreNodes(test, chosen);
    return { app, chosen: best, floorLeaked: f.leaked, leaked: t.leaked, values: t.values,
      extraHarmless: t.harmlessHidden - f.harmlessHidden };
  });
}

export function scoreVariant(nodes: TestNode[], h: Hidden): Score {
  return scoreNodes(nodes, h);
}

export function load(dir: string): TestSet {
  return loadTestSet(dir);
}

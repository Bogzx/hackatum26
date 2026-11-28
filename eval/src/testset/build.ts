// Builds the frozen test set (eval/testset/nodes.jsonl, screens.jsonl, values.txt) from the emulator dumps in
// eval/testset/dumps and the hand-written spec (spec.ts) and value lists (sources.ts). Synthetic data, labelled
// by hand. `npm run testset:build` writes the files; the test suite checks the committed files match.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fieldLabel, isInputNode } from '../../../core/src/fieldkind';
import type { RawNode, RawScreen } from '../../../core/src/result';
import { type Dump, loadDump, type LoadOptions } from '../../../core/test/support/dump';
import { parseMarkup } from './markup';
import { sourceOf } from './sources';
import { HARMLESS, LABELS, SCREENS, type ScreenSpec } from './spec';
import type { GoldSpan, TestNode, TestScreen, TestSetMeta } from './types';
import type { OnWordList } from './wordlist';

export const TESTSET_DIR = join(import.meta.dirname, '..', '..', 'testset');

export interface DumpNode {
  text?: string;
  id?: string;
  bundle?: string;
  children?: DumpNode[];
}

export interface Built {
  meta: TestSetMeta;
  screens: TestScreen[];
  nodes: TestNode[];
  values: string[];
}

export type BuildResult = { kind: 'ok'; built: Built } | { kind: 'invalid'; errors: string[] };

// Keyboard keys and the status bar are on many dumps but never hold personal data, so they are left out.
const KEYBOARD = new Set(['?123', 'space', 'ABC', '=/<']);
const STATUS_IDS = ['ClockStatusView', 'TimeView', 'BatteryComponent'];

export function preorder(tree: DumpNode): DumpNode[] {
  const out: DumpNode[] = [];
  const walk = (n: DumpNode): void => {
    out.push(n);
    for (const c of n.children ?? []) walk(c);
  };
  walk(tree);
  return out;
}

function readDump(spec: ScreenSpec): Dump {
  return JSON.parse(readFileSync(join(TESTSET_DIR, 'dumps', spec.from), 'utf8')) as Dump;
}

// Only leaf text nodes are scored: a container's text repeats its children's ("Column: Light" over "Text:
// Light"), so it would count the same value twice.
function included(raw: RawNode, screen: RawScreen, dump: DumpNode, parent: DumpNode | undefined): boolean {
  const text = raw.text.trim();
  if (text.length <= 1 || KEYBOARD.has(text)) return false;
  if ([dump.id ?? '', parent?.id ?? ''].some((id) => STATUS_IDS.some((s) => id.includes(s)))) return false;
  const below = new Set<number>([raw.id]);
  for (const o of screen.nodes) {
    if (below.has(o.parent)) {
      if (o.text.trim().length > 0) return false;
      below.add(o.id);
    }
  }
  return true;
}

export function context(raw: RawScreen, n: RawNode): TestNode['context'] {
  const texts = raw.nodes.filter((o) => o.text.trim().length > 0);
  const at = texts.findIndex((o) => o.id === n.id);
  const parent = raw.nodes.find((o) => o.id === n.parent);
  return {
    role: n.role,
    hint: n.hint,
    flags: n.flags,
    label: isInputNode(n) ? fieldLabel(n, raw) : '',
    parentRole: parent?.role ?? '',
    before: texts.slice(Math.max(0, at - 2), at).map((o) => o.text),
    after: texts.slice(at + 1, at + 3).map((o) => o.text),
  };
}

// Applies a screen's edits: each replaces every occurrence of its text, on every node of the dump (a container's
// text repeats its children's), with the markup's text. Returns the markup of each edited node, by raw id.
function buildScreen(
  spec: ScreenSpec,
  errors: string[],
  used: Set<string>,
): { screen: TestScreen; marks: Map<number, string> } {
  const dump = readDump(spec);
  const flat = preorder(dump.tree as DumpNode);
  const original = flat.map((d) => d.text ?? '');
  const marks = new Map<number, string>();
  for (const e of spec.edits) {
    const parsed = parseMarkup(e.text);
    if (parsed.kind !== 'ok') {
      errors.push(`${spec.screen}: ${parsed.reason}`);
      continue;
    }
    let hits = 0;
    flat.forEach((d, i) => {
      const text = d.text ?? '';
      if (!text.includes(e.at)) return;
      hits++;
      marks.set(i, (marks.get(i) ?? text).split(e.at).join(e.text));
      d.text = text.split(e.at).join(parsed.text);
    });
    if (hits === 0) errors.push(`${spec.screen}: no node holds ${JSON.stringify(e.at)}`);
  }
  // An edited node must have lost every private value its original's label names.
  marks.forEach((_, i) => {
    const label = LABELS[original[i]];
    const parsed = label === undefined ? undefined : parseMarkup(label);
    if (parsed?.kind !== 'ok') return;
    used.add(original[i]);
    for (const s of parsed.spans) {
      if ((flat[i].text ?? '').includes(s.value)) errors.push(`${spec.screen}: "${s.value}" is still on an edited node`);
    }
  });
  // Some dumps name the app on the window node under the root, not on the root.
  const raw = { ...loadDump(dump, FROZEN_LOAD).screen, app: flat.find((d) => (d.bundle ?? '') !== '')?.bundle ?? '' };
  return { screen: { kind: 'screen', screen: spec.screen, from: spec.from, note: spec.note, raw }, marks };
}

// How the frozen sets load their dumps, fixed at freeze: no key hints (the loader gained them later), so a rebuild
// stays byte-identical to the frozen files.
export const FROZEN_LOAD: LoadOptions = { keyHints: false };

export function build(onWordList: OnWordList): BuildResult {
  const errors: string[] = [];
  const screens: TestScreen[] = [];
  const nodes: TestNode[] = [];
  const seen = new Set<string>();
  const used = new Set<string>();
  for (const spec of SCREENS) {
    const { screen, marks } = buildScreen(spec, errors, used);
    screens.push(screen);
    const flat = preorder(readDump(spec).tree as DumpNode);
    const parentOf = new Map<DumpNode, DumpNode>();
    for (const d of flat) for (const c of d.children ?? []) parentOf.set(c, d);
    for (const n of screen.raw.nodes) {
      if (!included(n, screen.raw, flat[n.id], parentOf.get(flat[n.id]))) continue;
      const key = `${screen.raw.app}\u0000${n.role}\u0000${n.text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const edited = marks.get(n.id);
      const markup = edited ?? LABELS[n.text] ?? (HARMLESS.includes(n.text) ? n.text : undefined);
      if (markup === undefined) {
        errors.push(`${spec.screen}: no hand label for ${JSON.stringify(n.text)}`);
        continue;
      }
      if (edited === undefined) used.add(n.text);
      const parsed = parseMarkup(markup);
      if (parsed.kind !== 'ok' || parsed.text !== n.text) {
        errors.push(`${spec.screen}: label does not spell the text: ${parsed.kind === 'ok' ? markup : parsed.reason}`);
        continue;
      }
      const spans: GoldSpan[] = parsed.spans.map((s) => {
        const source = edited === undefined ? 'dump' : sourceOf(s.value);
        return {
          ...s,
          source,
          wordName: source === 'common-word-names',
          onWordList: onWordList(s.value),
        };
      });
      for (const s of spans) if (s.source === '') errors.push(`${spec.screen}: "${s.value}" is on no source list`);
      nodes.push({
        kind: 'node',
        id: `${spec.screen}:${n.id}`,
        screen: spec.screen,
        node: n.id,
        app: screen.raw.app,
        text: n.text,
        personal: spans.length > 0,
        spans,
        context: context(screen.raw, n),
      });
    }
  }
  for (const t of [...Object.keys(LABELS), ...HARMLESS]) {
    if (!used.has(t)) errors.push(`a label for a text no scored node has: ${JSON.stringify(t)}`);
  }
  if (errors.length > 0) return { kind: 'invalid', errors };
  const values = [...new Set(nodes.flatMap((n) => n.spans.map((s) => `${s.type}\t${s.value}`)))].sort();
  const meta: TestSetMeta = {
    kind: 'meta',
    synthetic: true,
    labelled: 'by hand (masker agent, 2026-11-28); every private value is synthetic',
    rules: 'eval/testset/README.md',
    screens: screens.length,
    nodes: nodes.length,
    privateValues: nodes.reduce((a, n) => a + n.spans.length, 0),
  };
  return { kind: 'ok', built: { meta, screens, nodes, values } };
}

export function serialize(b: Built): { nodes: string; screens: string; values: string } {
  const lines = (xs: object[]): string => xs.map((x) => JSON.stringify(x)).join('\n') + '\n';
  return { nodes: lines([b.meta, ...b.nodes]), screens: lines(b.screens), values: b.values.join('\n') + '\n' };
}

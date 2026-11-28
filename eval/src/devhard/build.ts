import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { context } from '../testset/build';
import type { GoldSpan, TestNode, TestScreen, TestSetMeta } from '../testset/types';
import { liveWordList, type OnWordList } from '../testset/wordlist';
import { Values } from './values';

interface Source { screens: TestScreen[]; nodes: TestNode[] }
interface Provenance { sourceScreen: string; variant: number }
interface Options { variants: number; seed: number }
interface Built {
  screens: (TestScreen & Provenance)[];
  nodes: (TestNode & Provenance)[];
  meta: TestSetMeta & Options & { source: string; sourceScreens: number };
}

export function readSource(dir: string): Source {
  const lines = <T>(file: string): T[] => readFileSync(join(dir, file), 'utf8').trim().split('\n').map((s) => JSON.parse(s));
  return { screens: lines<TestScreen>('screens.jsonl'),
    nodes: lines<TestNode | { kind: 'meta' }>('nodes.jsonl').filter((n): n is TestNode => n.kind === 'node') };
}

export function buildDevhard(source: Source, options: Options = { variants: 20, seed: 20261128 },
  onWordList: OnWordList = liveWordList()): Built {
  if (!Number.isInteger(options.variants) || options.variants < 1 || !Number.isInteger(options.seed)) {
    throw new Error('variants must be a positive integer and seed must be an integer');
  }
  const templates = new Map<string, TestNode>();
  const sourceValues = new Set(source.nodes.flatMap((n) => n.spans.map((s) => s.value)));
  const usedIdentities = new Set<string>();
  for (const n of source.nodes) {
    const raw = source.screens.find((s) => s.screen === n.screen)?.raw;
    if (raw?.app !== n.app || raw.nodes.find((r) => r.id === n.node)?.text !== n.text) throw new Error(`Source node mismatch: ${n.id}`);
    let end = 0;
    for (const s of n.spans) {
      if (s.start < end || s.end <= s.start || n.text.slice(s.start, s.end) !== s.value) throw new Error(`Invalid source span: ${n.id}`);
      end = s.end;
    }
    const key = `${n.app}\0${n.text}`;
    const prior = templates.get(key);
    if (prior && JSON.stringify(prior.spans) !== JSON.stringify(n.spans)) throw new Error(`Conflicting source labels: ${n.id}`);
    templates.set(key, n);
  }
  const screens: Built['screens'] = [], nodes: Built['nodes'] = [];
  for (const src of source.screens) {
    const labelled = source.nodes.filter((n) => n.screen === src.screen);
    // realdev deduplicates by app/role/text: recover known values on later copies, but do not add scored nodes.
    const known = src.raw.nodes.flatMap((n) => templates.get(`${src.raw.app}\0${n.text}`)?.spans ?? []);
    for (let variant = 1; variant <= options.variants; variant++) {
      const rng = new Values(options.seed, src.screen, variant);
      const replacements = new Map<string, GoldSpan>();
      for (const old of known) {
        if (replacements.has(old.value)) continue;
        const identity = old.type === 'NAME' || old.type === 'ORG';
        let value = '';
        for (let tries = 0; tries < 10000; tries++) {
          value = rng.next(old.type, old.value);
          if (!sourceValues.has(value) && (!identity || !usedIdentities.has(value)) &&
              ![...replacements.values()].some((s) => s.value === value)) break;
          value = '';
        }
        if (!value) throw new Error(`Replacement vocabulary exhausted: ${old.type}`);
        if (identity && !onWordList(value)) throw new Error(`Identity contains a non-common word: ${value}`);
        if (identity) usedIdentities.add(value);
        replacements.set(old.value, { ...old, value, source: identity ? `devhard:ordinary-word-${old.type.toLowerCase()}` : 'devhard:synthetic',
          wordName: old.type === 'NAME', onWordList: identity });
      }
      const originals = [...replacements.keys()].sort((a, b) => b.length - a.length);
      const pattern = originals.length ? new RegExp(originals.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') : undefined;
      const rewrite = (text: string): string => pattern ? text.replace(pattern, (s) => replacements.get(s)!.value) : text;
      const screen = `${src.screen}~v${String(variant).padStart(2, '0')}`;
      const provenance = { sourceScreen: src.screen, variant };
      const raw = { ...src.raw, nodes: src.raw.nodes.map((n) => ({ ...n, text: rewrite(n.text), hint: rewrite(n.hint),
        flags: [...n.flags], bounds: [...n.bounds] })) };
      screens.push({ ...src, ...provenance, screen, raw });
      for (const original of labelled) {
        let text = '', cursor = 0;
        const spans: GoldSpan[] = [];
        for (const old of original.spans) {
          text += original.text.slice(cursor, old.start);
          const span = replacements.get(old.value)!;
          spans.push({ ...span, start: text.length, end: text.length + span.value.length, onWordList: onWordList(span.value) });
          text += span.value;
          cursor = old.end;
        }
        text += original.text.slice(cursor);
        const node = raw.nodes.find((n) => n.id === original.node)!;
        if (text !== node.text) throw new Error(`Replacement changes unlabelled text: ${original.id}`);
        nodes.push({ ...original, ...provenance, id: `${screen}:${original.node}`, screen, text, spans,
          context: context(raw, node) });
      }
    }
  }
  return { screens, nodes, meta: { kind: 'meta', synthetic: true, labelled: 'realdev hand labels transferred through seeded value replacement',
    rules: 'eval/devhard/README.md', screens: screens.length, nodes: nodes.length,
    privateValues: nodes.reduce((sum, n) => sum + n.spans.length, 0), ...options,
    source: 'eval/realdev', sourceScreens: source.screens.length } };
}

export function serializeDevhard(built: Built): { screens: string; nodes: string; values: string } {
  const jsonl = (xs: object[]): string => xs.map((x) => JSON.stringify(x)).join('\n') + '\n';
  const values = [...new Set(built.nodes.flatMap((n) => n.spans.map((s) => `${s.type}\t${s.value}`)))].sort();
  return { screens: jsonl(built.screens), nodes: jsonl([built.meta, ...built.nodes]), values: values.join('\n') + '\n' };
}

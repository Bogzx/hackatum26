// Marginal unmasking experiment on realdev. Never reads the frozen testset or pairs datasets.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { controlLabels, tokenize } from '../../../core/src/pii-encode';
import { CommonWords, defaultWords, maskScreen } from '../../../core/src/masker';
import { Vault } from '../../../core/src/vault';
import { alignMasked, floorHidden } from '../testset/floor';
import { scoreNodes, words, type Score } from '../testset/score';
import type { TestNode, TestScreen } from '../testset/types';

export type Inventory = Record<string, string[] | null>;
const POLICIES = ['node-exact', 'node-normalised', 'dictionary-exact', 'dictionary-normalised'] as const;
type Policy = typeof POLICIES[number];
const normalise = (s: string): string => s.toLowerCase().trim().replace(/\s+/gu, ' ');

interface Table {
  exact: Set<string>;
  normalised: Set<string>;
  wordsExact: Set<string>;
  wordsNormalised: Set<string>;
}

interface Summary {
  values: number;
  leaked: number;
  recall: number | null;
  harmless: number;
  harmlessHidden: number;
}

interface Change {
  id: string;
  app: string;
  word: string;
  start: number;
  end: number;
  private: boolean;
  newlyExposed: boolean;
  newlyFullyShown: boolean;
}

interface PolicyResult {
  score: Summary;
  harmlessShown: number;
  privateWordsNewlyExposed: number;
  privateWordsWithAdditionalExposure: number;
  newlyLeakedValues: number;
  withinFloorHarmlessBudget: boolean;
  changes: Change[];
}

interface AppResult {
  nodes: number;
  unavailableTablesWithNoHiddenText: string[];
  excludedControlNodes: number;
  baseline: Summary;
  policies: Record<Policy, PolicyResult>;
}

function summary(s: Score): Summary {
  return { values: s.values, leaked: s.leaked, recall: s.values ? (s.values - s.leaked) / s.values : null,
    harmless: s.harmless, harmlessHidden: s.harmlessHidden };
}

function table(values: string[]): Table {
  // Core tokenization keeps rule spans (numbers, amounts, URLs...) out of a word allow-list.
  const empty = new CommonWords([]);
  const tokens = values.flatMap((value) => tokenize(value, empty).filter((t) => t.kind === 'u')
    .map((t) => value.slice(t.start, t.end)));
  return { exact: new Set(values), normalised: new Set(values.map(normalise)),
    wordsExact: new Set(tokens), wordsNormalised: new Set(tokens.map(normalise)) };
}

class ResourceWords extends CommonWords {
  constructor(private extra: Set<string>, private folded: boolean) { super([]); }
  override has(word: string): boolean {
    return defaultWords().has(word) || this.extra.has(this.folded ? normalise(word) : word);
  }
  override appLabels(): string[] { return defaultWords().appLabels(); }
}

export function evaluate(nodes: TestNode[], screens: TestScreen[], inventory: Inventory) {
  const tables = new Map(Object.entries(inventory).map(([app, values]) => [app, values === null ? null : table(values)]));
  const floor = new Map<string, boolean[]>();
  const excluded = new Set<string>();
  for (const screen of screens) {
    const hidden = floorHidden(screen.raw);
    for (const id of controlLabels(screen.raw)) excluded.add(`${screen.screen}:${id}`);
    for (const node of nodes.filter((n) => n.screen === screen.screen)) {
      if (node.app !== screen.raw.app) throw new Error(`App mismatch: ${node.id}`);
      const aligned = hidden.get(node.node);
      if (!aligned || aligned.kind !== 'ok') throw new Error(`Floor misaligned: ${node.id}`);
      floor.set(node.id, aligned.hidden);
    }
  }
  for (const node of nodes) {
    if (!tables.has(node.app)) throw new Error(`Missing resource table: ${node.app}`);
    if (!floor.has(node.id)) throw new Error(`Missing screen: ${node.id}`);
    if (tables.get(node.app) === null && floor.get(node.id)!.some(Boolean)) {
      throw new Error(`Unavailable resource table with hidden text: ${node.app}`);
    }
  }
  const hidden = (n: TestNode): boolean[] => floor.get(n.id)!;

  function score(group: TestNode[]): AppResult {
    const baseline = summary(scoreNodes(group, hidden));
    const policies = {} as Record<Policy, PolicyResult>;
    for (const policy of POLICIES) {
      const after = new Map<string, boolean[]>();
      const changes: Change[] = [];
      const dictionary = new Map<string, boolean[]>();
      if (policy.startsWith('dictionary-')) {
        const relevant = new Set(group.map((n) => n.screen));
        for (const screen of screens.filter((s) => relevant.has(s.screen))) {
          const t = tables.get(screen.raw.app);
          if (!t) continue;
          const folded = policy === 'dictionary-normalised';
          const vault = new Vault();
          const masked = maskScreen(screen.raw, vault, new ResourceWords(folded ? t.wordsNormalised : t.wordsExact, folded));
          for (let i = 0; i < screen.raw.nodes.length; i++) {
            const raw = screen.raw.nodes[i];
            const a = alignMasked(raw.text, masked.nodes[i].text, (handle) => {
              const hit = vault.lookup(handle);
              return hit.kind === 'ok' ? hit.entry.value : '';
            });
            if (a.kind !== 'ok') throw new Error(`Dictionary floor misaligned: ${screen.screen}:${raw.id}`);
            dictionary.set(`${screen.screen}:${raw.id}`, a.hidden);
          }
        }
      }
      for (const node of group) {
        const before = hidden(node);
        const next = before.slice();
        const t = tables.get(node.app);
        if (t && !excluded.has(node.id)) {
          const nodeMatch = policy === 'node-exact' ? t.exact.has(node.text) :
            policy === 'node-normalised' && t.normalised.has(normalise(node.text));
          if (nodeMatch) next.fill(false);
          if (policy.startsWith('dictionary-')) {
            const augmented = dictionary.get(node.id)!;
            // This experiment measures extra exposure only: preserve original visible text even if
            // allow-list changes cause a context-dependent rule to become stricter elsewhere.
            for (let i = 0; i < next.length; i++) next[i] = before[i] && augmented[i];
          }
        }
        after.set(node.id, next);
        for (const [a, b] of words(node.text)) {
          if (!before.slice(a, b).some((h, i) => h && !next[a + i])) continue;
          changes.push({ id: node.id, app: node.app, word: node.text.slice(a, b), start: a, end: b,
            private: node.spans.some((g) => a < g.end && b > g.start),
            newlyExposed: before.slice(a, b).every(Boolean) && next.slice(a, b).some((h) => !h),
            newlyFullyShown: before.slice(a, b).some(Boolean) && !next.slice(a, b).some(Boolean) });
        }
      }
      const result = summary(scoreNodes(group, (n) => after.get(n.id)!));
      policies[policy] = { score: result, harmlessShown: baseline.harmlessHidden - result.harmlessHidden,
        privateWordsNewlyExposed: changes.filter((c) => c.private && c.newlyExposed).length,
        privateWordsWithAdditionalExposure: changes.filter((c) => c.private).length,
        newlyLeakedValues: result.leaked - baseline.leaked,
        withinFloorHarmlessBudget: result.harmlessHidden <= baseline.harmlessHidden, changes };
    }
    return { nodes: group.length,
      unavailableTablesWithNoHiddenText: [...new Set(group.filter((n) => tables.get(n.app) === null).map((n) => n.app))],
      excludedControlNodes: group.filter((n) => excluded.has(n.id)).length,
      baseline, policies };
  }
  return { overall: score(nodes), byApp: Object.fromEntries([...new Set(nodes.map((n) => n.app))].sort()
    .map((app) => [app, score(nodes.filter((n) => n.app === app))])) };
}

function jsonLines<T extends { kind: string }>(file: string, kind: string): T[] {
  return readFileSync(file, 'utf8').split('\n').filter((s) => s.trim()).map((s) => JSON.parse(s) as T)
    .filter((s) => s.kind === kind);
}

function main(inventoryFile: string, output: string): void {
  if (!inventoryFile || !output) throw new Error('Usage: tsx eval/src/strings/measure.ts INVENTORY.json RESULTS.json');
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  const nodeFile = resolve(root, 'eval/realdev/nodes.jsonl');
  const screenFile = resolve(root, 'eval/realdev/screens.jsonl');
  const source = JSON.parse(readFileSync(inventoryFile, 'utf8')) as {
    apps: Record<string, { values: string[] | null }>;
  };
  const inventory = Object.fromEntries(Object.entries(source.apps).map(([app, entry]) => [app, entry.values]));
  const result = evaluate(jsonLines<TestNode>(nodeFile, 'node'), jsonLines<TestScreen>(screenFile, 'screen'), inventory);
  const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
  const metadata = { schema: 1, data: 'realdev only',
    baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
    node_sha256: hash(nodeFile), screen_sha256: hash(screenFile), inventory_sha256: hash(inventoryFile),
    normalisation: 'toLowerCase, trim, collapse Unicode whitespace; punctuation unchanged',
    controls: 'controlLabels excluded from unmasking; included in baseline/scoring denominators',
    policy: 'node: clear floor bits on whole-node literal match; dictionary: rerun masker with own resource words added, take union of baseline/augmented visible text; no template expansion',
    word_boundaries: 'eval/src/testset/score.ts words(): runs of Unicode letters/numbers, UTF-16 offsets',
    scope: 'all scored realdev nodes; marginal analysis must include floor-hidden words, unlike frozen_candidates',
  };
  writeFileSync(output, JSON.stringify({ metadata, ...result }, null, 2) + '\n');
  console.log(JSON.stringify({ baseline: result.overall.baseline, policies: Object.fromEntries(POLICIES.map((p) => {
    const { changes, ...counts } = result.overall.policies[p];
    return [p, counts];
  })) }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv[2], process.argv[3]);
}

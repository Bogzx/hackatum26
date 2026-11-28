// Development-only measurement. No frozen-set loader, builder, or labels are imported.
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { type Dump, loadDump } from '../../../core/test/support/dump';
import { floorHidden } from '../testset/floor';
import { type Hidden, scoreNodes } from '../testset/score';
import type { TestNode, TestScreen } from '../testset/types';

interface KeyNode extends TestNode {
  key: string;
  from: string;
}

interface DumpNode {
  id?: string;
  text?: string;
  children?: DumpNode[];
}

export type Policy = 'floor' | 'add-unkeyed' | 'exempt-keyed' | 'unkeyed-only';

function lines<T>(file: string): T[] {
  return readFileSync(file, 'utf8').trim().split('\n').map((s) => JSON.parse(s) as T);
}

function preorder(root: DumpNode): DumpNode[] {
  return [root, ...(root.children ?? []).flatMap(preorder)];
}

function readDump(evalDir: string, from: string): Dump {
  // Manifest filenames may only resolve inside the explicitly allowed dump directory.
  if (basename(from) !== from || !from.endsWith('.json')) throw new Error(`Invalid dump filename: ${from}`);
  return JSON.parse(readFileSync(join(evalDir, 'realdev', 'dumps', from), 'utf8')) as Dump;
}

function inventory(evalDir: string, screens: TestScreen[]) {
  const dumps = [...new Set(screens.map((s) => s.from))];
  const counts = { screens: screens.length, dumps: dumps.length, textNodes: 0, keyedTextNodes: 0,
    leafTextNodes: 0, keyedLeafTextNodes: 0, falseKeyTextNodes: 0 };
  for (const from of dumps) {
    const flat = preorder(readDump(evalDir, from).tree);
    for (const node of flat) {
      if (!(node.text ?? '').trim()) continue;
      const keyed = (node.id ?? '').trim() !== '';
      counts.textNodes++;
      counts.keyedTextNodes += Number(keyed);
      counts.falseKeyTextNodes += Number(node.id === 'false');
      const leaf = !(node.children ?? []).flatMap(preorder).some((n) => (n.text ?? '').trim());
      if (leaf) {
        counts.leafTextNodes++;
        counts.keyedLeafTextNodes += Number(keyed);
      }
    }
  }
  return counts;
}

export function loadStudy(evalDir: string) {
  const screens = lines<TestScreen>(join(evalDir, 'realdev', 'screens.jsonl'));
  const labels = lines<TestNode | { kind: 'meta' }>(join(evalDir, 'realdev', 'nodes.jsonl'))
    .filter((n): n is TestNode => n.kind === 'node');
  const byScreen = new Map(screens.map((s) => [s.screen, s]));
  const keys = new Map<string, DumpNode[]>();
  const masks = new Map<string, boolean[]>();
  for (const s of screens) {
    const dump = readDump(evalDir, s.from);
    const original = loadDump(dump, { keyHints: false }).screen;
    const structural = (nodes: typeof original.nodes) => nodes.map((n) => ({ ...n, text: '' }));
    if (JSON.stringify(structural(original.nodes)) !== JSON.stringify(structural(s.raw.nodes))) {
      throw new Error(`Preorder join is not valid for ${s.screen}`);
    }
    keys.set(s.screen, preorder(dump.tree));
    for (const [id, aligned] of floorHidden(s.raw)) {
      if (aligned.kind !== 'ok') throw new Error(`Floor did not align: ${s.screen}:${id}`);
      masks.set(`${s.screen}:${id}`, aligned.hidden);
    }
  }
  const nodes: KeyNode[] = labels.map((n) => {
    const s = byScreen.get(n.screen);
    const raw = s?.raw.nodes.find((r) => r.id === n.node);
    const original = keys.get(n.screen)?.[n.node];
    if (!s || !original || raw?.text !== n.text || s.raw.app !== n.app || n.id !== `${n.screen}:${n.node}` ||
        n.personal !== (n.spans.length > 0)) throw new Error(`Invalid label join: ${n.id}`);
    return { ...n, key: (original.id ?? '').trim(), from: s.from };
  });
  const floor: Hidden = (n) => {
    const mask = masks.get(n.id);
    if (!mask) throw new Error(`Missing floor mask: ${n.id}`);
    return mask;
  };
  const trainScreens = lines<TestScreen>(join(evalDir, 'train-real', 'screens.jsonl'));
  return { nodes, floor, dev: inventory(evalDir, screens), train: inventory(evalDir, trainScreens) };
}

export function scorePolicy(nodes: KeyNode[], floor: Hidden, policy: Policy) {
  const keyed = new Set(nodes.filter((n) => n.key !== '').map((n) => n.id));
  return scoreNodes(nodes, (n) => {
    if (policy === 'exempt-keyed' && keyed.has(n.id)) return new Array<boolean>(n.text.length).fill(false);
    if ((policy === 'add-unkeyed' || policy === 'unkeyed-only') && !keyed.has(n.id)) {
      return new Array<boolean>(n.text.length).fill(true);
    }
    return policy === 'unkeyed-only' ? new Array<boolean>(n.text.length).fill(false) : floor(n);
  });
}

function rate(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator;
}

function measure(nodes: KeyNode[], floor: Hidden) {
  const scores = (['floor', 'add-unkeyed', 'exempt-keyed', 'unkeyed-only'] as const).map((policy) => {
    const score = scorePolicy(nodes, floor, policy);
    return { policy, values: score.values, leaked: score.leaked, recall: rate(score.values - score.leaked, score.values),
      harmlessWords: score.harmless, hiddenWords: score.harmlessHidden, fpr: rate(score.harmlessHidden, score.harmless) };
  });
  const [base, add] = scores;
  const harmlessNodes = nodes.filter((n) => !n.personal).length;
  const privateNodes = nodes.length - harmlessNodes;
  const keyedHarmlessNodes = nodes.filter((n) => !n.personal && n.key !== '').length;
  const keyedPrivateNodes = nodes.filter((n) => n.personal && n.key !== '').length;
  // Binary signal: off or all unkeyed nodes. No interpolation or per-app threshold tuning.
  const incrementalPointOne = add.hiddenWords - base.hiddenWords <= Math.floor(base.harmlessWords * 0.001) ? add : base;
  const absolutePointOne = base.fpr !== null && base.fpr <= 0.001 ? (add.fpr !== null && add.fpr <= 0.001 ? add : base) : null;
  return { nodes: nodes.length, harmlessNodes, privateNodes, keyedHarmlessNodes, keyedPrivateNodes,
    pKeyGivenHarmless: rate(keyedHarmlessNodes, harmlessNodes), pKeyGivenPrivate: rate(keyedPrivateNodes, privateNodes),
    scores, absolutePointOne, incrementalPointOne,
    atFloorBudget: add.hiddenWords <= base.hiddenWords ? add : base };
}

export function analyze(study: ReturnType<typeof loadStudy>) {
  const { nodes, floor } = study;
  const apps = [...new Set(nodes.map((n) => n.app))].sort();
  const byApp = apps.map((app) => ({ app, ...measure(nodes.filter((n) => n.app === app), floor) }));
  const loao = apps.map((app) => {
    const train = measure(nodes.filter((n) => n.app !== app), floor);
    const policy = train.incrementalPointOne.policy;
    const score = scorePolicy(nodes.filter((n) => n.app === app), floor, policy);
    return { app, selectedOnOtherApps: policy, values: score.values, leaked: score.leaked,
      harmlessWords: score.harmless, hiddenWords: score.harmlessHidden };
  });
  const examples = (personal: boolean, keyed: boolean) => {
    const seen = new Set<string>();
    return nodes.filter((n) => {
      if (n.personal !== personal || (n.key !== '') !== keyed || seen.has(n.text)) return false;
      seen.add(n.text);
      return true;
    }).map((n) => ({ id: n.id, app: n.app, text: n.text, key: n.key, from: n.from }));
  };
  return { dev: study.dev, train: study.train, all: measure(nodes, floor), byApp, loao,
    withoutFalse: measure(nodes.map((n) => ({ ...n, key: n.key === 'false' ? '' : n.key })), floor),
    keyedPrivateExamples: examples(true, true), unkeyedHarmlessExamples: examples(false, false),
    floorLeaks: scorePolicy(nodes, floor, 'floor').leaks.map((leak) => ({ ...leak, key: nodes.find((n) => n.id === leak.id)!.key })) };
}

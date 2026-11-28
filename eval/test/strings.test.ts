import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { evaluate, type Inventory } from '../src/strings/measure';
import type { TestNode, TestScreen } from '../src/testset/types';

const nodes = readFileSync(new URL('../realdev/nodes.jsonl', import.meta.url), 'utf8')
  .trim().split('\n').map((x) => JSON.parse(x) as TestNode).filter((x) => x.kind === 'node');
const screens = readFileSync(new URL('../realdev/screens.jsonl', import.meta.url), 'utf8')
  .trim().split('\n').map((x) => JSON.parse(x) as TestScreen).filter((x) => x.kind === 'screen');

function measure(id: string, inventory: Inventory) {
  const node = nodes.find((n) => n.id === id)!;
  expect(node).toBeDefined();
  return evaluate([node], screens.filter((s) => s.screen === node.screen), inventory);
}

test('an own-app literal restores floor-hidden harmless text without counting it as new privacy recall', () => {
  const r = measure('note-sample-1:5', { 'com.ohos.note': ['数学公式'] });
  expect(r.overall.policies['node-exact'].harmlessShown).toBe(r.overall.baseline.harmlessHidden);
  expect(r.overall.policies['node-exact'].score.harmlessHidden).toBe(0);
  expect(r.overall.policies['node-exact'].newlyLeakedValues).toBe(0);
});

test('control labels remain excluded even when their exact text is a resource value', () => {
  const r = measure('note-sample-1:12', { 'com.ohos.note': ['好好学习，天天向上'] });
  expect(r.overall.policies['node-exact'].score.harmlessHidden).toBe(r.overall.baseline.harmlessHidden);
  expect(r.overall.policies['node-exact'].harmlessShown).toBe(0);
});

test('a private name equal to an app resource is counted as newly exposed', () => {
  const r = measure('contact-1:17', { 'com.ohos.contacts': ['Camille Laurent'] });
  expect(r.overall.policies['node-exact'].score.leaked).toBe(r.overall.baseline.values);
  expect(r.overall.policies['node-exact'].newlyLeakedValues).toBe(r.overall.baseline.values - r.overall.baseline.leaked);
  expect(r.overall.policies['node-exact'].score.recall).toBe(0);
});

test('resources from another app cannot whitelist the same text', () => {
  const r = measure('contact-1:17', { 'com.ohos.note': ['Camille Laurent'], 'com.ohos.contacts': [] });
  expect(r.overall.policies['node-exact'].privateWordsNewlyExposed).toBe(0);
});

test('case and whitespace normalization changes only the normalized whole-label policy', () => {
  const r = measure('contact-1:17', { 'com.ohos.contacts': ['  CAMILLE\nLAURENT  '] });
  expect(r.overall.policies['node-exact'].privateWordsNewlyExposed).toBe(0);
  expect(r.overall.policies['node-normalised'].score.leaked).toBe(r.overall.baseline.values);
});

test('whole-label matching never substitutes private arguments into a resource template', () => {
  const r = measure('contact-1:17', { 'com.ohos.contacts': ['Camille %s'] });
  expect(r.overall.policies['node-normalised'].newlyLeakedValues).toBe(0);
  expect(r.overall.policies['dictionary-normalised'].score.leaked).toBeGreaterThanOrEqual(r.overall.baseline.leaked);
});

test('dictionary augmentation does not treat resource numbers as permission to reveal phone-rule spans', () => {
  const r = measure('contact-2:25', { 'com.ohos.contacts': ['49', '159', '0618', '4472'] });
  expect(r.overall.policies['dictionary-normalised'].score).toEqual(r.overall.baseline);
});

test('missing app tables are coverage errors instead of silent zero-match measurements', () => {
  expect(() => measure('contact-1:17', {})).toThrow(/Missing resource table/);
});

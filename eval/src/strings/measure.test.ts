import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { evaluate, type Inventory } from './measure';
import type { TestNode, TestScreen } from '../testset/types';

const nodes = readFileSync(new URL('../../realdev/nodes.jsonl', import.meta.url), 'utf8')
  .trim().split('\n').map((x) => JSON.parse(x) as TestNode).filter((x) => x.kind === 'node');
const screens = readFileSync(new URL('../../realdev/screens.jsonl', import.meta.url), 'utf8')
  .trim().split('\n').map((x) => JSON.parse(x) as TestScreen).filter((x) => x.kind === 'screen');

function measure(id: string, inventory: Inventory) {
  const node = nodes.find((n) => n.id === id)!;
  assert.ok(node);
  return evaluate([node], screens.filter((s) => s.screen === node.screen), inventory);
}

test('an own-app literal restores floor-hidden harmless text without counting it as new privacy recall', () => {
  const r = measure('note-sample-1:5', { 'com.ohos.note': ['数学公式'] });
  assert.equal(r.overall.policies['node-exact'].harmlessShown, r.overall.baseline.harmlessHidden);
  assert.equal(r.overall.policies['node-exact'].score.harmlessHidden, 0);
  assert.equal(r.overall.policies['node-exact'].newlyLeakedValues, 0);
});

test('control labels remain excluded even when their exact text is a resource value', () => {
  const r = measure('note-sample-1:12', { 'com.ohos.note': ['好好学习，天天向上'] });
  assert.equal(r.overall.policies['node-exact'].score.harmlessHidden, r.overall.baseline.harmlessHidden);
  assert.equal(r.overall.policies['node-exact'].harmlessShown, 0);
});

test('a private name equal to an app resource is counted as newly exposed', () => {
  const r = measure('contact-1:17', { 'com.ohos.contacts': ['Camille Laurent'] });
  assert.equal(r.overall.policies['node-exact'].score.leaked, r.overall.baseline.values);
  assert.equal(r.overall.policies['node-exact'].newlyLeakedValues,
    r.overall.baseline.values - r.overall.baseline.leaked);
  assert.equal(r.overall.policies['node-exact'].score.recall, 0);
});

test('resources from another app cannot whitelist the same text', () => {
  const r = measure('contact-1:17', { 'com.ohos.note': ['Camille Laurent'], 'com.ohos.contacts': [] });
  assert.equal(r.overall.policies['node-exact'].privateWordsNewlyExposed, 0);
});

test('case and whitespace normalization changes only the normalized whole-label policy', () => {
  const r = measure('contact-1:17', { 'com.ohos.contacts': ['  CAMILLE\nLAURENT  '] });
  assert.equal(r.overall.policies['node-exact'].privateWordsNewlyExposed, 0);
  assert.equal(r.overall.policies['node-normalised'].score.leaked, r.overall.baseline.values);
});

test('whole-label matching never substitutes private arguments into a resource template', () => {
  const r = measure('contact-1:17', { 'com.ohos.contacts': ['Camille %s'] });
  assert.equal(r.overall.policies['node-normalised'].newlyLeakedValues, 0);
  assert.ok(r.overall.policies['dictionary-normalised'].score.leaked >= r.overall.baseline.leaked);
});

test('dictionary augmentation does not treat resource numbers as permission to reveal phone-rule spans', () => {
  const r = measure('contact-2:25', { 'com.ohos.contacts': ['49', '159', '0618', '4472'] });
  assert.deepEqual(r.overall.policies['dictionary-normalised'].score, r.overall.baseline);
});

test('missing app tables are coverage errors instead of silent zero-match measurements', () => {
  assert.throws(() => measure('contact-1:17', {}), /Missing resource table/);
});

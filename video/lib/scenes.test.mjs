import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scene } from './scenes.mjs';

const beat = { id: 'explainer', caption: '', lines: [] };

test('the default explainer does not hide every word first; only the deny variant does', () => {
  const plain = scene('explainer', beat, 12, 11);
  assert.doesNotMatch(plain.html + plain.js.join('\n'), /ex-step/);
  const deny = scene('explainerDeny', beat, 12, 11);
  assert.match(deny.html, /Every word starts hidden/);
});

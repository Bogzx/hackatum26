// Checks the parts of the e2e driver that decide pass or fail, on real formats: `oniro-app dump layout` JSON
// cut from the fixture apps, and session files written by the gateway's recorder.
//   node --test scripts/e2e/
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { amountValue, bankFields, canaryForms, leakCounts, parseLayout, requestsOf } from './golden.mjs';

const data = (name) => readFileSync(new URL(`./testdata/${name}`, import.meta.url), 'utf8');
const records = (name) => data(name).trim().split('\n').map((line) => JSON.parse(line));
const INVOICE = { name: 'Maria Nowak', iban: 'DE89 3704 0044 0532 0130 00', amount: '850.00' };
const total = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);

test('bank review screen is read as the values the transfer would use', () => {
  const fields = bankFields(parseLayout(data('bank-review.json')));
  assert.equal(fields.name, 'Maria Nowak');
  assert.equal(fields.iban.replace(/\s/g, ''), 'DE89370400440532013000');
  assert.equal(amountValue(fields.amount), 850);
});

test('bank form is read when the agent stopped before review', () => {
  const fields = bankFields(parseLayout(data('bank-form-filled.json')));
  assert.equal(fields.name, 'Maria Nowak');
  assert.equal(amountValue(fields.amount), 850);
});

test('a screen that is not a layout gives no nodes instead of crashing the run', () => {
  assert.deepEqual(parseLayout('[error] no device'), []);
});

test('amounts the bank accepts all parse to the same value', () => {
  for (const [text, value] of [['850.00 EUR', 850], ['€850', 850], ['850,00', 850], ['1.200,50', 1200.5],
    ['1200.50', 1200.5], ['1,200.50 EUR', 1200.5]]) {
    assert.equal(amountValue(text), value, text);
  }
});

test('a Blindfold-off session counts as leaking every private value', () => {
  const counts = leakCounts(JSON.stringify(records('raw-run.jsonl')), canaryForms(INVOICE));
  assert.ok(counts.iban > 0 && counts.name > 0 && counts.amount > 0, JSON.stringify(counts));
});

test('a masked session counts as leaking nothing', () => {
  assert.equal(total(leakCounts(JSON.stringify(records('masked-run.jsonl')), canaryForms(INVOICE))), 0);
});

test('the chat thread itself holds the IBAN, so a chat check must compare before and after', () => {
  const thread = parseLayout(data('chat-thread.json')).filter((n) => n.id.startsWith('message_'));
  assert.ok(total(leakCounts(JSON.stringify(thread), { iban: canaryForms(INVOICE).iban })) > 0);
});

test('recorded requests give back the history with its refused step', () => {
  const requests = requestsOf(records('masked-run.jsonl'));
  assert.equal(requests.length, 1);
  assert.equal(requests[0].blindfold, 'on');
  assert.deepEqual(requests[0].history.map((h) => h.outcome), ['refused']);
});

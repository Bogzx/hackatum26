// Checks the app list scripts/phone-runner.sh hands the UiTest runner, on bm output cut from the emulator: the
// home-app scan (runner-apps.mjs SCAN) over Contacts (two home-screen abilities), Settings, Demo Bank and the agent,
// and `bm dump -a -l`.
//   node --test scripts/e2e/*.test.mjs
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { launchablesOf, run } from '../runner-apps.mjs';

const data = (name) => readFileSync(new URL(`./testdata/${name}`, import.meta.url), 'utf8');
const SCAN = data('bm-home-scan.txt');
const LABELS = data('bm-labels.txt');

test('the runner gets every app a person can open on the phone, with the ability aa start needs', () => {
  const apps = launchablesOf(SCAN, LABELS);
  assert.deepEqual(apps.map((a) => a.app).sort(),
    ['com.ohos.contacts', 'com.ohos.settings', 'org.blindfold.agent', 'org.blindfold.fixture.bank']);
  assert.equal(apps.find((a) => a.app === 'org.blindfold.fixture.bank').ability, 'EntryAbility');
});

test('Contacts opens Contacts, its main ability, not its dialer', () => {
  const contacts = launchablesOf(SCAN, LABELS).find((a) => a.app === 'com.ohos.contacts');
  assert.equal(contacts.ability, 'com.ohos.contacts.MainAbility');
});

test('apps are named as the phone names them, so the model and the panel see Contacts, not com.ohos.contacts', () => {
  const apps = launchablesOf(SCAN, LABELS);
  assert.equal(apps.find((a) => a.app === 'com.ohos.contacts').label, 'Contacts');
  assert.equal(apps.find((a) => a.app === 'org.blindfold.fixture.bank').label, 'Demo Bank');
});

test('an app whose label bm cannot resolve is named by its bundle', () => {
  const contacts = launchablesOf(SCAN, '').find((a) => a.app === 'com.ohos.contacts');
  assert.equal(contacts.label, 'com.ohos.contacts');
});

test('a hung hdc ends the listing with exit 2 instead of hanging the runner start', () => {
  const dir = mkdtempSync(join(tmpdir(), 'runner-apps-test-'));
  try {
    const hdc = join(dir, 'hdc');
    writeFileSync(hdc, '#!/bin/sh\nexec sleep 30\n');
    chmodSync(hdc, 0o755);
    assert.equal(run(['--hdc', hdc, '--serial', '127.0.0.1:55559'], 300), 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

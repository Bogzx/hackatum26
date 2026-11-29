// Checks what scripts/install-demo.sh asks the phone before it waits for the helper, with stubs for oniro-app and
// hdc that answer like a healthy emulator and record each call in calls.log.
//   node --test scripts/e2e/*.test.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';

const which = (tool) => execFileSync('sh', ['-c', `command -v ${tool}`], { encoding: 'utf8' }).trim();
const BASH = which('bash');
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

// hdc answers: "hilog -b I" as the emulator does (or `hilogAnswer`), the screen unlocked, the helper started, the
// agent connected with retrieve and gesture. oniro-app: installs succeed and the helper's result line is found.
// `fullLog`: the device's log buffer is full (hours of use with `hilog -G 16M`): `oniro-app wait --log` replays it
// before any new line and times out, unless the buffer was cleared (`hilog -r`) before the wait.
function sandbox({ hilogAnswer = 'Set global log level to I successfully', fullLog = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'install-demo-test-'));
  roots.push(root);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(new URL('../install-demo.sh', import.meta.url), join(root, 'scripts/install-demo.sh'));
  mkdirSync(join(root, 'dist'));
  for (const h of ['agent', 'assistant', 'helper', 'chat', 'bank', 'shop', 'checkin']) writeFileSync(join(root, 'dist', `${h}.hap`), '');
  const bin = join(root, 'bin');
  mkdirSync(bin);
  for (const tool of ['dirname', 'sed', 'awk', 'tr', 'grep', 'tail', 'sleep', 'seq']) symlinkSync(which(tool), join(bin, tool));
  const stub = (name, body) => {
    writeFileSync(join(bin, name), `#!${BASH}\necho "${name} $*" >> "${root}/calls.log"\n${body}\nexit 0\n`);
    chmodSync(join(bin, name), 0o755);
  };
  stub('hdc', [
    'case "${*:4}" in',
    '  "echo ready") echo ready ;;',
    `  "hilog -b I") echo "${hilogAnswer}" ;;`,
    '  "hilog -r") echo "Log type core,app,only_prerelease buffer clear successfully" ;;',
    '  "hidumper -s ScreenlockService -a -all") echo " * screenLocked false" ;;',
    '  "aa start"*) echo "start ability successfully." ;;',
    // bm dump is long, as on the emulator: a reader that stops at the first uid must not end install-demo.
    '  "bm dump -n org.blindfold.agent") echo \'    "uid": 20010047,\'; seq 1 200000 ;;',
    '  "anm setting"*) echo "set notification enabled success" ;;',
    '  "hidumper -s AccessibilityManagerService -a -c") printf "bundleName: org.blindfold.agent\\n' +
      'capabilities: retrieve/gesture/\\n" ;;',
    'esac',
  ].join('\n'));
  stub('oniro-app', [
    `[ "$1 $2" = "hdc --path" ] && { echo "${bin}/hdc"; exit 0; }`,
    fullLog
      ? `[ "$1 $2" = "wait --log" ] && ! grep -q "shell hilog -r$" "${root}/calls.log" && ` +
        '{ echo "[error] No log line matched /BlindfoldHelper: result=/ within 15000ms." >&2; exit 1; }'
      : ':',
    '[ "$1 $2" = "wait --log" ] && { echo "I A00000/BlindfoldHelper: result=enabled code=0 ids=x"; exit 0; }',
  ].join('\n'));
  const run = () => spawnSync(BASH, [join(root, 'scripts/install-demo.sh'), '--serial', '127.0.0.1:55559'],
    { env: { PATH: bin }, encoding: 'utf8' });
  const calls = () => (existsSync(join(root, 'calls.log')) ? execFileSync('cat', [join(root, 'calls.log')], { encoding: 'utf8' }) : '');
  return { run, calls };
}

test('install-demo sets the log level to Info before waiting for the helper, so a raised level cannot hide its result line', () => {
  const { run, calls } = sandbox();
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  const log = calls().split('\n');
  const level = log.findIndex((l) => l.endsWith('shell hilog -b I'));
  const wait = log.findIndex((l) => l.startsWith('oniro-app wait --log'));
  assert.ok(level >= 0, 'hilog -b I was not called');
  assert.ok(level < wait, 'the log level was set after the wait began');
});

test('a device whose log buffer is full from hours of use still gets the extension turned on (the log is cleared before the helper starts)', () => {
  const { run, calls } = sandbox({ fullLog: true });
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  const log = calls().split('\n');
  const clear = log.findIndex((l) => l.endsWith('shell hilog -r'));
  const helper = log.findIndex((l) => l.includes('aa start -b org.blindfold.helper'));
  assert.ok(clear >= 0 && clear < helper, 'the log was not cleared before the helper started');
});

test('a device that refuses the log level stops install-demo with the device code before the helper starts', () => {
  const { run, calls } = sandbox({ hilogAnswer: 'Set global log level failed' });
  const r = run();
  assert.equal(r.status, 3, r.stderr);
  assert.match(r.stderr, /log level/);
  assert.doesNotMatch(calls(), /aa start -b org\.blindfold\.helper/);
});

test('install-demo installs the Agent Assistant app, so the emulator has both launcher icons', () => {
  const { run, calls } = sandbox();
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.match(calls(), /oniro-app app install \S+\/assistant\.hap/);
});

test('install-demo switches House Rules notifications on for the agent, so its question can come as a banner', () => {
  const { run, calls } = sandbox();
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.match(calls(), /shell anm setting -e org\.blindfold\.agent:20010047:1/);
});

test('a Settings walk that cannot tick Banners leaves install-demo ready, since the agent then asks on its own screen', () => {
  const { run } = sandbox();
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /warning: could not tick House Rules' Banners/);
  assert.match(r.stdout, /ready: org\.blindfold\.agent/);
});

test('install-demo installs Demo Check-in, so golden path 9 has its hotel form', () => {
  const { run, calls } = sandbox();
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.match(calls(), /oniro-app app install \S+\/checkin\.hap/);
});

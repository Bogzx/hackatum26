// Checks the decisions scripts/demo.sh makes before it touches the phone, with demo.sh copied into an empty root
// (no dist/) and a PATH that holds only stubs and the few real tools it needs.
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

// A root with scripts/demo.sh and a bin/ PATH: real dirname, sed, head, awk; stubs for oniro-app, node, npm, curl
// that record each call in calls.log. `oniro-app emulator status` lists no running instance.
function sandbox({ haps = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'demo-test-'));
  roots.push(root);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(new URL('../demo.sh', import.meta.url), join(root, 'scripts/demo.sh'));
  const bin = join(root, 'bin');
  mkdirSync(bin);
  for (const tool of ['dirname', 'sed', 'head', 'awk']) symlinkSync(which(tool), join(bin, tool));
  for (const tool of ['oniro-app', 'node', 'npm', 'curl']) {
    writeFileSync(join(bin, tool), `#!${BASH}\necho "${tool} $*" >> "${root}/calls.log"\n` +
      (tool === 'oniro-app' ? '[ "$1 $2" = "emulator status" ] && { echo "instances:"; exit 0; }\n' : '') + 'exit 1\n');
    chmodSync(join(bin, tool), 0o755);
  }
  if (haps) {
    mkdirSync(join(root, 'dist'));
    for (const h of ['agent', 'helper', 'chat', 'bank']) writeFileSync(join(root, 'dist', `${h}.hap`), '');
  }
  const run = (...args) => spawnSync(BASH, [join(root, 'scripts/demo.sh'), ...args], { env: { PATH: bin }, encoding: 'utf8' });
  const calls = () => (existsSync(join(root, 'calls.log')) ? execFileSync('cat', [join(root, 'calls.log')], { encoding: 'utf8' }) : '');
  return { run, calls };
}

test('a first demo.sh run without java on PATH stops with the missing-tool code before starting the emulator', () => {
  const { run, calls } = sandbox();
  const r = run('--instance', '2');
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /\bjava\b/);
  assert.equal(calls(), '');
});

test('demo.sh --reset with the emulator not running exits with the emulator code and installs nothing', () => {
  const { run, calls } = sandbox({ haps: true });
  const r = run('--reset', '--instance', '2');
  assert.equal(r.status, 3, r.stderr);
  assert.doesNotMatch(calls(), /install/);
});

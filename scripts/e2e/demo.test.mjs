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
// that record each call in calls.log. `oniro-app emulator status` lists no running instance. `stubs` adds tools or
// answers: tool name -> bash lines run before the stub's `exit 1`. `haps`: true for every demo HAP in dist/, or a
// list of names.
function sandbox({ haps = false, stubs = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'demo-test-'));
  roots.push(root);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(new URL('../demo.sh', import.meta.url), join(root, 'scripts/demo.sh'));
  const bin = join(root, 'bin');
  mkdirSync(bin);
  for (const tool of ['dirname', 'sed', 'head', 'awk', 'tr', 'grep', 'mkdir']) symlinkSync(which(tool), join(bin, tool));
  for (const tool of new Set(['oniro-app', 'node', 'npm', 'curl', ...Object.keys(stubs)])) {
    writeFileSync(join(bin, tool), `#!${BASH}\necho "${tool} $*" >> "${root}/calls.log"\n${stubs[tool] ?? ''}\n` +
      (tool === 'oniro-app' ? '[ "$1 $2" = "emulator status" ] && { echo "instances:"; exit 0; }\n' : '') + 'exit 1\n');
    chmodSync(join(bin, tool), 0o755);
  }
  const names = haps === true ? ['agent', 'assistant', 'helper', 'chat', 'bank', 'shop', 'checkin'] : haps || [];
  if (names.length > 0) {
    mkdirSync(join(root, 'dist'));
    for (const h of names) writeFileSync(join(root, 'dist', `${h}.hap`), '');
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

test('a dist/ from before Demo Shop counts as incomplete, so demo.sh builds (here: stops on the missing java) instead of failing at install', () => {
  const { run, calls } = sandbox({ haps: ['agent', 'assistant', 'helper', 'chat', 'bank'] });
  const r = run('--instance', '2');
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /\bjava\b/);
  assert.equal(calls(), '');
});

test('a dist/ from before Demo Check-in counts as incomplete, so demo.sh builds (here: stops on the missing java) instead of installing without check-in', () => {
  const { run, calls } = sandbox({ haps: ['agent', 'assistant', 'helper', 'chat', 'bank', 'shop'] });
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

test('a phone demo.sh starts in another time zone gets the laptop\'s zone and one restart before the apps go on', () => {
  const { run, calls } = sandbox({
    haps: true,
    stubs: {
      timedatectl: 'echo Europe/Bucharest; exit 0',
      'oniro-app': '[ "$1 $2" = "hdc --path" ] && { command -v hdc; exit 0; }\n[ "$1 $2" = "emulator start" ] && exit 0\n' +
        '[ "$1 $2" = "emulator stop" ] && exit 0',
      hdc: 'case "$4" in "param get"*) printf "Europe/London \\r\\n";; "param set"*) printf "Set parameter success\\nSave persist parameters success\\n";; esac; exit 0',
    },
  });
  const r = run('--instance', '2');
  const log = calls().split('\n').filter((l) => /emulator (start|stop)|param/.test(l));
  assert.deepEqual(log.map((l) => l.replace(/ --(memory|wait-ready) \S+/g, '')), [
    'oniro-app emulator start --instance 2',
    'hdc -t 127.0.0.1:55557 shell param get persist.time.timezone',
    'hdc -t 127.0.0.1:55557 shell param set persist.time.timezone Europe/Bucharest && param save',
    'oniro-app emulator stop --instance 2',
    'oniro-app emulator start --instance 2',
  ], r.stderr);
});

test('a phone already in the laptop\'s time zone is not restarted', () => {
  const { run, calls } = sandbox({
    haps: true,
    stubs: {
      timedatectl: 'echo Europe/Bucharest; exit 0',
      'oniro-app': '[ "$1 $2" = "hdc --path" ] && { command -v hdc; exit 0; }\n[ "$1 $2" = "emulator start" ] && exit 0',
      hdc: 'case "$4" in "param get"*) printf "Europe/Bucharest \\r\\n";; esac; exit 0',
    },
  });
  run('--instance', '2');
  assert.doesNotMatch(calls(), /param set|emulator stop/);
});

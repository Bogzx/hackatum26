// Checks when scripts/phone-runner.sh starts the runner, with a stub hdc that answers like a phone and records each
// call in calls.log.
//   node --test scripts/e2e/*.test.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';

const which = (tool) => execFileSync('sh', ['-c', `command -v ${tool}`], { encoding: 'utf8' }).trim();
const BASH = which('bash');
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

// The accessibility service's client list as `hidumper -s AccessibilityManagerService -a -c` prints it.
const clients = (...bundles) => [
  `client num:  ${bundles.length}`,
  ...bundles.map((b, i) => `client[${i}] info details: \\n    bundleName: ${b}\\n    abilityName: ${b}`),
].join('\\n');
// UiTest's connection from the last test run, still there, listed first in a dump longer than a pipe's buffer
// (64 KiB), so a reader that stops at the first match makes the writer fail.
const HDCD = clients('hdcd', ...Array.from({ length: 1200 }, (_, i) => `com.example.service${i}`));
const FOREIGN = clients('com.example.phoneagent'); // another app's accessibility service on the phone

// `answers`: what the AAMS dump prints on each call, the last one repeated. `aa test` reports ready.
// `lingering`: how many `ps -ef` reads still list the old runner's `aa test` (it outlives the app's force-stop).
function sandbox(answers, { forwarded = '', apps = 'W3siYXBwIjoiY29tLm9ob3MuY29udGFjdHMifV0=', lingering = 0 } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'phone-runner-test-'));
  roots.push(root);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(new URL('../phone-runner.sh', import.meta.url), join(root, 'scripts/phone-runner.sh'));
  const bin = join(root, 'bin');
  mkdirSync(bin);
  for (const tool of ['dirname', 'sed', 'tr', 'grep', 'tail', 'cat', 'mkdir', 'seq', 'nohup', 'rm', 'head']) {
    symlinkSync(which(tool), join(bin, tool));
  }
  writeFileSync(join(bin, 'sleep'), `#!${BASH}\nexit 0\n`); // waits take no time
  chmodSync(join(bin, 'sleep'), 0o755);
  // scripts/runner-apps.mjs: prints the host's app list (`apps`), or fails when `apps` is ''.
  writeFileSync(join(bin, 'node'), `#!${BASH}\necho "node $*" >> "${root}/calls.log"\n` +
    (apps === '' ? 'exit 2\n' : `printf '%s' '${apps}'\n`));
  chmodSync(join(bin, 'node'), 0o755);
  answers.forEach((a, i) => writeFileSync(join(root, `aams.${i}`), a.replace(/\\n/g, '\n')));
  writeFileSync(join(bin, 'hdc'), [
    `#!${BASH}`,
    `echo "hdc $*" >> "${root}/calls.log"`,
    'case "${*:4}" in',
    '  "echo ready") echo ready ;;',
    '  "hidumper -s AccessibilityManagerService -a -c")',
    `    n=$(cat "${root}/aams.n" 2>/dev/null || echo 0); f="${root}/aams.$n"`,
    `    [ -f "$f" ] && echo $((n + 1)) > "${root}/aams.n" || f="${root}/aams.${answers.length - 1}"`,
    '    cat "$f"; echo "aams answered $(head -1 "$f")" >> "' + root + '/calls.log" ;;',
    '  "aa test"*) echo "blindfold-runner: ready" ;;',
    '  "ps -ef")',
    `    n=$(cat "${root}/ps.n" 2>/dev/null || echo 0); echo $((n + 1)) > "${root}/ps.n"`,
    `    [ "$n" -lt ${lingering} ] && echo "shell 61830 61826 0 18:58:40 ? 00:00:00 aa test -b org.blindfold.agent -s agent_runner dump" ;;`,
    'esac',
    // A reverse forward an earlier runner left: listed by fport ls, so a second rport of the same port fails.
    `[ "$3" = "fport" ] && [ -n "${forwarded}" ] && echo "127.0.0.1:55559    tcp:${forwarded} tcp:${forwarded}    [Reverse]"`,
    `[ "$3" = "rport" ] && { [ -n "${forwarded}" ] && echo "[Fail]TCP Port listen failed at ${forwarded}" || echo "Forwardport result:OK"; }`,
    'exit 0',
  ].join('\n'));
  chmodSync(join(bin, 'hdc'), 0o755);
  const action = (name, ...extra) => spawnSync(BASH, [join(root, 'scripts/phone-runner.sh'), name, '--serial', '127.0.0.1:55559',
    ...extra, '--log', join(root, 'runner.log')], { env: { PATH: bin, HDC: join(bin, 'hdc') }, encoding: 'utf8' });
  const run = (...extra) => action('start', '--source', 'lookup', ...extra);
  const stop = () => action('stop');
  const calls = () => (existsSync(join(root, 'calls.log')) ? readFileSync(join(root, 'calls.log'), 'utf8').split('\n') : []);
  return { run, stop, calls };
}

test('the runner starts only after the last test run\'s UiTest connection is gone, so it does not fail with RET_ERR_CONNECTION_EXIST', () => {
  const { run, calls } = sandbox([HDCD, HDCD, clients()]);
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  const log = calls();
  const start = log.findIndex((l) => l.includes('shell aa test'));
  const answers = log.slice(0, start).filter((l) => l.startsWith('aams answered'));
  assert.ok(start >= 0, 'aa test was not started');
  assert.equal(answers.at(-1), 'aams answered client num:  0', 'aa test started while the hdcd client was still connected');
});

test('another app\'s accessibility service on the phone does not keep the runner from starting', () => {
  const { run, calls } = sandbox([FOREIGN]);
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.ok(calls().some((l) => l.includes('shell aa test')), 'aa test was not started');
});

test('a UiTest connection that never goes away fails with exit 5 and starts no runner', () => {
  const { run, calls } = sandbox([HDCD]);
  const r = run();
  assert.equal(r.status, 5, r.stderr);
  assert.ok(!calls().some((l) => l.includes('shell aa test')), 'aa test was started anyway');
});

test('a forward of the gateway port left by an earlier runner is reused, so the runner still starts', () => {
  const { run, calls } = sandbox([clients()], { forwarded: '8115' });
  const r = run('--gateway-port', '8115');
  assert.equal(r.status, 0, r.stderr);
  assert.ok(calls().some((l) => l.includes('shell aa test')), 'aa test was not started');
});

test('a runner started with a gateway port runs every task against http://127.0.0.1:P, so tasks typed in the app reach the gateway', () => {
  const { run, calls } = sandbox([clients()]);
  const r = run('--gateway-port', '8115');
  assert.equal(r.status, 0, r.stderr);
  const start = calls().find((l) => l.includes('shell aa test')) ?? '';
  assert.match(start, /-s runner_gateway http:\/\/127\.0\.0\.1:8115 /);
});

test('the runner gets the app list found with hdc shell, so it can open user apps on the Mate, where its own bm sees none', () => {
  const { run, calls } = sandbox([clients()]);
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  const start = calls().find((l) => l.includes('shell aa test')) ?? '';
  assert.match(start, / -s runner_apps W3siYXBwIjoiY29tLm9ob3MuY29udGFjdHMifV0= /);
});

test('a phone whose apps cannot be listed fails with exit 6, starts no runner and leaves no forward behind', () => {
  const { run, calls } = sandbox([clients()], { apps: '' });
  const r = run('--gateway-port', '8115');
  assert.equal(r.status, 6, r.stderr);
  assert.ok(!calls().some((l) => l.includes('shell aa test')), 'aa test was started anyway');
  assert.ok(!calls().some((l) => l.includes(' rport ')), 'the reverse forward was set up anyway');
});

test('a restart right after stop starts the runner, so a coverage run recovers from a task that did not end', () => {
  const { run, stop } = sandbox([clients()], { lingering: 2 });
  const stopped = stop();
  assert.equal(stopped.status, 0, stopped.stderr);
  const r = run('--gateway-port', '8115');
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
});

test('a runner that outlives stop fails stop with exit 3, so a restart does not start without its source and port', () => {
  const { stop } = sandbox([clients()], { lingering: 1000 });
  const r = stop();
  assert.equal(r.status, 3, `${r.stdout}${r.stderr}`);
});

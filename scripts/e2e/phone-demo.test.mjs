// Checks what `scripts/phone-demo.sh check` reports and which exit code it gives, with a stub hdc that answers with
// real samples (bm dump, screenlock dump) and a stub gateway health route.
//   node --test scripts/e2e/*.test.mjs
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';

const data = (name) => new URL(`./testdata/${name}`, import.meta.url).pathname;
const SERIAL = '127.0.0.1:55559';
const KEY = 'sk-synthetic-test-key-0000'; // not a real key
const updateTime = (file) => {
  const t = readFileSync(data(file), 'utf8');
  return String(JSON.parse(t.slice(t.indexOf('{'))).updateTime);
};
const AGENT_TIME = updateTime('bm-dump-agent.txt');
const FIXTURE_TIME = updateTime('bm-dump-chat.txt'); // the stub answers every fixture with the chat's dump

const cleanups = [];
afterEach(async () => { for (const c of cleanups.splice(0)) await c(); });

async function gateway(health) {
  const server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(health));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  cleanups.push(() => new Promise((r) => server.close(r)));
  return server.address().port;
}

// A deployed demo as `deploy` leaves it. `reachable`: hdc reaches the phone. `deployedChatTime`: the chat's install
// time recorded at deploy. `planner`/`envKey`: what the gateway was started with.
async function sandbox({ reachable = true, deployedChatTime = FIXTURE_TIME, health, envKey = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'phone-demo-test-'));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'scripts'));
  for (const s of ['phone-demo.sh', 'phone-runner.sh']) {
    copyFileSync(new URL(`../${s}`, import.meta.url), join(root, 'scripts', s));
  }
  const state = join(root, 'dist/phone-demo-state');
  mkdirSync(state, { recursive: true });
  writeFileSync(join(state, 'deployed.tsv'), [
    ['agent', 'org.blindfold.agent', '1000000', AGENT_TIME],
    ['agent-test', 'org.blindfold.agent', '1000000', AGENT_TIME],
    ['chat', 'org.blindfold.fixture.chat', '1000000', deployedChatTime],
    ['bank', 'org.blindfold.fixture.bank', '1000000', FIXTURE_TIME],
  ].map((r) => r.join('\t')).join('\n') + '\n');
  writeFileSync(join(state, 'runner.log'), 'blindfold-runner: ready source=lookup\n');
  writeFileSync(join(state, 'runner.log.state'), 'source=lookup\nport=8115\n');
  const envFile = join(root, '.env');
  writeFileSync(envFile, envKey ? `DEEPSEEK_API_KEY=${KEY}\n` : '');
  writeFileSync(join(state, 'gateway.env'), `planner=${health.planner}\nenv_file=${envFile}\n`);
  const port = await gateway({ ok: true, model: 'm', promptVersion: 'p', time: 't', ...health });
  const bin = join(root, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'hdc'), [
    '#!/usr/bin/env bash',
    reachable ? '' : 'echo "[Fail]Device not founded or connected"; exit 0',
    'case "${*:4}" in',
    '  "echo ready") echo ready ;;',
    '  "ps -ef") echo "root 1 1 0 00:00:00 ? 00:00:00 aa test -b org.blindfold.agent -s agent_runner lookup" ;;',
    `  "bm dump -n org.blindfold.agent") cat "${data('bm-dump-agent.txt')}" ;;`,
    `  "bm dump -n "*) cat "${data('bm-dump-chat.txt')}" ;;`,
    `  "hidumper -s ScreenlockService -a -all") cat "${data('screenlock-unlocked.txt')}" ;;`,
    'esac',
    `[ "$3" = fport ] && echo "${SERIAL}    tcp:${port} tcp:${port}    [Reverse]"`,
    'exit 0',
  ].join('\n'));
  chmodSync(join(bin, 'hdc'), 0o755);
  return () => new Promise((resolve) => {
    const child = spawn('bash', [join(root, 'scripts/phone-demo.sh'), 'check', '--serial', SERIAL, '--port', String(port)],
      { env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, HDC: join(bin, 'hdc'), HOME: root } });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (status) => resolve({ status, out }));
  });
}

const SCRIPTED = { planner: 'script', spentMicroUsd: 0, capMicroUsd: 2_000_000 };

test('check passes on a deployed demo, so the operator can trust a green check before a judge run', async () => {
  const run = await sandbox({ health: SCRIPTED });
  const r = await run();
  assert.equal(r.status, 0, r.out);
  assert.ok(!r.out.includes('FAIL'), r.out);
});

test('an app reinstalled after deploy is reported as not the deployed build (exit 11)', async () => {
  const run = await sandbox({ health: SCRIPTED, deployedChatTime: '1700000000000' });
  const r = await run();
  assert.equal(r.status, 11, r.out);
  assert.match(r.out, /FAIL +chat /);
});

test('an unplugged phone fails with exit 10 and the gateway is still checked', async () => {
  const run = await sandbox({ reachable: false, health: SCRIPTED });
  const r = await run();
  assert.equal(r.status, 10, r.out);
  assert.match(r.out, /ok +gateway healthy/);
});

test('the DeepSeek key is reported as present without its value', async () => {
  const run = await sandbox({ envKey: true, health: { planner: 'deepseek', spentMicroUsd: 100_000, capMicroUsd: 5_000_000 } });
  const r = await run();
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /DEEPSEEK key present: yes/);
  assert.ok(!r.out.includes(KEY), 'the key value was printed');
});

test('the deepseek planner with no key fails with exit 16', async () => {
  const run = await sandbox({ health: { planner: 'deepseek', spentMicroUsd: 0, capMicroUsd: 5_000_000 } });
  const r = await run();
  assert.equal(r.status, 16, r.out);
});

test('a spent cap fails with exit 17, so a live demo does not start with no budget', async () => {
  const run = await sandbox({ envKey: true, health: { planner: 'deepseek', spentMicroUsd: 5_000_000, capMicroUsd: 5_000_000 } });
  const r = await run();
  assert.equal(r.status, 17, r.out);
});

// deploy in a bare copy of the script: no build tools, so a deploy that gets past its checks stops at the build (3).
function deploy(args, envContent) {
  const root = mkdtempSync(join(tmpdir(), 'phone-demo-deploy-'));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'scripts'));
  copyFileSync(new URL('../phone-demo.sh', import.meta.url), join(root, 'scripts/phone-demo.sh'));
  const envFile = join(root, 'demo.env');
  if (envContent !== undefined) writeFileSync(envFile, envContent);
  const extra = envContent !== undefined ? ['--env-file', envFile] : [];
  const r = spawnSync('bash', [join(root, 'scripts/phone-demo.sh'), 'deploy', '--serial', SERIAL, ...extra, ...args],
    { encoding: 'utf8', env: { ...process.env, HOME: root } });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

test('deploy runs DeepSeek by default, so a judge\'s own task works, and stops before building without a key file', () => {
  const r = deploy([]);
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /--env-file/);
  assert.ok(!r.out.includes('build-haps'), r.out);
});

test('deploy with a key file that has no DEEPSEEK_API_KEY stops before building', () => {
  const r = deploy([], 'SPEND_CAP_USD=1\n');
  assert.equal(r.status, 2, r.out);
});

test('deploy with the key goes on to the build and never prints the key', () => {
  const r = deploy([], `DEEPSEEK_API_KEY=${KEY}\n`);
  assert.equal(r.status, 3, r.out);
  assert.ok(!r.out.includes(KEY), 'the key value was printed');
});

test('deploy --planner script needs no key', () => {
  const r = deploy(['--planner', 'script']);
  assert.equal(r.status, 3, r.out);
});

// --host H in a sandbox: a stub ssh runs the remote command here, with HOME as the remote home.
function viaHost(action) {
  const root = mkdtempSync(join(tmpdir(), 'phone-demo-host-'));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ['scripts', 'blindfold-phone-demo/scripts', 'bin']) mkdirSync(join(root, dir), { recursive: true });
  for (const dir of ['scripts', 'blindfold-phone-demo/scripts']) {
    for (const s of ['phone-demo.sh', 'phone-runner.sh']) copyFileSync(new URL(`../${s}`, import.meta.url), join(root, dir, s));
  }
  writeFileSync(join(root, 'bin/ssh'), '#!/usr/bin/env bash\nshift\nexec bash -c "$*"\n');
  writeFileSync(join(root, 'bin/hdc'), '#!/usr/bin/env bash\nexit 0\n');
  for (const s of ['ssh', 'hdc']) chmodSync(join(root, 'bin', s), 0o755);
  const r = spawnSync('bash', [join(root, 'scripts/phone-demo.sh'), action, '--host', 'H'], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${join(root, 'bin')}:${process.env.PATH}`, HDC: join(root, 'bin/hdc'), HOME: root,
      ONIRO_DEVICE_SERIAL: SERIAL, PHONE_HOST_ENV: '/nonexistent' },
  });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

test('stop --host with no other arguments frees the phone instead of failing on an empty argument', () => {
  const r = viaHost('stop');
  assert.equal(r.status, 0, r.out);
  assert.ok(!r.out.includes('unexpected argument'), r.out);
});

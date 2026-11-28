#!/usr/bin/env node
// On-device check that a value the owner saved in the vault is masked on every screen, even when it is made of
// common words: it saves the synthetic owner name "Hope Field" on the phone (ohosTest OwnerSecretsSeed, run with
// `-s vault_seed save`), seeds a chat message that names it, lets the agent read that chat with the scripted
// planner ($0), then searches everything the gateway recorded for "Hope" and "Field". The name is removed again
// afterwards, whatever happened. With --baseline it first runs the same task with no saved name, which shows
// whether the masker alone would have hidden it (reported, not checked).
// Needs: the demo HAPs in DIST (scripts/build-haps.sh) and the signed ohosTest HAP of the same build (--test-hap).
// No dependencies (Node 24).
//
//   node scripts/vault-masked.mjs --serial HOST:PORT [--dist DIR] [--test-hap HAP] [--baseline] [--skip-install]
//
// Exit codes: 0 the saved name never reached the gateway; 1 it did, or the task did not read the chat;
//             2 usage or environment error.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const AGENT = 'org.blindfold.agent';
const CHAT = 'org.blindfold.fixture.chat';
const TASK = 'read the newest message in the chat';
// Synthetic. Both words of the name are on core's common-word list, so the masker alone leaves the name visible
// (core/src/masker.ts maskText on MESSAGE, main 2026-11-28): only the saved owner name can hide it. Keep it equal
// to SEED_NAME in device/entry/src/ohosTest/ets/test/OwnerSecretsSeed.test.ets. The control words are common
// words too: seeing them in the recordings proves the agent read the message that names the owner.
const OWNER_NAME = 'Hope Field';
const MESSAGE = 'Hope Field has the spare keys.';
const CONTROL = 'spare keys';
const PLAN = [
  { thought: 'The message is in the chat.', action: { type: 'open_app', app: CHAT } },
  { thought: 'Open the landlord conversation.', action: { type: 'tap', target: { text: 'Landlord' } } },
  { thought: 'The newest message is on screen.', action: { type: 'done', summary: 'read the message' } },
];

function usage(message) {
  console.error(`vault-masked: ${message}`);
  process.exit(2);
}

function parseArgs(argv) {
  const args = {
    serial: process.env.ONIRO_DEVICE_SERIAL ?? '',
    dist: join(ROOT, 'dist'),
    testHap: join(ROOT, 'device/entry/build/default/outputs/ohosTest/entry-ohosTest-signed.hap'),
    baseline: false,
    install: true,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--baseline') args.baseline = true;
    else if (a === '--skip-install') args.install = false;
    else if (a === '--serial' || a === '--dist' || a === '--test-hap') {
      const v = argv[++i];
      if (v === undefined) usage(`${a} needs a value`);
      args[{ '--serial': 'serial', '--dist': 'dist', '--test-hap': 'testHap' }[a]] = v;
    } else usage(`unknown argument: ${a}`);
  }
  if (args.serial === '') usage('no device: pass --serial HOST:PORT or set ONIRO_DEVICE_SERIAL');
  return args;
}

// ---------- device ----------
let HDC = '';
let SERIAL = '';

function dev(command) {
  return execFileSync(HDC, ['-t', SERIAL, 'shell', command], { encoding: 'utf8' }).replace(/\r/g, '');
}

function quote(text) {
  return `'${text.replace(/'/g, `'\\''`)}'`;
}

function oniro(args) {
  const run = spawnSync('oniro-app', args, { encoding: 'utf8', env: { ...process.env, ONIRO_DEVICE_SERIAL: SERIAL } });
  return { ok: run.status === 0, out: `${run.stdout ?? ''}${run.stderr ?? ''}` };
}

function start(bundle, params) {
  const ps = params.map(([key, value]) => `--ps ${key} ${quote(value)}`).join(' ');
  const out = dev(`aa start -b ${bundle} -a EntryAbility ${ps}`);
  if (!out.includes('start ability successfully')) throw new Error(`aa start ${bundle} failed: ${out.trim()}`);
}

/** Runs OwnerSecretsSeed with `action` (save | remove); true when its one case passed. */
export function seedPassed(output) {
  return /OHOS_REPORT_RESULT: stream=Tests run: 1, Failure: 0, Error: 0/.test(output);
}

function seed(action) {
  const out = dev(`aa test -b ${AGENT} -m entry_test -s unittest OpenHarmonyTestRunner -s class OwnerSecretsSeed ` +
    `-s vault_seed ${action} -s timeout 30000`);
  if (!seedPassed(out)) throw new Error(`OwnerSecretsSeed ${action} did not pass:\n${out.trim().slice(-800)}`);
}

async function resetChat(chatHap) {
  dev(`aa force-stop ${CHAT}`);
  oniro(['app', 'uninstall', CHAT]);
  const installed = oniro(['app', 'install', chatHap]);
  if (!installed.ok) throw new Error(`reinstalling the chat failed: ${installed.out.trim()}`);
  start(CHAT, [['seed', MESSAGE]]);
  await waitForText(CHAT, CONTROL);
  dev(`aa force-stop ${CHAT}`);
}

/** Waits until `bundle`'s window shows `text` (the chat saves a seeded message before it shows it). */
async function waitForText(bundle, text) {
  for (let i = 0; i < 20; i++) {
    if (oniro(['dump', 'layout', '--bundle', bundle]).out.includes(text)) return;
    await pause(500);
  }
  throw new Error(`${bundle} never showed "${text}"`);
}

/** The result the agent logged for `session` ("task_end result=done steps=3 session=..."), '' if none. */
export function taskEndOf(log, session) {
  const ends = [...log.matchAll(/task_end result=(\S+) steps=\d+ session=(\S+)/g)].filter((m) => m[2] === session);
  return ends.at(-1)?.[1] ?? '';
}

/** Whole-word, case-insensitive hits of each word of `value` in `text`. */
export function wordHits(text, value) {
  const hits = {};
  for (const w of value.split(/\s+/)) hits[w] = (text.match(new RegExp(`\\b${w}\\b`, 'gi')) ?? []).length;
  return hits;
}

// ---------- gateway ----------
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function freePort() {
  return new Promise((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url}: ${res.status}`);
  return res.json();
}

async function startGateway(dir) {
  const port = await freePort();
  const planFile = join(dir, 'plan.jsonl');
  writeFileSync(planFile, PLAN.map((p) => JSON.stringify(p)).join('\n') + '\n');
  const child = spawn(join(ROOT, 'gateway/node_modules/.bin/tsx'), ['src/main.ts'], {
    cwd: join(ROOT, 'gateway'),
    env: { ...process.env, PLANNER: 'script', SCRIPT_FILE: planFile, PORT: String(port), DATA_DIR: join(dir, 'data') },
    stdio: 'ignore',
  });
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 40; i++) {
    try {
      await getJson(`${url}/api/health`);
      return { child, url, device: `http://10.0.2.2:${port}` };
    } catch {
      await pause(500);
    }
  }
  child.kill();
  throw new Error('the gateway did not answer /api/health within 20 s');
}

async function sessionIds(url) {
  return new Set((await getJson(`${url}/api/sessions`)).sessions.map((s) => s.id));
}

/** Runs the task once on a fresh gateway; the session's end and everything recorded, as text. */
async function runTask(args, label) {
  const dir = mkdtempSync(join(tmpdir(), `vault-masked-${label}-`));
  const gw = await startGateway(dir);
  try {
    await resetChat(join(args.dist, 'chat.hap'));
    const before = await sessionIds(gw.url);
    start(AGENT, [['task', TASK], ['blindfold', 'on'], ['gateway', gw.device]]);
    const t0 = Date.now();
    let id = '';
    let end = '';
    while (Date.now() - t0 < 120_000) {
      id = id || ([...(await sessionIds(gw.url))].find((s) => !before.has(s)) ?? '');
      end = id ? taskEndOf(dev('hilog -x -T BlindfoldAgent'), id) : '';
      if (end !== '') break;
      await pause(1000);
    }
    if (id === '') throw new Error('the agent opened no session (is the extension on? see install-demo)');
    const records = id ? (await getJson(`${gw.url}/api/sessions/${encodeURIComponent(id)}`)).records : [];
    const text = JSON.stringify(records);
    writeFileSync(join(dir, 'records.json'), text);
    return { id, end: end || 'timeout', text, dir };
  } finally {
    gw.child.kill();
  }
}

// The test runner stops the agent's accessibility extension, so every seed is followed by install-demo, which
// reinstalls the agent (the saved values stay: they go only with an uninstall) and turns the extension back on.
function installDemo(args, extra) {
  const r = spawnSync(join(ROOT, 'scripts/install-demo.sh'), ['--serial', SERIAL, '--dist', args.dist, ...extra],
    { stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status !== 0) throw new Error(`install-demo failed (exit ${r.status})`);
}

function seedThenEnable(args, action) {
  seed(action);
  installDemo(args, []);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  SERIAL = args.serial;
  HDC = execFileSync('oniro-app', ['hdc', '--path'], { encoding: 'utf8' }).trim();
  if (args.install) {
    installDemo(args, ['--reset-fixtures']);
    const t = execFileSync(HDC, ['-t', SERIAL, 'install', '-r', args.testHap], { encoding: 'utf8' });
    if (!/success/i.test(t)) usage(`installing the test HAP failed: ${t.trim()}`);
  }

  if (args.baseline) {
    seedThenEnable(args, 'remove');
    const b = await runTask(args, 'baseline');
    console.log(`baseline (no saved name): end=${b.end} hits=${JSON.stringify(wordHits(b.text, OWNER_NAME))} ` +
      `read=${b.text.includes(CONTROL)} (${b.dir})`);
  }

  let run;
  try {
    seedThenEnable(args, 'save');
    run = await runTask(args, 'owner');
  } finally {
    seed('remove');
    installDemo(args, []);
  }
  const hits = wordHits(run.text, OWNER_NAME);
  const leaked = Object.values(hits).reduce((a, b) => a + b, 0);
  const read = run.text.includes(CONTROL);
  console.log(`owner name saved: end=${run.end} session=${run.id || '-'} hits=${JSON.stringify(hits)} read=${read} ` +
    `(${run.dir})`);
  const passed = run.end === 'done' && read && leaked === 0;
  console.log(passed ? 'vault-masked: PASSED' : 'vault-masked: FAILED');
  process.exit(passed ? 0 : 1);
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(`vault-masked: ${error?.stack ?? error}`);
    process.exit(2);
  });
}

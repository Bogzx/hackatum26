#!/usr/bin/env node
// Coverage suite driver for scripts/coverage-emulator.sh: runs everyday tasks on stock Oniro apps through the real
// agent on an emulator, each with a gateway on the scripted planner (one plan per task in scripts/coverage/plans,
// test data like gateway/test/e2e/golden-*.jsonl; no model, no cost). First it starts every app of the suite once
// and answers its first-start dialogs with Allow. Each run takes the next marker from a counter file of its own on
// the phone; tasks that create data type it ({marker}, {digits}) and their checks look for it, so what earlier runs
// left behind can't make a check pass. The driver never writes app databases. Per task it resets the stage (unlocked,
// every app of the suite stopped, the launcher in front), reports SKIP when the app lacks what the task `needs`,
// seeds a missing `seed` record through the agent with a scripted plan, switches the task's Settings `switches` off,
// puts its `photos` into the gallery (mediatool) and its `files` on the phone (synthetic fixtures from
// scripts/coverage/fixtures), and after the task removes the photos by their media URI and the files by their exact
// path and sets the switches back. It starts the task with `aa start ... --ps task`, waits for the
// phone's task_end, answers the agent's approval dialog with Allow (the user typed these values into the task
// themselves) and records:
//   - the end the phone logged and every step with its outcome and note (from the last request's history);
//   - where it failed: the first step that was not ok, or a plan step whose selector matched nothing, with the
//     masked screen the gateway got at that step (the texts the model would have seen);
//   - whether the expected texts are on the app's screen afterwards (`texts` anywhere in a node, `whole` as a node's
//     whole text) and the `absent` ones (an edit form left open) are not;
//   - with Blindfold on: how often each of the task's private values reached the gateway's recordings (must be 0).
// Results go to OUT/<task>/result.json and OUT/summary.json; one line per task on stdout. The phone's log of each
// task (`hilog -x` from the task's start) goes to OUT/<task>/phone.log, a seed run's to OUT/<task>/seed/phone.log.
// No dependencies (Node 24).
//
//   node scripts/coverage/run.mjs --serial HOST:PORT --port 8112 --out DIR [--tasks id,id] [--timeout-s 180]
//        [--live --data-dir DIR --env-file FILE --cap-usd 2.00] [--runner-log FILE] [--device-gateway URL]
//        [--quiet-s 30]
//
// --live plans with DeepSeek through the gateway instead of the scripted plans (costs money; the key is read by
// the gateway from FILE, never by this script). Every task of the run shares DIR as the gateway's DATA_DIR, so
// the spend ledger and its cap carry over between tasks and runs; each result records what its task cost.
//
// --runner-log: the agent runs in the UiTest runner (scripts/phone-runner.sh, started with --log FILE), and a task's
// end is the first `blindfold-runner: task_end` the runner logs after the task started, instead of the phone's hilog,
// which the Mate does not show for our app. A task that did not end leaves the runner busy (it ignores the next
// start), so the driver restarts the runner with the source and gateway port it was started with, instead of
// switching the accessibility extension on, which the runner must not run beside.
//
// --device-gateway: the gateway address the task is sent with, as the phone reaches the gateway on --port (default
// http://10.0.2.2:<port>, the emulator's address for this machine). On the Mate: http://127.0.0.1:<port>, with the
// runner started with `--gateway-port <port>`, which forwards the phone's port to this machine.
//
// --quiet-s: how long a task may go without a new request or response before it counts as ended 'quiet'. On the
// Mate, typing a field and reading the next screen can take more than the default 30 s: use 90 there.
//
// Exit codes: 0 every selected task passed, 1 at least one failed, 2 usage or environment error.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { frontNodes, lockStateOf, parseLayout, requestsOf, runnerTaskEnds, taskEndOf, unlockStepOf } from '../e2e/golden.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const AGENT = 'org.blindfold.agent';
const SCREEN_ON_MS = 86_400_000;
const APPROVAL_PROBE_MS = 3000;
const RUNS_FILE = '/data/local/tmp/coverage-runs.txt';

let SERIAL = '';
// The phone's Settings bundle, set in main (com.huawei.hmos.settings on a Huawei phone).
let SETTINGS = 'com.ohos.settings';
let HDC = '';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function dev(command) {
  return execFileSync(HDC, ['-t', SERIAL, 'shell', command], { encoding: 'utf8' }).replace(/\r/g, '');
}

function oniro(args) {
  const run = spawnSync('oniro-app', args, { encoding: 'utf8', env: { ...process.env, ONIRO_DEVICE_SERIAL: SERIAL } });
  return { ok: run.status === 0, out: `${run.stdout ?? ''}${run.stderr ?? ''}` };
}

const quote = (text) => `'${text.replace(/'/g, `'\\''`)}'`;

function usage(message) {
  console.error(`coverage: ${message}`);
  console.error('usage: run.mjs --serial HOST:PORT --port 8112 --out DIR [--tasks id,id] [--timeout-s 180]');
  process.exit(2);
}

export function parseArgs(argv) {
  const args = {
    serial: process.env.ONIRO_DEVICE_SERIAL ?? '', port: 8112, out: '', tasks: [], timeoutS: 180,
    live: false, dataDir: '', envFile: '', capUsd: '2.00', runnerLog: '', deviceGateway: '', quietS: 30,
  };
  for (let i = 0; i < argv.length; i++) {
    const value = argv[i + 1];
    switch (argv[i]) {
      case '--serial': args.serial = value; i++; break;
      case '--port': args.port = Number(value); i++; break;
      case '--out': args.out = value; i++; break;
      case '--tasks': args.tasks = value.split(',').filter(Boolean); i++; break;
      case '--timeout-s': args.timeoutS = Number(value); i++; break;
      case '--live': args.live = true; break;
      case '--data-dir': args.dataDir = value; i++; break;
      case '--env-file': args.envFile = value; i++; break;
      case '--cap-usd': args.capUsd = value; i++; break;
      case '--runner-log': args.runnerLog = value; i++; break;
      case '--device-gateway': args.deviceGateway = value; i++; break;
      case '--quiet-s': args.quietS = Number(value); i++; break;
      default: usage(`unknown argument ${argv[i]}`);
    }
  }
  if (!args.serial) usage('no device: pass --serial or set ONIRO_DEVICE_SERIAL');
  if (!args.out) usage('--out is required');
  if (args.live && (!args.dataDir || !args.envFile)) usage('--live needs --data-dir and --env-file');
  if (!args.deviceGateway) args.deviceGateway = `http://10.0.2.2:${args.port}`;
  return args;
}

// ---------- pure helpers (tested in run.test.mjs) ----------

/** Tasks from tasks.json, in file order, limited to `ids` when given; an unknown id is a usage error. */
export function selectTasks(all, ids) {
  if (ids.length === 0) return all;
  const unknown = ids.filter((id) => !all.some((t) => t.id === id));
  if (unknown.length > 0) throw new Error(`unknown task ${unknown.join(', ')}`);
  return all.filter((t) => ids.includes(t.id));
}

const norm = (text) => String(text).toLowerCase().replace(/\s+/g, '');

/** How often each private value occurs in `text`, ignoring case and spaces ("+49 1512 3456789" counts). */
export function privateCounts(text, values) {
  const hay = norm(text);
  const counts = {};
  for (const value of values) {
    const needle = norm(value);
    let n = 0;
    for (let at = hay.indexOf(needle); needle !== '' && at !== -1; at = hay.indexOf(needle, at + 1)) n++;
    counts[value] = n;
  }
  return counts;
}

/**
 * The nodes of a masked wire screen as one short line each, "12 Button 'Save' hint='Name' [clickable] @304,63": the
 * top-left corner tells unlabelled icon buttons apart.
 */
export function screenLines(screen) {
  return (screen?.nodes ?? [])
    .filter((n) => n.text !== '' || n.hint !== '' || n.flags.length > 0)
    .map((n) => {
      const parts = [String(n.id), n.role];
      if (n.text !== '') parts.push(`'${n.text.slice(0, 60)}'`);
      if (n.hint !== '') parts.push(`hint='${n.hint}'`);
      if (n.flags.length > 0) parts.push(`[${n.flags.join(',')}]`);
      if (n.bounds.length === 4) parts.push(`@${n.bounds[0]},${n.bounds[1]}`);
      return parts.join(' ');
    });
}

/**
 * Steps of a run from the gateway's records: each planner reply with the outcome the phone reported for it in a
 * later request's history, and where the run failed (the first step whose outcome is not ok, a planner error, or
 * the end the phone logged when every step was ok but the task did not end done).
 */
export function stepsOf(records, end) {
  const requests = requestsOf(records);
  const history = requests.at(-1)?.history ?? [];
  const screens = new Map(requests.map((r) => [r.step, r.screen]));
  const steps = [];
  for (const r of records.filter((x) => x.kind === 'response')) {
    const response = r.response ?? {};
    const outcome = history.find((h) => h.step === r.step);
    steps.push({
      step: r.step,
      action: response.kind === 'action' ? response.action : undefined,
      error: response.kind === 'action' ? undefined : `${response.code ?? r.status}: ${response.message ?? ''}`,
      outcome: outcome?.outcome ?? (response.kind === 'action' ? 'unknown' : 'planner_error'),
      note: outcome?.note ?? '',
    });
  }
  const bad = steps.find((s) => s.error !== undefined || (s.outcome !== 'ok' && s.outcome !== 'unknown'));
  let failure;
  if (bad !== undefined) {
    failure = { step: bad.step, what: bad.error ?? `${bad.action?.type} ${bad.outcome}: ${bad.note}`, screen: screenLines(screens.get(bad.step)) };
  } else if (end !== 'done') {
    const last = steps.at(-1);
    failure = { step: last?.step ?? 0, what: `task ended ${end}`, screen: screenLines(screens.get(last?.step)) };
  }
  return { steps, failure };
}

/**
 * The end of the task the UiTest runner was given after `endsBefore` task_end lines were already in its log ('' while
 * it runs): the runner serves one task at a time, so the next task_end is this task's.
 */
export function runnerEndOf(log, endsBefore) {
  return runnerTaskEnds(log)[endsBefore] ?? '';
}

// The suite names the Oniro emulator's stock apps; a Huawei phone (the Mate) has the same apps under these bundles.
const HUAWEI_BUNDLES = {
  'com.ohos.settings': 'com.huawei.hmos.settings',
  'com.ohos.calculator': 'com.huawei.hmos.calculator',
  'com.ohos.note': 'com.huawei.hmos.notepad',
  'com.ohos.photos': 'com.huawei.hmos.photos',
  'com.ohos.filemanager': 'com.huawei.hmos.filemanager',
};

/** The bundles a phone has installed, from `bm dump -a` ("ID: 100:" then one bundle per line). */
export function installedBundles(text) {
  return new Set(text.split('\n').map((line) => line.trim()).filter((line) => line !== '' && !line.startsWith('ID:')));
}

/** The bundle this phone has for a suite bundle, or undefined when it has neither name. */
function phoneBundle(bundle, installed) {
  if (installed.has(bundle)) return bundle;
  const huawei = HUAWEI_BUNDLES[bundle];
  return huawei !== undefined && installed.has(huawei) ? huawei : undefined;
}

/**
 * The task with each app it starts, checks or needs named by the bundle this phone has; `not_installed` when the
 * phone lacks one of them.
 */
export function onPhone(task, installed) {
  const named = [...task.apps, task.expect.bundle, ...(task.needs ? [task.needs.app] : [])];
  const missing = named.find((bundle) => phoneBundle(bundle, installed) === undefined);
  if (missing !== undefined) return { kind: 'not_installed', bundle: missing };
  const on = (bundle) => /** @type {string} */ (phoneBundle(bundle, installed));
  if (named.every((bundle) => on(bundle) === bundle)) return { kind: 'ok', task };
  return {
    kind: 'ok',
    task: {
      ...task,
      apps: task.apps.map(on),
      expect: { ...task.expect, bundle: on(task.expect.bundle) },
      ...(task.needs ? { needs: { ...task.needs, app: on(task.needs.app) } } : {}),
    },
  };
}

/** Every app of the suite that this phone has, by its bundle there: the stage stops them all before each task. */
export function stageApps(tasks, installed) {
  return [...new Set(tasks.flatMap((t) => t.apps).map((bundle) => phoneBundle(bundle, installed)).filter((b) => b !== undefined))];
}

/**
 * The ability of a `bm dump -n <bundle>` that has the home-screen entry (entity.system.home), the one the launcher
 * starts. bm's own mainAbility field can name an ability aa does not know (Calculator, Gallery).
 */
export function homeAbility(text) {
  let info;
  try {
    info = JSON.parse(text.slice(text.indexOf('{')));
  } catch {
    return { kind: 'not_found' };
  }
  const abilities = (info.hapModuleInfos ?? []).flatMap((m) => m.abilityInfos ?? []);
  const home = abilities.find((a) => (a.skills ?? []).some((s) => (s.entities ?? []).includes('entity.system.home')));
  return home === undefined ? { kind: 'not_found' } : { kind: 'ok', ability: home.name };
}

/**
 * Whether the window in front of an `oniro-app dump layout` is a first-start dialog with an Allow button: the
 * permission manager's own window ("Allow Contacts to access your contacts?") or an app's notification dialog.
 */
export function firstStartDialog(text) {
  let tree;
  try {
    tree = JSON.parse(text.slice(text.indexOf('{'))).tree;
  } catch {
    return { kind: 'none' };
  }
  const windows = tree?.bundle !== undefined ? [tree] : (tree?.children ?? []);
  const front = windows.find((w) => w.focus === true);
  if (front === undefined) return { kind: 'none' };
  const nodes = parseLayout(JSON.stringify({ tree: front }));
  const dialog = nodes.some((n) => n.type === 'Dialog') && nodes.some((n) => n.type === 'Button' && n.text === 'Allow');
  return dialog ? { kind: 'dialog', window: front.windowId } : { kind: 'none' };
}

const MARKER_SIZES = ['red', 'green', 'ripe', 'fresh', 'small', 'big', 'sweet', 'sour', 'yellow', 'purple', 'baby', 'wild', 'organic', 'frozen', 'local', 'dried'];
const MARKER_FOODS = ['apples', 'pears', 'plums', 'grapes', 'lemons', 'limes', 'cherries', 'peaches', 'melons', 'figs', 'carrots', 'onions', 'leeks', 'beans', 'peas', 'radishes', 'potatoes', 'tomatoes', 'cucumbers', 'mangoes', 'apricots', 'kiwis', 'oranges', 'olives', 'peppers', 'spinach', 'lettuce', 'mushrooms', 'walnuts', 'almonds', 'berries', 'raisins'];

/**
 * The marker of the n-th run on a phone: a plain word pair for texts ("ripe plums") and four digits for numbers and
 * file names. Tasks that create data put it in what they type and look for it afterwards, so a contact, note or
 * message an earlier run left behind can't make the check pass. 512 runs per phone get different markers.
 */
export function runMarker(n) {
  const i = n % (MARKER_SIZES.length * MARKER_FOODS.length);
  const marker = `${MARKER_SIZES[i % MARKER_SIZES.length]} ${MARKER_FOODS[Math.floor(i / MARKER_SIZES.length)]}`;
  return { marker, digits: String(i).padStart(4, '0') };
}

/** The task with {marker} and {digits} replaced in its text, checks, private values, files and photos. */
export function withMarker(task, { marker, digits }) {
  return JSON.parse(JSON.stringify(task).replaceAll('{marker}', marker).replaceAll('{digits}', digits));
}

/**
 * Whether the switch of a Settings page (WLAN, Bluetooth) is on, from its `oniro-app dump layout`: the page's first
 * Toggle carries `checked: true` only while it is on.
 */
export function switchState(text) {
  let tree;
  try {
    tree = JSON.parse(text.slice(text.indexOf('{'))).tree;
  } catch {
    return { kind: 'not_found' };
  }
  const find = (node) => (node?.type === 'Toggle' ? node : (node?.children ?? []).map(find).find(Boolean));
  const toggle = find(tree);
  if (toggle === undefined) return { kind: 'not_found' };
  return { kind: toggle.checked === true ? 'on' : 'off' };
}

/** The media URI `mediatool send <file>` printed for the file it moved into the gallery. */
export function mediaUri(text) {
  const uri = text.split('\n').map((line) => line.trim()).find((line) => line.startsWith('file://media/'));
  return uri === undefined ? { kind: 'not_found' } : { kind: 'ok', uri };
}

/** Which expected texts are missing from the app's nodes (substring, ignoring case and spaces). */
export function missingTexts(nodes, texts) {
  const shown = nodes.map((n) => norm(`${n.text} ${n.hint}`));
  return texts.filter((t) => !shown.some((s) => s.includes(norm(t))));
}

/** Which texts no node shows as its whole text (ignoring case and spaces): a number typed after the old one fails. */
export function missingWholeTexts(nodes, texts) {
  const shown = new Set(nodes.map((n) => norm(n.text)));
  return texts.filter((t) => !shown.has(norm(t)));
}

/** Which texts that must not be on screen (an unsaved edit form's title) the app's nodes still show. */
export function presentTexts(nodes, texts) {
  const missing = missingTexts(nodes, texts);
  return texts.filter((t) => !missing.includes(t));
}

// ---------- stage ----------

/**
 * Swipes up while the lock service dump from `readLock` says locked, as golden.mjs's unlockStepOf decides; returns its
 * last answer: 'unlocked', 'still_locked' or 'lock_state_unknown' (never a blind swipe: on an unlocked phone with
 * gesture navigation each one goes Home).
 */
export async function unlockWith(readLock, swipe) {
  let step = unlockStepOf(lockStateOf(readLock()), 0);
  for (let swipes = 1; step === 'swipe'; swipes++) {
    await swipe();
    step = unlockStepOf(lockStateOf(readLock()), swipes);
  }
  return step;
}

async function unlock() {
  dev('power-shell wakeup');
  const step = await unlockWith(() => dev('hidumper -s ScreenlockService -a -all'), async () => {
    oniro(['input', '--type', 'swipe', '--fx', '0.5', '--fy', '0.85', '--fx2', '0.5', '--fy2', '0.25']);
    await pause(1000);
  });
  if (step !== 'unlocked') console.error(`coverage: unlock: ${step}`);
  dev(`power-shell timeout -o ${SCREEN_ON_MS}`);
}

// Every app of the suite is stopped, not only this task's: apps left running by earlier tasks fill a 2 GB emulator,
// and then the system kills sceneboard mid-task (the lock screen comes back).
async function resetStage(apps) {
  await unlock();
  for (const app of apps) dev(`aa force-stop ${app}`);
  dev('uitest uiInput keyEvent Home');
  await pause(1000);
}

/**
 * Starts every app of the suite once and answers its first-start dialogs (permissions, notifications) with Allow, so
 * every emulator starts the tasks from the same state: a fresh instance asks "Allow Messaging to send you
 * notifications?" on Messaging's first start, which a scripted plan does not expect.
 */
async function answerFirstStarts(apps) {
  await unlock();
  for (const app of apps) {
    startApp(app);
    await pause(3000);
    for (let i = 0; i < 3; i++) {
      const run = oniro(['dump', 'layout']);
      const found = firstStartDialog(run.ok ? run.out : '');
      if (found.kind === 'none') break;
      oniro(['input', '--type', 'click', '--window', String(found.window), '--selector', 'type=Button,text=Allow']);
      await pause(1500);
    }
    dev(`aa force-stop ${app}`);
  }
}

/**
 * Stops the agent and switches its accessibility extension on again, as scripts/install-demo.sh does. Needed after a
 * task that did not end (quiet, timeout, no session): the extension still runs it and ignores the next task's start.
 */
async function restartAgent(args) {
  if (args.runnerLog) {
    restartRunner(args.runnerLog);
    return;
  }
  dev(`aa force-stop ${AGENT}`);
  dev('aa force-stop org.blindfold.helper');
  dev('aa start -b org.blindfold.helper -a EntryAbility');
  const said = oniro(['wait', '--log', 'BlindfoldHelper: result=', '--since', '1', '--timeout', '20000']);
  if (!/result=enabled/.test(said.out)) throw new Error(`the helper did not enable the extension: ${said.out.trim()}`);
  for (let i = 0; i < 40; i++) {
    const caps = dev('hidumper -s AccessibilityManagerService -a -c');
    const block = caps.slice(caps.indexOf(`bundleName: ${AGENT}`));
    if (/capabilities:.*retrieve\/.*gesture\//.test(block.split('\n').slice(0, 12).join('\n'))) return;
    await pause(500);
  }
  throw new Error('the agent extension did not connect after the restart');
}

/** Stops the UiTest runner and starts it again with the source and gateway port its last start saved next to FILE. */
function restartRunner(log) {
  const state = existsSync(`${log}.state`) ? readFileSync(`${log}.state`, 'utf8') : '';
  const saved = (key) => state.match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1] ?? '';
  const script = join(ROOT, 'scripts/phone-runner.sh');
  const common = ['--serial', SERIAL, '--log', log];
  const start = [...common, '--source', saved('source') || 'dump'];
  if (saved('port') !== '') start.push('--gateway-port', saved('port'));
  execFileSync(script, ['stop', ...common], { encoding: 'utf8' });
  const run = spawnSync(script, ['start', ...start], { encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`the UiTest runner did not start again: ${run.stdout}${run.stderr}`);
}

/** The runner's log as written so far ('' before it exists). */
function runnerLog(args) {
  return existsSync(args.runnerLog) ? readFileSync(args.runnerLog, 'utf8') : '';
}

/** Starts `app` by its home-screen ability, as the launcher does. */
function startApp(app) {
  const home = homeAbility(dev(`bm dump -n ${app}`));
  if (home.kind !== 'ok') throw new Error(`${app} is not installed or has no home-screen ability`);
  const started = dev(`aa start -b ${app} -a ${home.ability}`);
  if (!started.includes('start ability successfully')) throw new Error(`aa start ${app} failed: ${started.trim()}`);
}

/**
 * Whether `spec.app` shows `spec.text` (or a node with the uitest id `spec.id`) on its first screen, after tapping
 * its `spec.tab` if any.
 */
async function shows(spec) {
  startApp(spec.app);
  await pause(3000);
  if (spec.tab !== undefined) {
    oniro(['input', '--type', 'click', '--selector', `text=${spec.tab}`]);
    await pause(1500);
  }
  const nodes = nodesOf(spec.app);
  const found = spec.id !== undefined ? nodes.some((n) => n.id === spec.id) : missingTexts(nodes, [spec.text]).length === 0;
  dev(`aa force-stop ${spec.app}`);
  return found;
}

/**
 * Sets the switch of a Settings page (WLAN, Bluetooth) through the Settings UI and returns whether it was on, so the
 * stage can set it back after the task.
 */
async function setSwitch(page, on) {
  startApp(SETTINGS);
  await pause(3000);
  oniro(['input', '--type', 'click', '--selector', `type=Text,text=${page}`]);
  await pause(2000);
  const read = () => {
    const run = oniro(['dump', 'layout', '--bundle', SETTINGS]);
    return switchState(run.ok ? run.out : '');
  };
  const before = read();
  if (before.kind === 'not_found') throw new Error(`no ${page} switch in Settings`);
  if ((before.kind === 'on') !== on) {
    oniro(['input', '--type', 'click', '--selector', 'type=Toggle']);
    await pause(2000);
    const after = read();
    if ((after.kind === 'on') !== on) throw new Error(`the ${page} switch did not turn ${on ? 'on' : 'off'}`);
  }
  dev(`aa force-stop ${SETTINGS}`);
  return before.kind === 'on';
}

/** Puts a synthetic photo into the gallery and returns its media URI, the exact handle to remove it by. */
function addPhoto(photo) {
  const tmp = `/data/local/tmp/${photo.name}`;
  execFileSync(HDC, ['-t', SERIAL, 'file', 'send', join(HERE, photo.from), tmp]);
  const added = mediaUri(dev(`mediatool send ${quote(tmp)}`));
  if (added.kind !== 'ok') throw new Error(`mediatool did not add ${photo.name}`);
  return added.uri;
}

/** The n-th coverage run on this phone, counted in a file of the driver's own; the run's marker comes from it. */
function nextRun() {
  const n = dev(`cat ${RUNS_FILE} 2>/dev/null`).split('\n').filter((line) => line.trim() !== '').length;
  dev(`echo ${n} >> ${RUNS_FILE}`);
  return n;
}

function nodesOf(bundle) {
  const run = oniro(['dump', 'layout', '--bundle', bundle]);
  return run.ok ? parseLayout(run.out) : [];
}

function answerApproval() {
  const run = oniro(['dump', 'layout']);
  const front = run.ok ? frontNodes(run.out, AGENT) : [];
  if (!front.some((n) => n.id === 'approval_dialog')) return false;
  return oniro(['input', '--type', 'click', '--selector', 'id=approval_allow']).ok;
}

// ---------- gateway ----------

async function startGateway(args, plan, dataDir, log, live = args.live) {
  const port = args.port;
  const planner = live
    ? { PLANNER: 'deepseek', ENV_FILE: args.envFile, SPEND_CAP_USD: args.capUsd }
    : { PLANNER: 'script', SCRIPT_FILE: plan };
  const child = spawn(join(ROOT, 'gateway/node_modules/.bin/tsx'), ['src/main.ts'], {
    cwd: join(ROOT, 'gateway'),
    env: { ...process.env, ...planner, PORT: String(port), DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const lines = [];
  child.stdout.on('data', (d) => lines.push(String(d)));
  child.stderr.on('data', (d) => lines.push(String(d)));
  const stop = () => {
    child.kill();
    writeFileSync(log, lines.join(''));
  };
  for (let i = 0; i < 40; i++) {
    if (child.exitCode !== null) break;
    try {
      if ((await fetch(`http://127.0.0.1:${port}/api/health`)).ok) return { stop, spent: () => spentMicroUsd(port) };
    } catch {
      // not up yet
    }
    await pause(500);
  }
  stop();
  throw new Error(`the gateway did not start on port ${port} (see ${log})`);
}

async function spentMicroUsd(port) {
  return (await getJson(`http://127.0.0.1:${port}/api/health`)).spentMicroUsd ?? 0;
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url}: ${res.status}`);
  return res.json();
}

/** Waits for the task's session and the phone's task_end; answers approval dialogs while the session is quiet. */
async function sessionIds(gateway) {
  return (await getJson(`${gateway}/api/sessions`)).sessions.map((s) => s.id).filter((s) => s !== '_rejected');
}

async function waitForTask(gateway, timeoutS, quietS, before, phoneEnd) {
  const t0 = Date.now();
  let id = '';
  while (id === '') {
    id = (await sessionIds(gateway)).find((s) => !before.includes(s)) ?? '';
    if (id === '') {
      if (Date.now() - t0 > 30_000) return { id: '', end: 'no_session', records: [], approvals: 0 };
      await pause(1000);
    }
  }
  let records = [];
  let lastCount = -1;
  let lastChange = Date.now();
  let approvals = 0;
  for (;;) {
    const end = phoneEnd(id);
    records = (await getJson(`${gateway}/api/sessions/${encodeURIComponent(id)}`)).records;
    if (records.length !== lastCount) {
      lastCount = records.length;
      lastChange = Date.now();
    }
    if (end !== '') return { id, end, records, approvals };
    if (Date.now() - lastChange > APPROVAL_PROBE_MS && answerApproval()) {
      approvals++;
      lastChange = Date.now();
    }
    if (Date.now() - lastChange > quietS * 1000) return { id, end: 'quiet', records, approvals };
    if (Date.now() - t0 > timeoutS * 1000) return { id, end: 'timeout', records, approvals };
    await pause(1000);
  }
}

/** Everything the gateway recorded for `session`, as bytes on disk. */
function recordingsText(dataDir, session) {
  try {
    return readFileSync(join(dataDir, 'sessions', `${session}.jsonl`), 'utf8');
  } catch {
    return '';
  }
}

// ---------- one task ----------

/** Runs one task text through the agent with a gateway of its own; `live` plans with the model, else the script. */
async function runAgent(args, job, dataDir, out, live) {
  mkdirSync(dataDir, { recursive: true });
  dev('hilog -r');
  const gateway = await startGateway(args, job.plan, dataDir, join(out, 'gateway.log'), live);
  let run;
  let costMicroUsd = 0;
  try {
    const before = await sessionIds(`http://127.0.0.1:${args.port}`);
    const spentBefore = await gateway.spent();
    const endsBefore = args.runnerLog ? runnerTaskEnds(runnerLog(args)).length : 0;
    const phoneEnd = args.runnerLog
      ? () => runnerEndOf(runnerLog(args), endsBefore)
      : (id) => taskEndOf(dev('hilog -x -T BlindfoldAgent'), id);
    const ps = [['task', job.task], ['blindfold', job.blindfold], ['gateway', args.deviceGateway]];
    const started = dev(`aa start -b ${AGENT} -a EntryAbility ${ps.map(([k, v]) => `--ps ${k} ${quote(v)}`).join(' ')}`);
    if (!started.includes('start ability successfully')) throw new Error(`aa start failed: ${started.trim()}`);
    run = await waitForTask(`http://127.0.0.1:${args.port}`, args.timeoutS, args.quietS, before, phoneEnd);
    costMicroUsd = (await gateway.spent()) - spentBefore;
  } finally {
    gateway.stop();
  }
  return { run, costMicroUsd };
}

/**
 * Everything the phone logged since the task started (the log is cleared before each task so the task's end is
 * found) until the app screen was read, kept next to the result so a task that ended for no visible reason can be
 * explained afterwards.
 */
function savePhoneLog(path) {
  const log = execFileSync(HDC, ['-t', SERIAL, 'shell', 'hilog -x'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  writeFileSync(path, log.replace(/\r/g, ''));
}

const stalled = (run) => ['quiet', 'timeout', 'no_session'].includes(run.end);

/**
 * Seeds the contact (or other record) a task needs, through the agent with a scripted plan and Blindfold off, only
 * when the app does not show it yet: seeding every run would leave duplicates that make the task ambiguous.
 */
async function seed(args, task, apps, out) {
  if (await shows(task.seed)) return;
  const seedOut = join(out, 'seed');
  mkdirSync(seedOut, { recursive: true });
  const job = { task: task.seed.task, blindfold: 'off', plan: join(HERE, 'plans', task.seed.plan) };
  let run;
  try {
    ({ run } = await runAgent(args, job, join(seedOut, 'gateway-data'), seedOut, false));
  } finally {
    savePhoneLog(join(seedOut, 'phone.log'));
  }
  if (stalled(run)) await restartAgent(args);
  await resetStage(apps);
  if (!(await shows(task.seed))) throw new Error(`seeding "${task.seed.text}" failed: the seed run ended ${run.end}`);
}

async function runTask(args, task, apps) {
  const out = join(args.out, task.id);
  const dataDir = args.live ? args.dataDir : join(out, 'gateway-data');
  mkdirSync(out, { recursive: true });
  await resetStage(apps);
  if (task.needs !== undefined && !(await shows(task.needs))) {
    const reason = `${task.needs.app} does not show ${task.needs.why}, which this task needs`;
    const result = { id: task.id, task: task.task, skipped: true, passed: false, reason, checks: [] };
    writeFileSync(join(out, 'result.json'), JSON.stringify(result, null, 1));
    return result;
  }
  if (task.seed !== undefined) await seed(args, task, apps, out);
  // What a task puts on the phone or changes in Settings is set back after it, whatever the task did.
  const switches = [];
  const photos = [];
  let run;
  let costMicroUsd = 0;
  let nodes;
  try {
    for (const page of task.switches ?? []) switches.push({ page, was: await setSwitch(page, false) });
    for (const photo of task.photos ?? []) photos.push(addPhoto(photo));
    for (const file of task.files ?? []) execFileSync(HDC, ['-t', SERIAL, 'file', 'send', join(HERE, file.from), file.to]);
    await resetStage(apps);
    const job = { task: task.task, blindfold: task.blindfold, plan: join(HERE, 'plans', task.plan) };
    ({ run, costMicroUsd } = await runAgent(args, job, dataDir, out, args.live));
    await pause(1500);
    nodes = nodesOf(task.expect.bundle);
    if (stalled(run)) await restartAgent(args);
  } finally {
    savePhoneLog(join(out, 'phone.log'));
    for (const file of task.files ?? []) dev(`rm -f ${quote(file.to)}`);
    for (const uri of photos) dev(`mediatool delete ${quote(uri)}`);
    for (const { page, was } of switches) await setSwitch(page, was);
  }
  writeFileSync(join(out, 'final-layout.json'), JSON.stringify(nodes, null, 1));
  const { steps, failure } = stepsOf(run.records, run.end);
  const missing = [...missingTexts(nodes, task.expect.texts), ...missingWholeTexts(nodes, task.expect.whole ?? [])];
  const present = presentTexts(nodes, task.expect.absent ?? []);
  const leaks = task.blindfold === 'on' ? privateCounts(recordingsText(dataDir, run.id), task.private ?? []) : {};
  const leaked = Object.values(leaks).reduce((a, b) => a + b, 0);
  const checks = [
    { name: 'the phone ended the task done', pass: run.end === 'done', detail: run.end },
    { name: `the app shows ${[...task.expect.texts, ...(task.expect.whole ?? [])].join(' + ')}`, pass: missing.length === 0, detail: missing.length ? `missing ${missing.join(', ')}` : '' },
    ...(task.expect.absent ? [{ name: `the app no longer shows ${task.expect.absent.join(' + ')}`, pass: present.length === 0, detail: present.length ? `still shows ${present.join(', ')}` : '' }] : []),
    { name: 'no private value reached the gateway', pass: leaked === 0, detail: leaked ? JSON.stringify(leaks) : '' },
  ];
  const result = { id: task.id, task: task.task, blindfold: task.blindfold, planner: args.live ? 'deepseek' : 'script', costMicroUsd, session: run.id, end: run.end, approvals: run.approvals, passed: checks.every((c) => c.pass), checks, failure, steps };
  writeFileSync(join(out, 'result.json'), JSON.stringify(result, null, 1));
  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  SERIAL = args.serial;
  HDC = execFileSync('oniro-app', ['hdc', '--path'], { encoding: 'utf8' }).trim();
  if (dev('echo ready').trim() !== 'ready') usage(`device ${SERIAL} is not reachable`);
  let tasks;
  let apps;
  const installed = installedBundles(dev('bm dump -a'));
  SETTINGS = phoneBundle(SETTINGS, installed) ?? SETTINGS;
  try {
    const all = JSON.parse(readFileSync(join(HERE, 'tasks.json'), 'utf8'));
    apps = stageApps(all, installed);
    tasks = selectTasks(all, args.tasks);
  } catch (error) {
    usage(String(error?.message ?? error));
  }
  mkdirSync(args.out, { recursive: true });
  await answerFirstStarts(apps);
  const marker = runMarker(nextRun());
  console.log(`coverage: run marker "${marker.marker}" / ${marker.digits}`);
  const results = [];
  for (const task of tasks.map((t) => withMarker(t, marker))) {
    let result;
    const placed = onPhone(task, installed);
    try {
      result = placed.kind === 'ok'
        ? await runTask(args, placed.task, apps)
        : { id: task.id, task: task.task, skipped: true, passed: false, reason: `${placed.bundle} is not on this phone`, checks: [] };
    } catch (error) {
      result = { id: task.id, task: task.task, passed: false, error: String(error?.message ?? error), checks: [] };
    }
    const where = result.failure ? `  failed at step ${result.failure.step}: ${result.failure.what}` : '';
    if (result.skipped) {
      console.log(`SKIP  ${task.id}  ${result.reason}`);
      results.push(result);
      continue;
    }
    console.log(`${result.passed ? 'PASS' : 'FAIL'}  ${task.id}  end=${result.end ?? 'error'} steps=${result.steps?.length ?? 0} approvals=${result.approvals ?? 0}${args.live ? ` cost=$${((result.costMicroUsd ?? 0) / 1e6).toFixed(4)}` : ''}${where}${result.error ? `  error: ${result.error}` : ''}`);
    for (const c of result.checks.filter((x) => !x.pass)) console.log(`      FAIL ${c.name} ${c.detail}`);
    results.push(result);
  }
  writeFileSync(join(args.out, 'summary.json'), JSON.stringify(results.map(({ steps, ...r }) => r), null, 1));
  console.log(`coverage: ${results.filter((r) => r.passed).length}/${results.length} passed; results in ${args.out}`);
  if (args.live) {
    const cost = results.reduce((sum, r) => sum + (r.costMicroUsd ?? 0), 0);
    let ledger = 'no ledger.json yet';
    try {
      ledger = readFileSync(join(args.dataDir, 'ledger.json'), 'utf8').slice(0, 200);
    } catch {
      // nothing spent in this data dir yet
    }
    console.log(`coverage: this run cost $${(cost / 1e6).toFixed(4)}; ${join(args.dataDir, 'ledger.json')}: ${ledger}`);
  }
  process.exit(results.every((r) => r.passed) ? 0 : 1);
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(`coverage: ${error?.stack ?? error}`);
    process.exit(2);
  });
}

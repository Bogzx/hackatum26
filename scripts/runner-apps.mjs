// Lists the apps a person can open on a phone, for the UiTest runner (scripts/phone-runner.sh passes them as
// `-s runner_apps <base64 JSON>`). Inside the runner, bm runs as user -2 on the Mate and sees no user apps; `hdc shell`
// runs as the foreground user and sees them all. Rules as the runner's own bm read (UiTestAppCatalog.ets): an app is
// a bundle with a home-screen ability; the entry module's main ability wins when it is one (Contacts, not its
// dialer); the label is the one bm resolves (`bm dump -a -l`), else a literal label, else the bundle name.
//
//   node scripts/runner-apps.mjs --hdc HDC --serial S        prints the list as base64 of [{app, ability, label}]
//
// Exit codes: 0 listed, 1 no app found, 2 usage or hdc failed.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const HOME_ENTITY = 'entity.system.home';
// A busy phone or an hdc waiting for authorisation must not hang the runner start (the Mate's scan takes ~10 s).
const HDC_TIMEOUT_MS = 60_000;
const MARK = '@@@ ';
// One hdc call: every bundle whose dump mentions the home entity, each after a `@@@ <bundle>` line.
export const SCAN = 'for b in $(bm dump -a | grep -v "^ID"); do out=$(bm dump -n "$b"); ' +
  `case "$out" in *${HOME_ENTITY}*) echo "${MARK}$b"; echo "$out";; esac; done`;

/** Bundle -> label from `bm dump -a -l` (labels still holding a resource reference are left out). */
export function labelsOf(dump) {
  const labels = new Map();
  const start = dump.indexOf('[');
  if (start < 0) return labels;
  let entries;
  try {
    entries = JSON.parse(dump.slice(start));
  } catch {
    return labels;
  }
  for (const e of entries) {
    if (typeof e?.bundleName === 'string' && typeof e?.label === 'string' && e.label !== '' && !e.label.startsWith('$')) {
      labels.set(e.bundleName, e.label);
    }
  }
  return labels;
}

const isHome = (a) => (a.skills ?? []).some((s) => (s.entities ?? []).includes(HOME_ENTITY));

/** The home-screen entry of one `bm dump -n` output, or undefined (a service, a data provider). */
export function launchableOf(app, dump, labels) {
  const start = dump.indexOf('{');
  if (start < 0) return undefined;
  let bundle;
  try {
    bundle = JSON.parse(dump.slice(start));
  } catch {
    return undefined;
  }
  const modules = bundle.hapModuleInfos ?? [];
  const ordered = [...modules.filter((m) => m.moduleName === bundle.entryModuleName),
    ...modules.filter((m) => m.moduleName !== bundle.entryModuleName)];
  let ability = '';
  for (const m of ordered) {
    const home = (m.abilityInfos ?? []).filter(isHome);
    const main = home.find((a) => a.name === m.mainElementName);
    if (main || home.length > 0) {
      ability = (main ?? home[0]).name;
      break;
    }
  }
  if (ability === '') return undefined;
  const literal = bundle.applicationInfo?.label ?? '';
  const label = labels.get(app) ?? (literal !== '' && !literal.startsWith('$') ? literal : app);
  return { app, ability, label };
}

/** The launchable apps in the output of SCAN, labelled from `bm dump -a -l`. */
export function launchablesOf(scan, labelsDump) {
  const labels = labelsOf(labelsDump);
  const apps = [];
  for (const section of scan.split(`\n${MARK}`).map((s, i) => (i === 0 ? s.replace(MARK, '') : s))) {
    const newline = section.indexOf('\n');
    if (newline < 0) continue;
    const app = section.slice(0, newline).trim();
    const entry = launchableOf(app, section.slice(newline + 1), labels);
    if (entry) apps.push(entry);
  }
  return apps;
}

/** The CLI: prints the list and returns the exit code. */
export function run(argv, timeoutMs = HDC_TIMEOUT_MS) {
  const arg = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const hdc = arg('--hdc');
  const serial = arg('--serial');
  if (!hdc || !serial) {
    console.error('usage: node scripts/runner-apps.mjs --hdc HDC --serial S');
    return 2;
  }
  const shell = (cmd) => execFileSync(hdc, ['-t', serial, 'shell', cmd],
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: timeoutMs }).replace(/\r/g, '');
  let apps;
  try {
    apps = launchablesOf(shell(SCAN), shell('bm dump -a -l'));
  } catch (e) {
    console.error(`runner-apps: hdc failed: ${e.message}`);
    return 2;
  }
  if (apps.length === 0) {
    console.error('runner-apps: bm lists no app with a home-screen ability');
    return 1;
  }
  process.stdout.write(Buffer.from(JSON.stringify(apps)).toString('base64'));
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(run(process.argv.slice(2)));

import { util } from '@kit.ArkTS';
import {
  ActionOutcome, AppCatalog, AppEntry, AppListError, AppListOk, AppListResult, OutcomeFailed, OutcomeNotFound,
  OutcomeOk
} from 'blindfold_core';
import { isOwnApp } from '../../../main/ets/agent/OwnApps';

// The app list and app launch for the UiTest runner, where the accessibility extension (and with it the launcher
// read) is not available: apps come from the host's list (phone-runner.sh `-s runner_apps`, scripts/runner-apps.mjs)
// or else from `bm dump`, and an app is started with `aa start`, which brings it to the front on the Mate (the
// delegator's startAbility does not). On the Mate, bm in the test process runs as user -2 and sees no user apps.

// Runs a shell command the test process is allowed to run (bm, aa, uitest) and returns its output.
export type Shell = (cmd: string) => Promise<string>;
// The bundle of the app in front ('' when it cannot be read).
export type FrontApp = () => Promise<string>;
export type Wait = (ms: number) => Promise<void>;

const HOME_ENTITY = 'entity.system.home';
// After `aa start`, the app is looked for in front every OPEN_POLL_MS, at most OPEN_POLLS times.
const OPEN_POLL_MS = 250;
const OPEN_POLLS = 16;
// What `bm dump -a` lists: one bundle name per line.
const BUNDLE_NAME = new RegExp('^[A-Za-z0-9_.-]+$');

interface BmSkill {
  entities?: string[];
}

interface BmAbility {
  name: string;
  skills?: BmSkill[];
}

interface BmModule {
  moduleName: string;
  mainElementName?: string;
  abilityInfos?: BmAbility[];
}

// One entry of `bm dump -a -l`: a bundle and its label, resolved from its resources.
interface BmLabel {
  bundleName?: string;
  label?: string;
}

interface BmApplication {
  label?: string;
}

interface BmBundle {
  applicationInfo?: BmApplication;
  entryModuleName?: string;
  hapModuleInfos?: BmModule[];
}

// An app with a home-screen ability: what `aa start` needs, and the name the planner sees.
export class Launchable {
  app: string;
  ability: string;
  label: string;

  constructor(app: string, ability: string, label: string) {
    this.app = app;
    this.ability = ability;
    this.label = label;
  }
}

// The bundle names in the output of `bm dump -a`.
export function bundlesOf(dump: string): string[] {
  const names: string[] = [];
  for (const line of dump.split('\n')) {
    const name = line.trim();
    if (BUNDLE_NAME.test(name)) {
      names.push(name);
    }
  }
  return names;
}

// Bundle name -> label from the output of `bm dump -a -l` (empty when bm resolves none).
export function labelsOf(dump: string): Map<string, string> {
  const labels = new Map<string, string>();
  const start = dump.indexOf('[');
  if (start < 0) {
    return labels;
  }
  let entries: BmLabel[];
  try {
    entries = JSON.parse(dump.substring(start)) as BmLabel[];
  } catch (e) {
    return labels;
  }
  for (const e of entries) {
    if (typeof e.bundleName === 'string' && typeof e.label === 'string' && e.label !== '' && !e.label.startsWith('$')) {
      labels.set(e.bundleName, e.label);
    }
  }
  return labels;
}

function isHome(a: BmAbility): boolean {
  return (a.skills ?? []).some((s: BmSkill) => (s.entities ?? []).indexOf(HOME_ENTITY) >= 0);
}

// The home-screen entry of `app` from the output of `bm dump -n <app>`, or undefined when it has none (a service,
// a data provider). The entry module's main ability wins when it is a home-screen ability (Contacts' main ability
// is Contacts, its other home-screen ability is the dialer). Labels in this dump are mostly resource references;
// launchables() takes the resolved ones from `bm dump -a -l`, and this label (else the bundle name) only without one.
export function launchableOf(app: string, dump: string): Launchable | undefined {
  const start = dump.indexOf('{');
  if (start < 0) {
    return undefined;
  }
  let bundle: BmBundle;
  try {
    bundle = JSON.parse(dump.substring(start)) as BmBundle;
  } catch (e) {
    return undefined;
  }
  const modules = bundle.hapModuleInfos ?? [];
  const ordered = modules.filter((m: BmModule) => m.moduleName === bundle.entryModuleName)
    .concat(modules.filter((m: BmModule) => m.moduleName !== bundle.entryModuleName));
  let ability = '';
  for (const m of ordered) {
    const home = (m.abilityInfos ?? []).filter(isHome);
    const main = home.find((a: BmAbility) => a.name === m.mainElementName);
    if (main !== undefined || home.length > 0) {
      ability = main !== undefined ? main.name : home[0].name;
      break;
    }
  }
  if (ability === '') {
    return undefined;
  }
  const label = bundle.applicationInfo?.label ?? '';
  return new Launchable(app, ability, label !== '' && !label.startsWith('$') ? label : app);
}

interface HostApp {
  app?: string;
  ability?: string;
  label?: string;
}

// The apps in `-s runner_apps` (base64 of [{app, ability, label}] from scripts/runner-apps.mjs), or undefined when
// there are none or they don't parse.
export function appsFromParam(param: string): Launchable[] | undefined {
  if (param === '') {
    return undefined;
  }
  let entries: HostApp[];
  try {
    const bytes = new util.Base64Helper().decodeSync(param);
    entries = JSON.parse(new util.TextDecoder('utf-8').decodeToString(bytes)) as HostApp[];
  } catch (e) {
    return undefined;
  }
  if (!Array.isArray(entries)) {
    return undefined;
  }
  const apps: Launchable[] = [];
  for (const e of entries) {
    if (typeof e.app === 'string' && typeof e.ability === 'string' && typeof e.label === 'string' &&
      BUNDLE_NAME.test(e.app) && BUNDLE_NAME.test(e.ability)) {
      apps.push(new Launchable(e.app, e.ability, e.label));
    }
  }
  return apps.length > 0 ? apps : undefined;
}

function notFound(message: string): OutcomeNotFound {
  const o: OutcomeNotFound = { kind: 'not_found', message: message };
  return o;
}

function failed(message: string): OutcomeFailed {
  const o: OutcomeFailed = { kind: 'failed', message: message };
  return o;
}

export class UiTestAppCatalog implements AppCatalog {
  private shell: Shell;
  private front: FrontApp;
  private wait: Wait;
  private ownBundle: string;
  // Read once per runner: installed apps do not change during a demo.
  private entries: Launchable[] | undefined = undefined;

  // `known`: the host's list (appsFromParam); without it the catalog asks bm.
  constructor(shell: Shell, front: FrontApp, wait: Wait, ownBundle: string, known?: Launchable[]) {
    this.shell = shell;
    this.front = front;
    this.wait = wait;
    this.ownBundle = ownBundle;
    this.entries = known;
  }

  async list(): Promise<AppListResult> {
    const apps: AppEntry[] = (await this.launchables())
      .filter((l: Launchable) => !isOwnApp(l.app, this.ownBundle))
      .map((l: Launchable) => {
        const e: AppEntry = { app: l.app, label: l.label };
        return e;
      });
    if (apps.length === 0) {
      const err: AppListError = { kind: 'error', message: 'bm dump lists no app with a home-screen ability' };
      return err;
    }
    const res: AppListOk = { kind: 'ok', apps: apps };
    return res;
  }

  async open(app: string): Promise<ActionOutcome> {
    if (isOwnApp(app, this.ownBundle)) {
      return notFound('the agent does not open itself');
    }
    return this.launch(app);
  }

  // Starts any listed app, the agent's own screen included (the foreground switch uses it), and waits until it is
  // in front. Only bundles that bm listed reach the shell.
  async launch(app: string): Promise<ActionOutcome> {
    const entry = (await this.launchables()).find((l: Launchable) => l.app === app);
    if (entry === undefined) {
      return notFound(`no installed app ${app} with a home-screen ability`);
    }
    const out = await this.shell(`aa start -b ${entry.app} -a ${entry.ability}`);
    if (out.indexOf('successfully') < 0) {
      return failed(`aa start ${entry.app} did not start it`);
    }
    for (let i = 0; i < OPEN_POLLS; i++) {
      if ((await this.front()) === app) {
        const ok: OutcomeOk = { kind: 'ok' };
        return ok;
      }
      await this.wait(OPEN_POLL_MS);
    }
    return failed(`${app} was started but did not come to the front`);
  }

  private async launchables(): Promise<Launchable[]> {
    if (this.entries === undefined) {
      const found: Launchable[] = [];
      const labels = labelsOf(await this.shell('bm dump -a -l'));
      for (const name of bundlesOf(await this.shell('bm dump -a'))) {
        const entry = launchableOf(name, await this.shell(`bm dump -n ${name}`));
        if (entry !== undefined) {
          found.push(new Launchable(entry.app, entry.ability, labels.get(name) ?? entry.label));
        }
      }
      this.entries = found;
    }
    return this.entries;
  }
}

import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry, Driver } from '@kit.TestKit';
import { util } from '@kit.ArkTS';
import { AppEntry, AppListOk } from 'blindfold_core';
import { appsFromParam, Launchable, UiTestAppCatalog } from '../runner/UiTestAppCatalog';

// The UiTest runner's app list and launch, on `bm dump` output cut from the emulator (resources/rawfile/runner):
// Contacts (two home-screen abilities), Demo Bank, the contacts data provider (no home-screen ability) and the
// agent itself, and every bundle's resolved label (`bm dump -a -l`).
const AGENT = 'org.blindfold.agent';
const CONTACTS = 'com.ohos.contacts';
const BANK = 'org.blindfold.fixture.bank';

async function rawText(name: string): Promise<string> {
  const ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
  const u8 = await ctx.resourceManager.getRawFileContent('runner/' + name);
  return new util.TextDecoder('utf-8').decodeToString(u8);
}

// A phone whose shell answers bm from the recorded dumps and `aa start` as the real one does; `front` lists the
// app in front at each look (the last one stays).
class FakePhone {
  commands: string[] = [];
  fronts: string[];
  labels: boolean; // false: bm resolves no label (prints nothing for -l)

  constructor(fronts: string[], labels: boolean = true) {
    this.fronts = fronts;
    this.labels = labels;
  }

  async shell(cmd: string): Promise<string> {
    this.commands.push(cmd);
    if (cmd === 'bm dump -a -l') {
      return this.labels ? rawText('bm-labels.txt') : '';
    }
    if (cmd === 'bm dump -a') {
      return rawText('bm-all.txt');
    }
    if (cmd.startsWith('bm dump -n ')) {
      return rawText('bm-' + cmd.substring('bm dump -n '.length) + '.txt');
    }
    if (cmd.startsWith('aa start ')) {
      return 'start ability successfully.\n';
    }
    return '';
  }

  async front(): Promise<string> {
    return this.fronts.length > 1 ? this.fronts.shift() as string : this.fronts[0];
  }

  starts(): string[] {
    return this.commands.filter((c: string) => c.startsWith('aa start'));
  }
}

function catalog(phone: FakePhone): UiTestAppCatalog {
  return new UiTestAppCatalog((c: string) => phone.shell(c), () => phone.front(), async () => {}, AGENT);
}

// The runner's real shell and front app, as the test process has them.
async function realShell(cmd: string): Promise<string> {
  const r = await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand(cmd, 10);
  return r.stdResult ?? '';
}

async function realFront(): Promise<string> {
  try {
    return await (await Driver.create().findWindow({ active: true })).getBundleName();
  } catch (e) {
    return '';
  }
}

export default function uiTestAppsTest() {
  describe('UiTestApps', () => {
    // The planner is offered the apps a user could open, not services, and never the agent itself.
    it('the_app_list_holds_the_launchable_apps_without_services_or_the_agent', 0, async () => {
      const r = await catalog(new FakePhone([''])).list();
      expect(r.kind).assertEqual('ok');
      const apps = (r as AppListOk).apps.map((a: AppEntry) => a.app);
      expect(JSON.stringify(apps)).assertEqual(JSON.stringify([CONTACTS, BANK]));
    })

    // The model and the panel name apps as the phone does ("Contacts"), not by bundle (com.ohos.contacts).
    it('the_app_list_names_each_app_by_its_label_on_the_phone', 0, async () => {
      const r = await catalog(new FakePhone([''])).list();
      const labels = (r as AppListOk).apps.map((a: AppEntry) => a.label);
      expect(JSON.stringify(labels)).assertEqual(JSON.stringify(['Contacts', 'Demo Bank']));
    })

    it('an_app_whose_label_does_not_resolve_is_named_by_its_bundle', 0, async () => {
      const r = await catalog(new FakePhone([''], false)).list();
      const labels = (r as AppListOk).apps.map((a: AppEntry) => a.label);
      expect(JSON.stringify(labels)).assertEqual(JSON.stringify([CONTACTS, BANK]));
    })

    // On the Mate bm in the runner sees no user apps (user -2): the runner works from the list phone-runner.sh found
    // with `hdc shell` (scripts/runner-apps.mjs, recorded on the emulator).
    it('the_runner_lists_and_opens_the_apps_the_host_found_without_asking_bm', 0, async () => {
      const known = appsFromParam((await rawText('runner-apps.b64')).trim());
      expect(known !== undefined).assertTrue();
      const phone = new FakePhone([CONTACTS]);
      const c = new UiTestAppCatalog((cmd: string) => phone.shell(cmd), () => phone.front(), async () => {}, AGENT, known);
      const r = await c.list();
      const apps = (r as AppListOk).apps;
      expect(apps.find((a: AppEntry) => a.app === 'org.blindfold.fixture.chat')?.label).assertEqual('Demo Chat');
      expect(apps.find((a: AppEntry) => a.app === AGENT)).assertUndefined();
      expect((await c.open(CONTACTS)).kind).assertEqual('ok');
      expect(JSON.stringify(phone.starts()))
        .assertEqual(JSON.stringify(['aa start -b com.ohos.contacts -a com.ohos.contacts.MainAbility']));
      expect(phone.commands.filter((cmd: string) => cmd.startsWith('bm ')).length).assertEqual(0);
    })

    it('a_host_list_that_does_not_parse_leaves_the_catalog_on_bm', 0, () => {
      expect(appsFromParam('')).assertUndefined();
      expect(appsFromParam('not base64 at all!')).assertUndefined();
    })

    // open_app on Contacts opens Contacts (its main ability), not its dialer, and reports ok once it is in front.
    it('opening_an_app_starts_its_main_home_screen_ability_and_is_ok_once_it_is_in_front', 0, async () => {
      const phone = new FakePhone(['com.ohos.sceneboard', 'com.ohos.sceneboard', CONTACTS]);
      const r = await catalog(phone).open(CONTACTS);
      expect(r.kind).assertEqual('ok');
      expect(JSON.stringify(phone.starts()))
        .assertEqual(JSON.stringify(['aa start -b com.ohos.contacts -a com.ohos.contacts.MainAbility']));
    })

    // The model learns the app did not open instead of acting on the wrong screen.
    it('an_app_that_never_comes_to_the_front_fails', 0, async () => {
      const r = await catalog(new FakePhone(['com.ohos.sceneboard'])).open(BANK);
      expect(r.kind).assertEqual('failed');
    })

    // A bundle name from the model reaches the shell only when bm listed it as an app.
    it('an_app_that_is_not_installed_is_not_found_and_nothing_is_started', 0, async () => {
      const phone = new FakePhone(['']);
      const r = await catalog(phone).open('com.example.missing; rm x');
      expect(r.kind).assertEqual('not_found');
      expect(phone.starts().length).assertEqual(0);
    })

    it('the_agent_does_not_open_itself_but_the_runner_can_bring_it_forward', 0, async () => {
      const phone = new FakePhone([AGENT]);
      const c = catalog(phone);
      expect((await c.open(AGENT)).kind).assertEqual('not_found');
      expect((await c.launch(AGENT)).kind).assertEqual('ok');
      expect(JSON.stringify(phone.starts())).assertEqual(JSON.stringify(['aa start -b org.blindfold.agent -a EntryAbility']));
    })

    // A task must not drive Blindfold itself: its launcher, its screens or the helper that switches the extension.
    it('blindfolds_own_apps_are_neither_listed_nor_opened_and_the_demo_apps_are', 0, async () => {
      const phone = new FakePhone([BANK]);
      const known: Launchable[] = [
        new Launchable(AGENT, 'HouseAbility', 'House Rules'),
        new Launchable('org.blindfold.assistant', 'EntryAbility', 'Agent Assistant'),
        new Launchable('org.blindfold.helper', 'EntryAbility', 'House Rules setup'),
        new Launchable(BANK, 'EntryAbility', 'Demo Bank')
      ];
      const c = new UiTestAppCatalog((cmd: string) => phone.shell(cmd), () => phone.front(), async () => {}, AGENT, known);
      const listed = (await c.list()) as AppListOk;
      expect(JSON.stringify(listed.apps.map((a: AppEntry) => a.app))).assertEqual(JSON.stringify([BANK]));
      expect((await c.open('org.blindfold.assistant')).kind).assertEqual('not_found');
      expect((await c.open('org.blindfold.helper')).kind).assertEqual('not_found');
      expect(phone.starts().length).assertEqual(0);
      expect((await c.open(BANK)).kind).assertEqual('ok');
    })

    // On a real phone, from the test process: the list holds a stock app, and opening it brings it to the front.
    it('on_this_phone_settings_is_listed_and_opens', 0, async () => {
      const c = new UiTestAppCatalog(realShell, realFront,
        (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)), AGENT);
      const r = await c.list();
      const listed = r.kind === 'ok' ? (r as AppListOk).apps : [];
      const apps = listed.map((a: AppEntry) => a.app);
      const settings = listed.find((a: AppEntry) => a.app === 'com.ohos.settings');
      const opened = await c.open('com.ohos.settings');
      await realShell('aa force-stop com.ohos.settings');
      expect(apps.indexOf('com.ohos.settings') >= 0).assertTrue();
      expect(settings !== undefined && settings.label !== 'com.ohos.settings').assertTrue();
      expect(apps.indexOf(AGENT)).assertEqual(-1);
      expect(opened.kind).assertEqual('ok');
    })
  })
}

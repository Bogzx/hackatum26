import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry, Driver } from '@kit.TestKit';
import { fileIo } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';
import { Want } from '@kit.AbilityKit';
import { classifyField, NO_PARENT, ObserveError, RawNode, RawScreen } from 'blindfold_core';
import { AGENT_BUNDLE } from '../../../main/ets/bus/Bus';
import { LayoutRead, LayoutResult, layoutScreen, OWN_WINDOW } from '../uitest/LayoutScreen';
import { DumpLayoutSource } from '../uitest/DumpLayoutSource';
import { ScreenProbe, ScreenSource, UiTestScreenReader } from '../uitest/UiTestScreenReader';

// The UiTest screen reader: golden `uitest dumpLayout` files cut from the emulator (rawfile/uitest, synthetic demo
// data and stock apps), then one live read of another app.
const CHAT = 'org.blindfold.fixture.chat';
const SCENEBOARD = 'com.ohos.sceneboard';
const KEYBOARD = 'com.example.kikakeyboard';

async function dump(name: string): Promise<string> {
  const ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
  const u8 = await ctx.resourceManager.getRawFileContent('uitest/' + name);
  return new util.TextDecoder('utf-8').decodeToString(u8);
}

async function screenOf(name: string, app: string): Promise<LayoutRead> {
  const r: LayoutResult = layoutScreen(await dump(name), app, AGENT_BUNDLE, KEYBOARD);
  expect(r.kind).assertEqual('ok');
  return r as LayoutRead;
}

function texts(s: RawScreen): string[] {
  return s.nodes.map((n: RawNode) => n.text).filter((t: string) => t !== '');
}

function inputs(s: RawScreen): RawNode[] {
  return s.nodes.filter((n: RawNode) => n.flags.indexOf('editable') >= 0);
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((r) => {
    setTimeout(r, ms);
  });
}

// A screen of one text node; `sideways` puts it half outside the window (a page sliding in).
function screenRead(text: string, fingerprint: string, sideways: boolean = false): LayoutRead {
  const root: RawNode = { id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 360, 720], flags: [], parent: NO_PARENT };
  const node: RawNode = {
    id: 1, role: 'Text', text: text, hint: '', bounds: sideways ? [300, 100, 420, 140] : [10, 100, 200, 140],
    flags: [], parent: 0
  };
  const screen: RawScreen = { kind: 'ok', app: CHAT, nodes: [root, node] };
  const r = new LayoutRead(screen, ['root', 'Text|' + text + '#0'], false);
  r.fingerprint = fingerprint;
  return r;
}

// A window that has not drawn yet (a cold start): the root and nothing else.
function emptyRead(fingerprint: string): LayoutRead {
  const root: RawNode = { id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 360, 720], flags: [], parent: NO_PARENT };
  const screen: RawScreen = { kind: 'ok', app: CHAT, nodes: [root] };
  const r = new LayoutRead(screen, ['root'], false);
  r.fingerprint = fingerprint;
  return r;
}

// Full reads in order (the last one repeats), and a probe that tells the fingerprint of the screen as it is now.
class ScriptedScreen implements ScreenSource, ScreenProbe {
  reads: number = 0;
  probes: number = 0;
  private screens: LayoutRead[];
  private now: string[];

  constructor(screens: LayoutRead[], now: string[]) {
    this.screens = screens;
    this.now = now;
  }

  read(): Promise<LayoutResult> {
    const r = this.screens[Math.min(this.reads, this.screens.length - 1)];
    this.reads++;
    return Promise.resolve(r);
  }

  fingerprint(): Promise<string> {
    const f = this.now[Math.min(this.probes, this.now.length - 1)];
    this.probes++;
    return Promise.resolve(f);
  }
}

export default function uiTestScreenTest() {
  describe('UiTestScreen', () => {
    // The planner sees the chat as with the accessibility reader: the message text, the composer as an empty
    // editable field named by its hint, ids in reading order under their parents, and nothing of the status bar.
    it('a_chat_thread_reads_with_its_messages_and_an_empty_composer', 0, async () => {
      const r = await screenOf('chat-thread.json', CHAT);
      const s = r.screen;
      expect(s.app).assertEqual(CHAT);
      expect(texts(s).some((t: string) => t.indexOf('DE89 3704 0044 0532 0130 00') >= 0)).assertTrue();
      const fields = inputs(s);
      expect(fields.length).assertEqual(1);
      expect(fields[0].role).assertEqual('TextInput');
      expect(fields[0].text).assertEqual('');
      expect(fields[0].hint).assertEqual('Message');
      expect(fields[0].flags.indexOf('scrollable')).assertEqual(-1);
      for (let i = 0; i < s.nodes.length; i++) {
        expect(s.nodes[i].id).assertEqual(i);
        expect(s.nodes[i].parent < i).assertTrue();
      }
      expect(texts(s).indexOf('100')).assertEqual(-1);
      expect(r.keyboardShown).assertFalse();
    });

    // Without hints the sink policy could not tell the IBAN field from the name field and would ask every time.
    it('bank_form_fields_keep_the_hints_the_sink_policy_classifies_them_by', 0, async () => {
      const s = (await screenOf('bank-form.json', 'org.blindfold.fixture.bank')).screen;
      const kinds = inputs(s).map((n: RawNode) => classifyField(n, s));
      expect(JSON.stringify(kinds)).assertEqual(JSON.stringify(['name', 'iban', 'amount', 'message']));
    });

    // A PIN field shows '***' in the dump: it must count as a password field, so its text is never sent and a
    // value is never typed into it without the owner.
    it('a_pin_field_is_a_password_field', 0, async () => {
      const s = (await screenOf('settings-pin.json', 'com.ohos.settings')).screen;
      const pin = inputs(s).filter((n: RawNode) => n.role === 'TextInput');
      expect(pin.length).assertEqual(1);
      expect(pin[0].flags.indexOf('password') >= 0).assertTrue();
      expect(classifyField(pin[0], s)).assertEqual('password');
    });

    // With the keyboard up the app is still the screen: its keys are never read as the app's, but the performer
    // learns that it covers the app.
    it('the_keyboard_is_noticed_but_not_read_as_the_app', 0, async () => {
      const r = await screenOf('chat-keyboard.json', CHAT);
      expect(r.screen.app).assertEqual(CHAT);
      expect(r.keyboardShown).assertTrue();
      expect(texts(r.screen).indexOf('q')).assertEqual(-1);
      expect(inputs(r.screen).length).assertEqual(1);
    });

    // The launcher and the status bar are both the sceneboard: the launcher is listed first, so the agent sees
    // the app icons.
    it('the_home_screen_reads_the_launcher_not_the_status_bar', 0, async () => {
      const s = (await screenOf('home.json', SCENEBOARD)).screen;
      expect(texts(s).indexOf('Demo Chat') >= 0).assertTrue();
      expect(texts(s).indexOf('100')).assertEqual(-1);
    });

    it('the_agents_own_window_is_never_read', 0, async () => {
      const r = layoutScreen(await dump('chat-thread.json'), AGENT_BUNDLE, AGENT_BUNDLE, '');
      expect(r.kind).assertEqual('error');
      expect((r as ObserveError).code).assertEqual('no_window');
      expect((r as ObserveError).message).assertEqual(OWN_WINDOW);
    });

    // On the Mate a full read takes 1.5-4 s: a screen at rest is confirmed by the probe, not by a second read.
    it('a_screen_at_rest_is_confirmed_by_the_probe_without_a_second_read', 0, async () => {
      const src = new ScriptedScreen([screenRead('Hello', 'a')], ['a']);
      const r = await new UiTestScreenReader(src, src).observe();
      expect((r as RawScreen).nodes[1].text).assertEqual('Hello');
      expect(src.reads).assertEqual(1);
    });

    // A screen that changed after it was read (a reply arriving) is read again: the planner never gets the old one.
    it('a_screen_that_changed_after_the_read_is_read_again_not_published_stale', 0, async () => {
      const src = new ScriptedScreen([screenRead('Loading', 'a'), screenRead('Reply', 'b')], ['b']);
      const r = await new UiTestScreenReader(src, src).observe();
      expect((r as RawScreen).nodes[1].text).assertEqual('Reply');
      expect(src.reads).assertEqual(2);
    });

    // A page still sliding in is never taken as settled, whatever the probe says.
    it('a_page_sliding_in_is_read_again_even_when_the_probe_matches', 0, async () => {
      const src = new ScriptedScreen([screenRead('Page', 'a', true), screenRead('Page', 'b')], ['a', 'b']);
      const r = await new UiTestScreenReader(src, src).observe();
      expect(JSON.stringify((r as RawScreen).nodes[1].bounds)).assertEqual(JSON.stringify([10, 100, 200, 140]));
    });

    // A window still drawing reads as its root alone, and so does the probe: that is no screen to plan on, so it is
    // read again until the app has drawn.
    it('a_window_with_nothing_but_its_root_is_read_again_not_confirmed_by_the_probe', 0, async () => {
      const src = new ScriptedScreen([emptyRead('e'), screenRead('Hello', 'h')], ['e', 'h']);
      const r = await new UiTestScreenReader(src, src).observe();
      expect((r as RawScreen).nodes.length).assertEqual(2);
      expect((r as RawScreen).nodes[1].text).assertEqual('Hello');
    });

    // A source that cannot probe ('') settles by two equal full reads, as before.
    it('without_a_probe_two_equal_reads_settle_the_screen', 0, async () => {
      const src = new ScriptedScreen([screenRead('Hello', '')], ['']);
      const r = await new UiTestScreenReader(src, src).observe();
      expect((r as RawScreen).nodes[1].text).assertEqual('Hello');
      expect(src.reads).assertEqual(2);
    });

    it('a_broken_dump_is_a_failed_read_not_an_empty_screen', 0, () => {
      const r = layoutScreen('{"attributes": {', CHAT, AGENT_BUNDLE, '');
      expect(r.kind).assertEqual('error');
      expect((r as ObserveError).code).assertEqual('failed');
    });

    // The live route: from this test process, another app's screen, and no copy of it left on disk.
    it('observe_reads_another_app_and_leaves_no_dump_behind', 0, async () => {
      const w: Want = { bundleName: CHAT, abilityName: 'EntryAbility' };
      await abilityDelegatorRegistry.getAbilityDelegator().startAbility(w);
      await sleep(1500);
      const reader = new UiTestScreenReader(new DumpLayoutSource(Driver.create(), AGENT_BUNDLE));
      const t0 = Date.now();
      const r = await reader.observe();
      const ms = Date.now() - t0;
      console.info(`BFUIT observe ${ms} ms`);
      expect(r.kind).assertEqual('ok');
      const s = r as RawScreen;
      expect(s.app).assertEqual(CHAT);
      expect(texts(s).length > 0).assertTrue();
      expect(reader.lastRead()?.screen === s).assertTrue();
      expect(fileIo.accessSync('/data/storage/el2/base/files/uitest-layout.json')).assertFalse();
    });
  });
}

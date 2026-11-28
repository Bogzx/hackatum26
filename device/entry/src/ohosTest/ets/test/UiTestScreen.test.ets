import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry, Driver } from '@kit.TestKit';
import { fileIo } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';
import { Want } from '@kit.AbilityKit';
import { classifyField, ObserveError, RawNode, RawScreen } from 'blindfold_core';
import { AGENT_BUNDLE } from '../../../main/ets/bus/Bus';
import { LayoutRead, LayoutResult, layoutScreen, OWN_WINDOW } from '../uitest/LayoutScreen';
import { DumpLayoutSource } from '../uitest/DumpLayoutSource';
import { UiTestScreenReader } from '../uitest/UiTestScreenReader';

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

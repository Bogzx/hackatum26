import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry, Driver } from '@kit.TestKit';
import { util } from '@kit.ArkTS';
import { Want } from '@kit.AbilityKit';
import { pasteboard } from '@kit.BasicServicesKit';
import { ActionOutcome, DeviceAction, ObserveResult, RawNode, RawScreen, SCREEN_TARGET } from 'blindfold_core';
import { AGENT_BUNDLE } from '../../../main/ets/bus/Bus';
import { LayoutRead, LayoutResult, layoutScreen } from '../uitest/LayoutScreen';
import {
  findAgain, LiveTarget, sameField, UiTestActionPerformer, withoutPasteLeft
} from '../uitest/UiTestActionPerformer';
import { DumpLayoutSource } from '../uitest/DumpLayoutSource';
import { ScreenSource, UiTestScreenReader } from '../uitest/UiTestScreenReader';

// The UiTest action performer: re-finding targets on golden dumps (the Landlord thread before and after the
// keyboard came up, one session), then live actions on Demo Chat and stock Settings.
const CHAT = 'org.blindfold.fixture.chat';
const SETTINGS = 'com.ohos.settings';
const BANK = 'org.blindfold.fixture.bank';
const KEYBOARD = 'com.example.kikakeyboard';

async function read(name: string, app: string): Promise<LayoutRead> {
  const ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
  const u8 = await ctx.resourceManager.getRawFileContent('uitest/' + name);
  const r: LayoutResult = layoutScreen(new util.TextDecoder('utf-8').decodeToString(u8), app, AGENT_BUNDLE, KEYBOARD);
  return r as LayoutRead;
}

function idOf(s: RawScreen, pred: (n: RawNode) => boolean): number {
  for (const n of s.nodes) {
    if (pred(n)) {
      return n.id;
    }
  }
  return -1;
}

function composer(n: RawNode): boolean {
  return n.role === 'TextInput';
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((r) => {
    setTimeout(r, ms);
  });
}

async function start(bundle: string, ability: string): Promise<void> {
  const w: Want = { bundleName: bundle, abilityName: ability };
  await abilityDelegatorRegistry.getAbilityDelegator().startAbility(w);
  await sleep(1500);
}

// Counts the screen reads: on the Mate each one takes 1.5-4 s.
class CountingSource implements ScreenSource {
  reads: number = 0;
  private inner: ScreenSource;

  constructor(inner: ScreenSource) {
    this.inner = inner;
  }

  read(): Promise<LayoutResult> {
    this.reads++;
    return this.inner.read();
  }
}

class Rig {
  driver: Driver = Driver.create();
  source: CountingSource = new CountingSource(new DumpLayoutSource(this.driver, AGENT_BUNDLE));
  reader: UiTestScreenReader = new UiTestScreenReader(this.source);
  performer: UiTestActionPerformer = new UiTestActionPerformer(this.driver, this.reader);

  async observe(): Promise<RawScreen> {
    const r: ObserveResult = await this.reader.observe();
    expect(r.kind).assertEqual('ok');
    return r as RawScreen;
  }

  async perform(a: DeviceAction): Promise<ActionOutcome> {
    const t0 = Date.now();
    const o = await this.performer.perform(a);
    console.info(`BFUIT perform ${a.type} ${o.kind} ${Date.now() - t0} ms`);
    return o;
  }
}

function text(s: RawScreen, id: number): string {
  return s.nodes[id].text;
}

// Opens the Landlord thread from the chat list (the list is where Demo Chat starts after Back from a thread).
async function openLandlord(rig: Rig): Promise<RawScreen> {
  await start(CHAT, 'EntryAbility');
  let s = await rig.observe();
  if (idOf(s, (n: RawNode) => n.text === 'Chats') < 0) {
    await rig.perform({ type: 'back' });
    s = await rig.observe();
  }
  const row = idOf(s, (n: RawNode) => n.text === 'Landlord');
  expect(row >= 0).assertTrue();
  expect((await rig.perform({ type: 'tap', target: row })).kind).assertEqual('ok');
  return rig.observe();
}

// The Demo Bank transfer form, from a fresh start of the bank.
async function openBankForm(rig: Rig): Promise<RawScreen> {
  await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand('aa force-stop ' + BANK, 5);
  await start(BANK, 'EntryAbility');
  const s = await rig.observe();
  expect((await rig.perform({ type: 'tap', target: idOf(s, (n: RawNode) => n.text === 'New transfer') })).kind)
    .assertEqual('ok');
  return rig.observe();
}

export default function uiTestPerformTest() {
  describe('UiTestPerform', () => {
    // The keyboard moves the composer up: the action lands where the field is now, not where it was read.
    it('a_target_is_found_again_where_it_is_now', 0, async () => {
      const planned = await read('chat-thread.json', CHAT);
      const live = await read('chat-keyboard.json', CHAT);
      const id = idOf(planned.screen, composer);
      const t = findAgain(planned, live, id);
      expect(t instanceof LiveTarget).assertTrue();
      expect(JSON.stringify((t as LiveTarget).live.bounds)).assertEqual(JSON.stringify([8, 765, 637, 809]));
      expect(sameField(t as LiveTarget)).assertTrue();
    });

    // A node that left the screen, or another app in front, is never touched at its old place.
    it('a_target_that_is_gone_or_in_another_app_is_not_found', 0, async () => {
      const planned = await read('chat-thread.json', CHAT);
      const live = await read('chat-keyboard.json', CHAT);
      const title = idOf(planned.screen, (n: RawNode) => n.text === 'Landlord');
      expect(findAgain(planned, live, title).kind).assertEqual('not_found');
      const bank = await read('bank-form.json', BANK);
      expect(findAgain(planned, bank, idOf(planned.screen, composer)).kind).assertEqual('not_found');
      expect(findAgain(planned, planned, planned.screen.nodes.length).kind).assertEqual('not_found');
    });

    // The sink policy judged one field: a value is not typed into another one in its place.
    it('a_different_field_in_the_same_place_is_not_the_judged_field', 0, async () => {
      const form = (await read('bank-form.json', BANK)).screen;
      const fields = form.nodes.filter((n: RawNode) => n.flags.indexOf('editable') >= 0);
      expect(sameField(new LiveTarget(fields[1], fields[1]))).assertTrue();
      expect(sameField(new LiveTarget(fields[1], fields[0]))).assertFalse();
    });

    it('a_tap_opens_the_conversation', 0, async () => {
      const rig = new Rig();
      const s = await openLandlord(rig);
      expect(s.nodes.some((n: RawNode) => n.text.indexOf('DE89 3704 0044 0532 0130 00') >= 0)).assertTrue();
    });

    // The real value goes into the field exactly, umlauts included, and a second value replaces the first.
    it('set_text_types_the_value_and_replaces_what_was_there', 0, async () => {
      const rig = new Rig();
      let s = await openLandlord(rig);
      let id = idOf(s, composer);
      expect((await rig.perform({ type: 'set_text', target: id, value: 'Grüße 12 ß' })).kind).assertEqual('ok');
      s = await rig.observe();
      id = idOf(s, composer);
      expect(text(s, id)).assertEqual('Grüße 12 ß');
      expect((await rig.perform({ type: 'set_text', target: id, value: 'Second' })).kind).assertEqual('ok');
      s = await rig.observe();
      expect(text(s, idOf(s, composer))).assertEqual('Second');
    });

    // A typed value never stays on the system clipboard, where the keyboard's "From clipboard" strip offers it in
    // every other app (on the Mate a to-do typed into Notepad showed up in Demo Bank's form). Several lines and
    // umlauts are the values that leaked there.
    it('a_typed_value_never_stays_on_the_clipboard', 0, async () => {
      const rig = new Rig();
      const board = pasteboard.getSystemPasteboard();
      const s = await openLandlord(rig);
      const leaked: string[] = [];
      for (const value of ['plain 12', 'Grüße ß', 'call the dentist\nrenew my passport']) {
        board.clearDataSync();
        expect((await rig.perform({ type: 'set_text', target: idOf(s, composer), value: value })).kind)
          .assertEqual('ok');
        if (board.hasDataSync()) {
          leaked.push(value);
        }
      }
      expect(JSON.stringify(leaked)).assertEqual('[]');
    });

    // Typing that fails after UiTest pasted the value (the field went away mid-typing) still clears the clipboard.
    it('a_value_pasted_before_typing_failed_does_not_stay_on_the_clipboard', 0, async () => {
      const board = pasteboard.getSystemPasteboard();
      board.clearDataSync();
      let thrown = false;
      try {
        await withoutPasteLeft(async () => {
          board.setDataSync(pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, 'DE89 3704 0044 0532 0130 00'));
          throw new Error('component is gone');
        });
      } catch (e) {
        thrown = true;
      }
      expect(thrown).assertTrue();
      expect(board.hasDataSync()).assertFalse();
    });

    // What the owner copied stays on the clipboard when the value is typed as keys: only UiTest's own paste is
    // cleared.
    it('a_value_typed_as_keys_leaves_the_owners_clipboard_alone', 0, async () => {
      const rig = new Rig();
      const board = pasteboard.getSystemPasteboard();
      const s = await openLandlord(rig);
      board.setDataSync(pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, 'copied by the owner'));
      expect((await rig.perform({ type: 'set_text', target: idOf(s, composer), value: 'plain 12' })).kind)
        .assertEqual('ok');
      expect(board.hasDataSync()).assertTrue();
      board.clearDataSync();
    });

    // Typing closes the keyboard again, so the form's Review button below the fields is on the next screen.
    it('set_text_leaves_the_keyboard_down_and_the_form_visible', 0, async () => {
      const rig = new Rig();
      let s = await openBankForm(rig);
      expect((await rig.perform({ type: 'set_text', target: idOf(s, composer), value: 'x' })).kind).assertEqual('ok');
      s = await rig.observe();
      expect(rig.reader.lastRead()?.keyboardShown).assertFalse();
      expect(idOf(s, (n: RawNode) => n.text === 'Review') >= 0).assertTrue();
    });

    // A typed value costs one screen read: each read is seconds on the Mate, where typing was the slowest step of
    // the demo.
    it('set_text_reads_the_screen_once', 0, async () => {
      const rig = new Rig();
      const s = await openBankForm(rig);
      const reads = rig.source.reads;
      expect((await rig.perform({ type: 'set_text', target: idOf(s, composer), value: 'x' })).kind).assertEqual('ok');
      expect(rig.source.reads - reads).assertEqual(1);
    });

    // The same with the keyboard up before typing (a tap into the field): it is closed without reading the screen.
    it('set_text_with_the_keyboard_up_reads_the_screen_once', 0, async () => {
      const rig = new Rig();
      let s = await openBankForm(rig);
      const field = s.nodes[idOf(s, composer)].bounds;
      await rig.driver.click(Math.round((field[0] + field[2]) / 2), Math.round((field[1] + field[3]) / 2));
      await sleep(1000);
      s = await rig.observe();
      expect(rig.reader.lastRead()?.keyboardShown).assertTrue();
      const reads = rig.source.reads;
      expect((await rig.perform({ type: 'set_text', target: idOf(s, composer), value: 'y' })).kind).assertEqual('ok');
      expect(rig.source.reads - reads).assertEqual(1);
      s = await rig.observe();
      expect(rig.reader.lastRead()?.keyboardShown).assertFalse();
      expect(text(s, idOf(s, composer))).assertEqual('y');
    });

    // The keyboard is up over the app (a tap into a field); the next tap first closes it, then lands on its target.
    it('a_tap_with_the_keyboard_up_closes_it_first', 0, async () => {
      const rig = new Rig();
      let s = await openBankForm(rig);
      const field = s.nodes[idOf(s, composer)].bounds;
      await rig.driver.click(Math.round((field[0] + field[2]) / 2), Math.round((field[1] + field[3]) / 2));
      await sleep(1000);
      s = await rig.observe();
      expect(rig.reader.lastRead()?.keyboardShown).assertTrue();
      const back = idOf(s, (n: RawNode) => n.text === '‹ Back');
      expect((await rig.perform({ type: 'tap', target: back })).kind).assertEqual('ok');
      s = await rig.observe();
      expect(idOf(s, (n: RawNode) => n.text === 'New transfer') >= 0).assertTrue();
      expect(rig.reader.lastRead()?.keyboardShown).assertFalse();
    });

    it('set_text_on_a_label_fails', 0, async () => {
      const rig = new Rig();
      const s = await openLandlord(rig);
      const title = idOf(s, (n: RawNode) => n.text === 'Landlord');
      expect((await rig.perform({ type: 'set_text', target: title, value: 'x' })).kind).assertEqual('failed');
    });

    // The screen changed after it was read: the planned node is not touched.
    it('an_action_on_a_screen_that_changed_touches_nothing', 0, async () => {
      const rig = new Rig();
      const s = await openLandlord(rig);
      const title = idOf(s, (n: RawNode) => n.text === 'Landlord');
      await rig.driver.pressBack();
      await sleep(800);
      expect((await rig.perform({ type: 'tap', target: title })).kind).assertEqual('not_found');
    });

    // A scroll that moves the content is ok; one at the end of the content says nothing moved, so the planner
    // does not repeat it.
    it('scroll_moves_the_settings_list_and_reports_the_end', 0, async () => {
      const rig = new Rig();
      await start(SETTINGS, 'com.ohos.settings.MainAbility');
      await rig.observe();
      await rig.perform({ type: 'scroll', target: SCREEN_TARGET, direction: 'up' });
      await rig.observe();
      const atTop = await rig.perform({ type: 'scroll', target: SCREEN_TARGET, direction: 'up' });
      expect(atTop.kind).assertEqual('failed');
      await rig.observe();
      expect((await rig.perform({ type: 'scroll', target: SCREEN_TARGET, direction: 'down' })).kind).assertEqual('ok');
    });

    it('home_leaves_the_app_for_the_launcher', 0, async () => {
      const rig = new Rig();
      await start(CHAT, 'EntryAbility');
      await rig.observe();
      expect((await rig.perform({ type: 'home' })).kind).assertEqual('ok');
      const s = await rig.observe();
      expect(s.app).assertEqual('com.ohos.sceneboard');
      expect(s.nodes.some((n: RawNode) => n.text === 'Demo Chat')).assertTrue();
    });
  });
}

import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry, Driver } from '@kit.TestKit';
import { Want } from '@kit.AbilityKit';
import { util } from '@kit.ArkTS';
import { defaultWords, ObserveResult, RawNode, RawScreen, SCREEN_TARGET } from 'blindfold_core';
import { AGENT_BUNDLE } from '../../../main/ets/bus/Bus';
import {
  DriverLookupSource, Found, lookupScreen, withInnerKeys, withWrapperKeys, Wrapper
} from '../uitest/DriverLookupSource';
import { DumpLayoutSource } from '../uitest/DumpLayoutSource';
import { LayoutRead } from '../uitest/LayoutScreen';
import { UiTestActionPerformer } from '../uitest/UiTestActionPerformer';
import { UiTestScreenReader } from '../uitest/UiTestScreenReader';

// The Mate's read strategy (per-type Driver lookups, few properties), run on the emulator against the dump
// strategy on the same screen, and driving the performer.
const CHAT = 'org.blindfold.fixture.chat';
const CONTACTS = 'com.ohos.contacts';
const SETTINGS = 'com.ohos.settings';
const CONTROLS = ['Toggle', 'Checkbox', 'Radio', 'Slider'];
const ROLES = ['Text', 'Button', 'TextInput', 'TextArea', 'SearchField'];

function sleep(ms: number): Promise<void> {
  return new Promise<void>((r) => {
    setTimeout(r, ms);
  });
}

async function shell(cmd: string): Promise<void> {
  await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand(cmd, 5);
}

function idOf(s: RawScreen, pred: (n: RawNode) => boolean): number {
  for (const n of s.nodes) {
    if (pred(n)) {
      return n.id;
    }
  }
  return -1;
}

async function observe(reader: UiTestScreenReader): Promise<RawScreen> {
  const r: ObserveResult = await reader.observe();
  expect(r.kind).assertEqual('ok');
  return r as RawScreen;
}

// The Landlord thread of a freshly started Demo Chat, opened through the given reader and performer.
async function openLandlord(reader: UiTestScreenReader, performer: UiTestActionPerformer): Promise<RawScreen> {
  await shell('aa force-stop ' + CHAT);
  const w: Want = { bundleName: CHAT, abilityName: 'EntryAbility' };
  await abilityDelegatorRegistry.getAbilityDelegator().startAbility(w);
  await sleep(1500);
  const list = await observe(reader);
  const row = idOf(list, (n: RawNode) => n.text === 'Landlord');
  expect(row >= 0).assertTrue();
  expect((await performer.perform({ type: 'tap', target: row })).kind).assertEqual('ok');
  return observe(reader);
}

function labelled(s: RawScreen): string[] {
  return s.nodes.filter((n: RawNode) => ROLES.indexOf(n.role) >= 0 && (n.text !== '' || n.hint !== ''))
    .map((n: RawNode) => `${n.role}|${n.text}|${n.hint}`).sort();
}

// Settings' Display & brightness page, opened through the given reader and performer.
async function openDisplay(reader: UiTestScreenReader, performer: UiTestActionPerformer): Promise<RawScreen> {
  await shell('aa force-stop ' + SETTINGS);
  await shell(`aa start -b ${SETTINGS} -a com.ohos.settings.MainAbility`);
  await sleep(2500);
  const main = await observe(reader);
  const row = idOf(main, (n: RawNode) => n.text === 'Display & brightness');
  expect(row >= 0).assertTrue();
  expect((await performer.perform({ type: 'tap', target: row })).kind).assertEqual('ok');
  await sleep(1500);
  return observe(reader);
}

function controls(s: RawScreen): string[] {
  return s.nodes.filter((n: RawNode) => CONTROLS.indexOf(n.role) >= 0)
    .map((n: RawNode) => `${n.role}|${n.flags.indexOf('checked') >= 0 ? 'on' : 'off'}`).sort();
}

function withHint(s: RawScreen, role: string, hint: string): RawNode[] {
  return s.nodes.filter((n: RawNode) => n.role === role && n.hint === hint);
}

// Cut from device-b's dump of the Mate's stock Calendar new-event form: the text-less Buttons and the keyed
// __Common__ components, with what the source reads of them (type, text, bounds, key).
class MateComponent {
  type: string = '';
  text: string = '';
  key: string = '';
  bounds: number[] = [];
}

class MateCut {
  screen: number[] = [];
  buttons: MateComponent[] = [];
  wrappers: MateComponent[] = [];
}

async function mateCut(name: string): Promise<MateCut> {
  const ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
  const u8 = await ctx.resourceManager.getRawFileContent('uitest/' + name);
  return JSON.parse(new util.TextDecoder('utf-8').decodeToString(u8)) as MateCut;
}

export default function uiTestLookupTest() {
  describe('UiTestLookup', () => {
    // The planner gets the thread's messages, the composer as an empty field named by its hint, and nothing of
    // the status bar.
    it('a_lookup_read_shows_the_thread_and_its_composer', 0, async () => {
      const driver = Driver.create();
      const reader = new UiTestScreenReader(new DriverLookupSource(driver, AGENT_BUNDLE, defaultWords()));
      const s = await openLandlord(reader, new UiTestActionPerformer(driver, reader));
      const t0 = Date.now();
      const r = await reader.readNow();
      console.info(`BFUIT lookup read ${Date.now() - t0} ms, ${(r as LayoutRead).screen.nodes.length} nodes`);
      expect(s.app).assertEqual(CHAT);
      expect(s.nodes.some((n: RawNode) => n.text.indexOf('DE89 3704 0044 0532 0130 00') >= 0)).assertTrue();
      const field = s.nodes[idOf(s, (n: RawNode) => n.role === 'TextInput')];
      expect(field.hint).assertEqual('Message');
      expect(field.flags.indexOf('editable') >= 0).assertTrue();
      expect(s.nodes.some((n: RawNode) => n.text === '100')).assertFalse();
    });

    // Switching the strategy loses no text the planner would see: the same labelled nodes as the dump.
    it('a_lookup_read_has_every_text_the_dump_has', 0, async () => {
      const driver = Driver.create();
      const lookup = new UiTestScreenReader(new DriverLookupSource(driver, AGENT_BUNDLE, defaultWords()));
      await openLandlord(lookup, new UiTestActionPerformer(driver, lookup));
      const dump = new UiTestScreenReader(new DumpLayoutSource(driver, AGENT_BUNDLE));
      const viaLookup = labelled(await observe(lookup));
      expect(JSON.stringify(viaLookup)).assertEqual(JSON.stringify(labelled(await observe(dump))));
    });

    // The probe that spares the Mate a second full read per step: it matches a read of a screen at rest, and a
    // text typed into the field (no count changes) makes it differ.
    it('the_probe_matches_a_screen_at_rest_and_notices_a_typed_text', 0, async () => {
      const driver = Driver.create();
      const lookup = new DriverLookupSource(driver, AGENT_BUNDLE, defaultWords());
      const reader = new UiTestScreenReader(lookup, lookup);
      const performer = new UiTestActionPerformer(driver, reader);
      const s = await openLandlord(reader, performer);
      const read = await lookup.read() as LayoutRead;
      const t0 = Date.now();
      const probe = await lookup.fingerprint();
      console.info(`BFUIT probe ${Date.now() - t0} ms`);
      expect(read.fingerprint !== '').assertTrue();
      expect(probe).assertEqual(read.fingerprint);
      const composer = idOf(s, (n: RawNode) => n.role === 'TextInput');
      expect((await performer.perform({ type: 'set_text', target: composer, value: 'x' })).kind).assertEqual('ok');
      expect(await lookup.fingerprint() === read.fingerprint).assertFalse();
    });

    // The performer works on lookup reads too: a value typed into the field and read back, a second one
    // replacing it.
    it('typing_works_through_a_lookup_read', 0, async () => {
      const driver = Driver.create();
      const reader = new UiTestScreenReader(new DriverLookupSource(driver, AGENT_BUNDLE, defaultWords()));
      const performer = new UiTestActionPerformer(driver, reader);
      let s = await openLandlord(reader, performer);
      const composer = (n: RawNode) => n.role === 'TextInput';
      expect((await performer.perform({ type: 'set_text', target: idOf(s, composer), value: 'Grüße' })).kind)
        .assertEqual('ok');
      s = await observe(reader);
      expect((await performer.perform({ type: 'set_text', target: idOf(s, composer), value: 'Zwei' })).kind)
        .assertEqual('ok');
      s = await observe(reader);
      expect(s.nodes[idOf(s, composer)].text).assertEqual('Zwei');
    });

    // Stock Contacts' add and more buttons are icons without text: their developer keys name them, so the planner
    // can tell "add a contact" from "more" (golden 7).
    it('icon_buttons_are_named_by_their_developer_key', 0, async () => {
      const driver = Driver.create();
      const reader = new UiTestScreenReader(new DriverLookupSource(driver, AGENT_BUNDLE, defaultWords()));
      const performer = new UiTestActionPerformer(driver, reader);
      await shell('aa force-stop ' + CONTACTS);
      await shell(`aa start -b ${CONTACTS} -a com.ohos.contacts.MainAbility`);
      await sleep(2500);
      let s = await observe(reader);
      const tabs = s.nodes.filter((n: RawNode) => n.text === 'Contacts');
      expect(tabs.length > 0).assertTrue();
      expect((await performer.perform({ type: 'tap', target: tabs[tabs.length - 1].id })).kind).assertEqual('ok');
      s = await observe(reader);
      const hints = s.nodes.filter((n: RawNode) => n.role === 'Button' && n.text === '').map((n: RawNode) => n.hint);
      expect(hints.indexOf('contact list contacts title guide') >= 0).assertTrue();
      expect(hints.indexOf('contact list contacts more') >= 0).assertTrue();
    });

    // "make the screen brighter" and "turn on WLAN" need the page's slider, switches and icon buttons: switches and
    // icons named by their developer key, switches with their on/off state, the slider with its value.
    it('switches_sliders_and_icon_images_are_read_with_their_names_and_state', 0, async () => {
      const driver = Driver.create();
      const reader = new UiTestScreenReader(new DriverLookupSource(driver, AGENT_BUNDLE, defaultWords()));
      const s = await openDisplay(reader, new UiTestActionPerformer(driver, reader));
      const t0 = Date.now();
      const r = await reader.readNow();
      console.info(`BFUIT lookup read display ${Date.now() - t0} ms, ${(r as LayoutRead).screen.nodes.length} nodes`);
      const slider = s.nodes.filter((n: RawNode) => n.role === 'Slider');
      expect(slider.length).assertEqual(1);
      expect(slider[0].text !== '').assertTrue();
      const toggle = withHint(s, 'Toggle', 'automatic adjust toggle');
      expect(toggle.length).assertEqual(1);
      expect(toggle[0].flags.indexOf('checkable') >= 0).assertTrue();
      expect(toggle[0].flags.indexOf('clickable') >= 0).assertTrue();
      const plus = withHint(s, 'Image', 'brightness plus image');
      expect(plus.length).assertEqual(1);
      expect(plus[0].flags.indexOf('clickable') >= 0).assertTrue();
    });

    // The on/off state the planner gets is the phone's: the same switches and sliders, in the same states, as the
    // dump of the same page.
    it('a_lookup_read_has_every_switch_and_slider_the_dump_has', 0, async () => {
      const driver = Driver.create();
      const lookup = new UiTestScreenReader(new DriverLookupSource(driver, AGENT_BUNDLE, defaultWords()));
      const viaLookup = controls(await openDisplay(lookup, new UiTestActionPerformer(driver, lookup)));
      const dump = new UiTestScreenReader(new DumpLayoutSource(driver, AGENT_BUNDLE));
      const viaDump = controls(await observe(dump));
      expect(viaDump.length > 0).assertTrue();
      expect(JSON.stringify(viaLookup)).assertEqual(JSON.stringify(viaDump));
    });

    // "scroll down" on a page with a slider scrolls the page, not the slider: the brightness stays where it was.
    it('a_screen_scroll_on_a_page_with_a_slider_scrolls_the_page_not_the_slider', 0, async () => {
      const driver = Driver.create();
      const reader = new UiTestScreenReader(new DriverLookupSource(driver, AGENT_BUNDLE, defaultWords()));
      const performer = new UiTestActionPerformer(driver, reader);
      const before = await openDisplay(reader, performer);
      const slider = (s: RawScreen) => s.nodes.filter((n: RawNode) => n.role === 'Slider').map((n: RawNode) => n.text);
      expect(slider(before).length).assertEqual(1);
      const r = await performer.perform({ type: 'scroll', target: SCREEN_TARGET, direction: 'down' });
      expect(r.kind).assertEqual('ok');
      const after = await observe(reader);
      const moved = slider(after);
      expect(moved.length === 0 || moved[0] === slider(before)[0]).assertTrue();
      // A swipe inside the slider moves the page by at most the slider's height; a page scroll moves it further.
      const top = (s: RawScreen) => s.nodes.filter((n: RawNode) => n.text === 'Dark mode').map((n: RawNode) => n.bounds[1]);
      const sliderBounds = before.nodes.filter((n: RawNode) => n.role === 'Slider')[0].bounds;
      const shift = top(before)[0] - (top(after).length > 0 ? top(after)[0] : -10000);
      console.info(`BFSCROLL page moved ${shift} px, slider ${sliderBounds[3] - sliderBounds[1]} px tall`);
      expect(shift > sliderBounds[3] - sliderBounds[1]).assertTrue();
    });

    // On the Mate, Calendar's cancel and save are icon buttons without a key; the key sits on the custom
    // component wrapped around each (same bounds). They take it, so the planner can tell cancel from save (golden 8).
    it('icon_buttons_take_the_key_of_the_component_wrapped_around_them', 0, async () => {
      const cut = await mateCut('mate-calendar-icon-buttons.json');
      const found = cut.buttons.map((c: MateComponent) => new Found(c.type, c.text, '', c.bounds, false, c.key));
      const wrappers = cut.wrappers.map((c: MateComponent) => new Wrapper(c.key, c.bounds));
      const s = lookupScreen('com.huawei.hmos.calendar', cut.screen, withWrapperKeys(found, wrappers), false,
        defaultWords()).screen as RawScreen;
      const hints = s.nodes.filter((n: RawNode) => n.role === 'Button').map((n: RawNode) => n.hint);
      expect(hints.length).assertEqual(2);
      expect(hints[0]).assertEqual('add agenda cancel');
      expect(hints[1] !== '' && hints[1] !== hints[0]).assertTrue();
    });

    // On the Mate, Contacts' new-contact sheet has cancel and save as icon buttons without a key; each key sits on
    // the one SymbolGlyph inside the button. They take it, so the planner can save the contact (golden 7). The icon
    // buttons with nothing keyed inside stay unnamed.
    it('icon_buttons_take_the_key_of_the_one_keyed_component_inside_them', 0, async () => {
      const cut = await mateCut('mate-contacts-icon-buttons.json');
      const found = cut.buttons.map((c: MateComponent) => new Found(c.type, c.text, '', c.bounds, false, c.key));
      const inner = cut.wrappers.map((c: MateComponent) => new Wrapper(c.key, c.bounds));
      const s = lookupScreen('com.huawei.hmos.contacts', cut.screen, withInnerKeys(found, inner), false,
        defaultWords()).screen as RawScreen;
      const hints = s.nodes.filter((n: RawNode) => n.role === 'Button').map((n: RawNode) => n.hint);
      expect(hints.length).assertEqual(6);
      expect(hints[0]).assertEqual('cancel');
      expect(hints[1]).assertEqual('save');
      expect(hints.slice(2).every((h: string) => h === '')).assertTrue();
    });
  });
}

import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry, Driver } from '@kit.TestKit';
import { util } from '@kit.ArkTS';
import { defaultWords, ObserveResult, RawNode, RawScreen, SCREEN_TARGET } from 'blindfold_core';
import { AGENT_BUNDLE } from '../../../main/ets/bus/Bus';
import { DriverLookupSource, Found, lookupScreen } from '../uitest/DriverLookupSource';
import { LayoutRead } from '../uitest/LayoutScreen';
import { UiTestActionPerformer } from '../uitest/UiTestActionPerformer';
import { UiTestScreenReader } from '../uitest/UiTestScreenReader';

// Date and time pickers on the lookup read: the planner sees each picker with its value and, under it, the items
// of every column, the current one selected and the others tappable (a tap selects the item; golden 8 sets the
// dinner's day and hour this way on the Mate's Calendar).
const SETTINGS = 'com.ohos.settings';

function sleep(ms: number): Promise<void> {
  return new Promise<void>((r) => {
    setTimeout(r, ms);
  });
}

async function shell(cmd: string): Promise<void> {
  await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand(cmd, 5);
}

async function observe(reader: UiTestScreenReader): Promise<RawScreen> {
  const r: ObserveResult = await reader.observe();
  expect(r.kind).assertEqual('ok');
  return r as RawScreen;
}

function first(s: RawScreen, pred: (n: RawNode) => boolean): RawNode | undefined {
  return s.nodes.find(pred);
}

function selectedUnder(s: RawScreen, picker: RawNode): string[] {
  return s.nodes.filter((n: RawNode) => n.parent === picker.id && n.flags.indexOf('selected') >= 0)
    .map((n: RawNode) => n.text);
}

// Cut from device-b's dump of the Mate's Calendar start-time dialog after a tap on day 30: the two pickers, the
// Texts and Buttons inside them (item: a descendant of a picker), with what the source reads (type, text, bounds)
// and the phone's clickable flag, and the form's End time behind the dialog, which lies within the TimePicker's
// bounds but is not part of it.
class MateItem {
  type: string = '';
  text: string = '';
  bounds: number[] = [];
  clickable: string = '';
  item: boolean = false;
}

class MatePickerCut {
  screen: number[] = [];
  pickers: MateItem[] = [];
  buttons: MateItem[] = [];
  texts: MateItem[] = [];
}

async function pickerCut(): Promise<MatePickerCut> {
  const ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
  const u8 = await ctx.resourceManager.getRawFileContent('uitest/mate-calendar-picker.json');
  return JSON.parse(new util.TextDecoder('utf-8').decodeToString(u8)) as MatePickerCut;
}

// Settings > System > Date & time, with "Set automatically" off so the Time row opens a TimePicker.
async function openDateTime(reader: UiTestScreenReader, performer: UiTestActionPerformer): Promise<RawScreen> {
  await shell('aa force-stop ' + SETTINGS);
  await shell(`aa start -b ${SETTINGS} -a com.ohos.settings.MainAbility`);
  await sleep(2500);
  let s = await observe(reader);
  for (let i = 0; i < 3 && first(s, (n: RawNode) => n.text === 'System') === undefined; i++) {
    expect((await performer.perform({ type: 'scroll', target: SCREEN_TARGET, direction: 'down' })).kind)
      .assertEqual('ok');
    s = await observe(reader);
  }
  const tapText = async (text: string): Promise<RawScreen> => {
    const n = first(s, (x: RawNode) => x.text === text);
    expect(n !== undefined).assertTrue();
    expect((await performer.perform({ type: 'tap', target: (n as RawNode).id })).kind).assertEqual('ok');
    await sleep(1500);
    return observe(reader);
  };
  s = await tapText('System');
  s = await tapText('Date & time');
  return s;
}

// The switch on the "Set automatically" row: the Toggle level with that text.
function autoToggle(s: RawScreen): RawNode {
  const label = first(s, (n: RawNode) => n.text === 'Set automatically') as RawNode;
  const t = first(s, (n: RawNode) => n.role === 'Toggle' && n.bounds[1] < label.bounds[3] + 20 &&
    n.bounds[3] > label.bounds[1]);
  expect(t !== undefined).assertTrue();
  return t as RawNode;
}

// The item just below the selected hour, in the hour column (the leftmost).
function hourBelow(s: RawScreen, picker: RawNode): RawNode {
  const hour = first(s, (n: RawNode) => n.parent === picker.id && n.flags.indexOf('selected') >= 0) as RawNode;
  const next = first(s, (n: RawNode) => n.parent === picker.id && n.bounds[0] === hour.bounds[0] &&
    n.bounds[1] === hour.bounds[3]);
  expect(next !== undefined).assertTrue();
  return next as RawNode;
}

// Turns "Set automatically" back on from a fresh Date & time page: a test that failed may have left the time dialog
// open, and with a dialog open the read holds only the dialog.
async function restoreAuto(reader: UiTestScreenReader, performer: UiTestActionPerformer): Promise<void> {
  const s = await openDateTime(reader, performer);
  if (autoToggle(s).flags.indexOf('checked') < 0) {
    await performer.perform({ type: 'tap', target: autoToggle(s).id });
  }
}

// Settings' time picker open on a lookup reader that has the source as its probe, as the runner has it; `body` gets
// the read with the picker and returns the screen it leaves (the dialog is then cancelled and "Set automatically"
// put back as it was).
async function onTimePicker(body: (s: RawScreen, reader: UiTestScreenReader, performer: UiTestActionPerformer,
  lookup: DriverLookupSource) => Promise<RawScreen>): Promise<void> {
  const driver = Driver.create();
  const lookup = new DriverLookupSource(driver, AGENT_BUNDLE, defaultWords());
  const reader = new UiTestScreenReader(lookup, lookup);
  const performer = new UiTestActionPerformer(driver, reader);
  let s = await openDateTime(reader, performer);
  const wasAuto = autoToggle(s).flags.indexOf('checked') >= 0;
  try {
    if (wasAuto) {
      expect((await performer.perform({ type: 'tap', target: autoToggle(s).id })).kind).assertEqual('ok');
      await sleep(1000);
      s = await observe(reader);
    }
    const row = first(s, (n: RawNode) => n.text === 'Time') as RawNode;
    expect((await performer.perform({ type: 'tap', target: row.id })).kind).assertEqual('ok');
    await sleep(1500);
    s = await observe(reader);
    expect(first(s, (n: RawNode) => n.role === 'TimePicker') !== undefined).assertTrue();
    s = await body(s, reader, performer, lookup);
    const cancel = first(s, (n: RawNode) => n.text === 'Cancel') as RawNode;
    expect((await performer.perform({ type: 'tap', target: cancel.id })).kind).assertEqual('ok');
    await sleep(1000);
  } finally {
    if (wasAuto) {
      await restoreAuto(reader, performer);
    }
    await shell('aa force-stop ' + SETTINGS);
  }
}

export default function uiTestPickersTest() {
  describe('UiTestPickers', () => {
    // The Mate's Calendar time dialog: the planner sees the date picker and the time picker with their values, and
    // each column's current item marked selected (the item the phone does not offer as a tap target); the empty
    // padding items and the selection frame's buttons are left out.
    it('pickers_show_their_value_and_the_selected_item_of_every_column', 0, async () => {
      const cut = await pickerCut();
      const found = cut.pickers.concat(cut.buttons).concat(cut.texts)
        .map((c: MateItem) => new Found(c.type, c.text, '', c.bounds, false, '', false, false, c.item));
      const s = lookupScreen('com.huawei.hmos.calendar', cut.screen, found, false, defaultWords()).screen as RawScreen;
      const date = first(s, (n: RawNode) => n.role === 'DatePicker') as RawNode;
      const time = first(s, (n: RawNode) => n.role === 'TimePicker') as RawNode;
      expect(date.text).assertEqual('Nov302026');
      expect(time.text).assertEqual('PM 8:00');
      const phoneSelected = (p: MateItem) => cut.texts.filter((t: MateItem) => t.item && t.clickable === 'false' &&
        t.bounds[0] >= p.bounds[0] && t.bounds[2] <= p.bounds[2]).map((t: MateItem) => t.text);
      expect(JSON.stringify(selectedUnder(s, date))).assertEqual(JSON.stringify(phoneSelected(cut.pickers[0])));
      expect(JSON.stringify(selectedUnder(s, time))).assertEqual(JSON.stringify(phoneSelected(cut.pickers[1])));
      const items = s.nodes.filter((n: RawNode) => n.parent === date.id || n.parent === time.id);
      expect(items.every((n: RawNode) => n.role === 'Text' && n.text !== '')).assertTrue();
      expect(items.filter((n: RawNode) => n.flags.indexOf('selected') < 0)
        .every((n: RawNode) => n.flags.indexOf('clickable') >= 0)).assertTrue();
      expect(s.nodes.filter((n: RawNode) => n.role === 'Button').length).assertEqual(0);
      const end = cut.texts.filter((t: MateItem) => !t.item)[0].text;
      expect(items.some((n: RawNode) => n.text === end)).assertFalse();
      expect(s.nodes.filter((n: RawNode) => n.text === end && n.parent === 0).length).assertEqual(1);
    });

    // On a live TimePicker the value read is the phone's (hour and minute columns give the picker's text), and a
    // tap on another hour selects it: the next read shows the new hour selected and the picker's value changed.
    it('a_tap_on_a_picker_item_selects_it_in_the_next_lookup_read', 0, async () => {
      await onTimePicker(async (s: RawScreen, reader: UiTestScreenReader, performer: UiTestActionPerformer) => {
        const picker = first(s, (n: RawNode) => n.role === 'TimePicker') as RawNode;
        const before = selectedUnder(s, picker);
        expect(before.length).assertEqual(2);
        expect(before.join(':')).assertEqual(picker.text);
        const next = hourBelow(s, picker);
        expect((await performer.perform({ type: 'tap', target: next.id })).kind).assertEqual('ok');
        await sleep(1000);
        const now = await observe(reader);
        const after = first(now, (n: RawNode) => n.role === 'TimePicker') as RawNode;
        expect(selectedUnder(now, after)[0]).assertEqual(next.text);
        expect(after.text).assertEqual(next.text + ':' + before[1]);
        return now;
      });
    });

    // The runner settles a step with the probe instead of a second full read. Turning a picker changes its value
    // and no count, so the probe must tell: else the planner gets the time it had before the turn (golden 8).
    it('the_probe_matches_a_picker_at_rest_and_notices_it_turned', 0, async () => {
      await onTimePicker(async (s: RawScreen, reader: UiTestScreenReader, performer: UiTestActionPerformer,
        lookup: DriverLookupSource) => {
        const read = await lookup.read() as LayoutRead;
        expect(read.fingerprint !== '').assertTrue();
        expect(await lookup.fingerprint()).assertEqual(read.fingerprint);
        const next = hourBelow(s, first(s, (n: RawNode) => n.role === 'TimePicker') as RawNode);
        expect((await performer.perform({ type: 'tap', target: next.id })).kind).assertEqual('ok');
        await sleep(1000);
        expect(await lookup.fingerprint() === read.fingerprint).assertFalse();
        return observe(reader);
      });
    });

    // With a dialog open only the dialog is read: the time dialog's picker and buttons, none of the Date & time rows
    // behind it, which take no taps while it is open (on the Mate the covered screen held most of the nodes).
    it('with_a_dialog_open_only_the_dialog_is_read', 0, async () => {
      await onTimePicker(async (s: RawScreen) => {
        expect(first(s, (n: RawNode) => n.text === 'Cancel') !== undefined).assertTrue();
        expect(first(s, (n: RawNode) => n.text === 'Set automatically') === undefined).assertTrue();
        expect(first(s, (n: RawNode) => n.role === 'Toggle') === undefined).assertTrue();
        return s;
      });
    });
  });
}

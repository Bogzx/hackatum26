import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry, Driver } from '@kit.TestKit';
import { Want } from '@kit.AbilityKit';
import { ObserveResult, RawNode, RawScreen } from 'blindfold_core';
import { AGENT_BUNDLE } from '../../../main/ets/bus/Bus';
import { DriverLookupSource } from '../uitest/DriverLookupSource';
import { DumpLayoutSource } from '../uitest/DumpLayoutSource';
import { LayoutRead } from '../uitest/LayoutScreen';
import { UiTestActionPerformer } from '../uitest/UiTestActionPerformer';
import { UiTestScreenReader } from '../uitest/UiTestScreenReader';

// The Mate's read strategy (per-type Driver lookups, few properties), run on the emulator against the dump
// strategy on the same screen, and driving the performer.
const CHAT = 'org.blindfold.fixture.chat';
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

export default function uiTestLookupTest() {
  describe('UiTestLookup', () => {
    // The planner gets the thread's messages, the composer as an empty field named by its hint, and nothing of
    // the status bar.
    it('a_lookup_read_shows_the_thread_and_its_composer', 0, async () => {
      const driver = Driver.create();
      const reader = new UiTestScreenReader(new DriverLookupSource(driver, AGENT_BUNDLE));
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
      const lookup = new UiTestScreenReader(new DriverLookupSource(driver, AGENT_BUNDLE));
      await openLandlord(lookup, new UiTestActionPerformer(driver, lookup));
      const dump = new UiTestScreenReader(new DumpLayoutSource(driver, AGENT_BUNDLE));
      const viaLookup = labelled(await observe(lookup));
      expect(JSON.stringify(viaLookup)).assertEqual(JSON.stringify(labelled(await observe(dump))));
    });

    // The performer works on lookup reads too: a value typed into the field and read back, a second one
    // replacing it.
    it('typing_works_through_a_lookup_read', 0, async () => {
      const driver = Driver.create();
      const reader = new UiTestScreenReader(new DriverLookupSource(driver, AGENT_BUNDLE));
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
  });
}

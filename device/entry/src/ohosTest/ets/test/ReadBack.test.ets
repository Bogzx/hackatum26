import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { ActionOutcome, defaultWords, DeviceAction, OutcomeFailed, RawNode, RawScreen } from 'blindfold_core';
import { A11yActionPerformer } from '../../../main/ets/agent/A11yActionPerformer';
import { A11yScreenReader } from '../../../main/ets/agent/A11yScreenReader';
import { ScreenCache } from '../../../main/ets/agent/ScreenCache';
import { enableExtension, observe, observeApp, perform, shows } from './BusDebug';
import { FakeContext, FakeElement, asContext, element } from './FakeA11y';

// Stock Contacts (com.ohos.contacts): its Phone tab's number field (there once a key is pressed) shows the app's own
// state and ignores a typed text. Stock Settings' search page: an ArkUI SearchField, which takes a typed text only
// once clicked. A field that takes it at once: EmptyField's bank form test. Needs the demo installed
// (scripts/install-demo.sh).
const CONTACTS = 'com.ohos.contacts';
const PERMISSIONS = 'com.ohos.permissionmanager';
const SETTINGS = 'com.ohos.settings';

const AGENT = 'org.blindfold.agent';
const WORDS = defaultWords();

// A field that takes a typed text and shows it its own way: a password field shows dots, an amount field adds its
// currency.
class ShowsOwnWay extends FakeElement {
  show: (typed: string) => string;

  constructor(attrs: Record<string, Object>, show: (typed: string) => string) {
    super(attrs, []);
    this.show = show;
  }

  performAction(name: string, args?: Record<string, string>): Promise<void> {
    const done = super.performAction(name, args);
    if (name === 'setText' && args !== undefined) {
      this.attrs['text'] = this.show(String(this.attrs['text']));
    }
    return done;
  }
}

// Types `value` into `field` (read first, as the agent does) and returns the outcome.
async function typeIntoFake(field: FakeElement, value: string): Promise<ActionOutcome> {
  const root = element(3, 'root', { 'bundleName': 'org.example.app' }, [field]);
  const ctx = new FakeContext(root);
  const cache = new ScreenCache();
  const performer = new A11yActionPerformer(asContext(ctx), cache);
  await new A11yScreenReader(asContext(ctx), cache, AGENT, WORDS).observe();
  const type: DeviceAction = { type: 'set_text', target: 1, value: value };
  return performer.perform(type);
}

function fieldAttrs(extra: Record<string, Object>): Record<string, Object> {
  const attrs: Record<string, Object> = element(21, 'TextInput', extra, []).attrs;
  attrs['editable'] = true;
  return attrs;
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function editable(screen: RawScreen): RawNode | undefined {
  return screen.nodes.find((n: RawNode) => n.flags.indexOf('editable') >= 0);
}

async function tapText(screen: RawScreen, text: string): Promise<void> {
  const node = screen.nodes.find((n: RawNode) => n.text === text && n.flags.indexOf('clickable') >= 0);
  if (node !== undefined) {
    const tap: DeviceAction = { type: 'tap', target: node.id };
    await perform(tap);
    await sleep(1000);
  }
}

// Contacts on the tab named `tab`, the contacts permission answered if it is asked.
async function contactsTab(tab: string): Promise<RawScreen | undefined> {
  const d = abilityDelegatorRegistry.getAbilityDelegator();
  await d.executeShellCommand('aa force-stop ' + CONTACTS);
  await d.executeShellCommand('aa start -b ' + CONTACTS + ' -a com.ohos.contacts.MainAbility');
  await sleep(2500);
  const first = await observe();
  if (first !== undefined && first.kind === 'ok' && (first as RawScreen).app === PERMISSIONS) {
    await tapText(first as RawScreen, 'Allow');
  }
  const app = await observeApp(CONTACTS, shows(tab));
  if (app === undefined) {
    return undefined;
  }
  await tapText(app, tab);
  return observeApp(CONTACTS, shows(tab));
}

function hasEditable(screen: RawScreen): boolean {
  return editable(screen) !== undefined;
}

// Settings' search page, opened from the search box on its main list.
async function settingsSearch(): Promise<RawScreen | undefined> {
  const d = abilityDelegatorRegistry.getAbilityDelegator();
  await d.executeShellCommand('aa force-stop ' + SETTINGS);
  await d.executeShellCommand('aa start -b ' + SETTINGS + ' -a com.ohos.settings.MainAbility');
  await sleep(2500);
  const home = await observeApp(SETTINGS, (s: RawScreen) => s.nodes.some((n: RawNode) => n.hint === 'Search'));
  const box = home?.nodes.find((n: RawNode) => n.hint === 'Search' && n.flags.indexOf('clickable') >= 0);
  if (box === undefined) {
    return undefined;
  }
  const tap: DeviceAction = { type: 'tap', target: box.id };
  await perform(tap);
  await sleep(1000);
  return observeApp(SETTINGS, hasEditable);
}

async function typeInto(screen: RawScreen | undefined, text: string): Promise<ActionOutcome | undefined> {
  const field = screen !== undefined ? editable(screen) : undefined;
  if (field === undefined) {
    return undefined;
  }
  const type: DeviceAction = { type: 'set_text', target: field.id, value: text };
  return perform(type);
}

export default function readBackTest() {
  describe('ReadBack', () => {
    // The model learns the typing did not take (and uses the app's own keys) instead of believing it did.
    it('typing_into_a_field_that_ignores_the_text_fails_as_not_taken', 0, async () => {
      await enableExtension();
      // The number field appears once a key is pressed.
      const keypad = await contactsTab('Phone');
      if (keypad !== undefined) {
        await tapText(keypad, '0');
      }
      const r = await typeInto(await observeApp(CONTACTS, shows('Phone')), '0151 2345 6789');
      await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand('aa force-stop ' + CONTACTS);
      expect(r?.kind).assertEqual('failed');
      expect((r as OutcomeFailed).message.startsWith('not_taken')).assertTrue();
    })

    // A password is typed once: the field shows dots, and typing it again would double it.
    it('a_password_field_showing_dots_is_typed_once_and_counts_as_typed', 0, async () => {
      const field = new ShowsOwnWay(fieldAttrs({ 'isPassword': true }), (t: string) => '•'.repeat(t.length));
      const r = await typeIntoFake(field, 'hunter22');
      expect(r.kind).assertEqual('ok');
      expect(field.typed.length).assertEqual(1);
    })

    // A field that took the text and shows it reformatted is never typed into a second time (that doubles it).
    it('a_field_that_shows_the_typed_text_its_own_way_is_not_typed_twice', 0, async () => {
      const field = new ShowsOwnWay(fieldAttrs({}), (t: string) => t + ' EUR');
      const r = await typeIntoFake(field, '850.00');
      expect(r.kind).assertEqual('failed');
      expect(field.typed.length).assertEqual(1);
    })

    // The agent can search inside an app: the search box shows the typed words, so the app lists its results.
    it('typing_into_a_search_box_leaves_the_typed_text_in_it', 0, async () => {
      await enableExtension();
      const r = await typeInto(await settingsSearch(), 'wallpaper');
      const after = await observeApp(SETTINGS, hasEditable);
      await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand('aa force-stop ' + SETTINGS);
      expect(r?.kind).assertEqual('ok');
      expect(after !== undefined ? editable(after)?.text : '<no screen>').assertEqual('wallpaper');
    })
  })
}

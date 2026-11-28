import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { ActionOutcome, defaultWords, DeviceAction, OutcomeFailed, RawNode, RawScreen } from 'blindfold_core';
import { A11yActionPerformer } from '../../../main/ets/agent/A11yActionPerformer';
import { A11yScreenReader } from '../../../main/ets/agent/A11yScreenReader';
import { ScreenCache } from '../../../main/ets/agent/ScreenCache';
import { BANK, byText, enableExtension, observeApp, perform, shows, startApp } from './BusDebug';
import { FakeContext, FakeElement, asContext, element } from './FakeA11y';

// A filled field that refuses the selection action. `appends`: its setText inserts after what it shows, as a
// field's setText does without a selection; otherwise it replaces it.
class RefusesSelection extends FakeElement {
  appends: boolean;

  constructor(shown: string, appends: boolean) {
    super(element(21, 'TextInput', { 'text': shown, 'editable': true }, []).attrs, []);
    this.appends = appends;
  }

  performAction(name: string, args?: Record<string, string>): Promise<void> {
    if (name === 'setSelection') {
      this.actions.push(name);
      return Promise.reject(new Error('9300000: action not supported'));
    }
    const shown = String(this.attrs['text']);
    const done = super.performAction(name, args);
    if (name === 'setText' && args !== undefined && this.appends) {
      this.attrs['text'] = shown + args['setText'];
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
  await new A11yScreenReader(asContext(ctx), cache, 'org.blindfold.agent', defaultWords()).observe();
  const type: DeviceAction = { type: 'set_text', target: 1, value: value };
  return performer.perform(type);
}

function editables(screen: RawScreen): RawNode[] {
  return screen.nodes.filter((n: RawNode) => n.flags.indexOf('editable') >= 0);
}

function fieldByHint(screen: RawScreen, hint: string): RawNode | undefined {
  return editables(screen).find((n: RawNode) => n.hint === hint);
}

async function transferForm(): Promise<RawScreen | undefined> {
  await startApp(BANK);
  const home = await observeApp(BANK, shows('New transfer'));
  if (home === undefined) {
    return undefined;
  }
  const tap: DeviceAction = { type: 'tap', target: (byText(home, 'New transfer') as RawNode).id };
  await perform(tap);
  return observeApp(BANK, (s: RawScreen) => fieldByHint(s, 'IBAN') !== undefined);
}

export default function emptyFieldTest() {
  describe('EmptyField', () => {
    beforeAll(async () => {
      await enableExtension();
    })

    // The model must tell an empty field from a filled one: an empty field's label belongs in its hint only.
    it('empty_fields_of_the_bank_form_are_read_with_no_text_and_their_label_as_hint', 0, async () => {
      const form = await transferForm();
      expect(form !== undefined).assertTrue();
      const fields = editables(form as RawScreen);
      expect(fields.length >= 4).assertTrue();
      for (const f of fields) {
        expect(`${f.hint}=${f.text}`).assertEqual(`${f.hint}=`);
      }
      expect(fieldByHint(form as RawScreen, 'Reference (optional)') !== undefined).assertTrue();
    })

    it('a_filled_field_is_read_with_its_value_as_text', 0, async () => {
      const form = await transferForm();
      expect(form !== undefined).assertTrue();
      const iban = fieldByHint(form as RawScreen, 'IBAN') as RawNode;
      const typed: DeviceAction = { type: 'set_text', target: iban.id, value: 'DE89 3704 0044 0532 0130 00' };
      expect((await perform(typed))?.kind).assertEqual('ok');
      const filled = await observeApp(BANK, (s: RawScreen) => fieldByHint(s, 'IBAN')?.text !== '');
      expect(filled !== undefined).assertTrue();
      expect((fieldByHint(filled as RawScreen, 'IBAN') as RawNode).text).assertEqual('DE89 3704 0044 0532 0130 00');
    })

    // A new value replaces what a field shows (a contact's old number), it is not added after it.
    it('typing_into_a_filled_field_replaces_its_text', 0, async () => {
      const form = await transferForm();
      expect(form !== undefined).assertTrue();
      const ref = (fieldByHint(form as RawScreen, 'Reference (optional)') as RawNode).id;
      const first: DeviceAction = { type: 'set_text', target: ref, value: 'Invoice 1' };
      expect((await perform(first))?.kind).assertEqual('ok');
      const filled = await observeApp(BANK, (s: RawScreen) => fieldByHint(s, 'Reference (optional)')?.text !== '');
      expect(filled !== undefined).assertTrue();
      const again = (fieldByHint(filled as RawScreen, 'Reference (optional)') as RawNode).id;
      const second: DeviceAction = { type: 'set_text', target: again, value: 'Invoice 22' };
      const outcome = await perform(second);
      const after = await observeApp(BANK, (s: RawScreen) => fieldByHint(s, 'Reference (optional)') !== undefined);
      expect(after !== undefined ? (fieldByHint(after, 'Reference (optional)') as RawNode).text : '<no screen>')
        .assertEqual('Invoice 22');
      expect(outcome?.kind).assertEqual('ok');
    })

    // A field that refuses the selection still gets the value; the read-back decides whether it took it.
    it('a_filled_field_that_refuses_selection_is_still_typed_into', 0, async () => {
      const field = new RefusesSelection('Invoice 1', false);
      const r = await typeIntoFake(field, 'Invoice 22');
      expect(field.actions.indexOf('setSelection') >= 0).assertTrue();
      expect(r.kind).assertEqual('ok');
      expect(String(field.attrs['text'])).assertEqual('Invoice 22');
    })

    // Without a selection the value lands after the old text: the agent is told it was not taken, and it is not
    // typed a second time.
    it('a_field_that_refuses_selection_and_appends_fails_as_not_taken_typed_once', 0, async () => {
      const field = new RefusesSelection('Invoice 1', true);
      const r = await typeIntoFake(field, 'Invoice 22');
      expect(r.kind).assertEqual('failed');
      expect((r as OutcomeFailed).message.startsWith('not_taken')).assertTrue();
      expect(field.typed.length).assertEqual(1);
    })
  })
}

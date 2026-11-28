import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { DeviceAction, RawNode, RawScreen } from 'blindfold_core';
import { BANK, byText, enableExtension, observeApp, perform, shows, startApp } from './BusDebug';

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
  })
}

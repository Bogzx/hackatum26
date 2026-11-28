import { describe, it, expect } from '@ohos/hypium';
import { inputMethod } from '@kit.IMEKit';
import { ActionOutcome, defaultWords, DeviceAction } from 'blindfold_core';
import { A11yActionPerformer } from '../../../main/ets/agent/A11yActionPerformer';
import { A11yScreenReader } from '../../../main/ets/agent/A11yScreenReader';
import { LauncherAppCatalog } from '../../../main/ets/agent/LauncherAppCatalog';
import { ScreenCache } from '../../../main/ets/agent/ScreenCache';
import { FakeContext, FakeElement, Gate, asContext, element } from './FakeA11y';

// A touch or a typed value must land only in the window and the field that were read. These tests switch the window
// or the field in between, with gates instead of timers.
const BANK = 'org.example.bank';
const OTHER = 'org.example.other';
const AGENT = 'org.blindfold.agent';
const WORDS = defaultWords();
const IBAN = 'DE89 3704 0044 0532 0130 00';

function bankScreen(): FakeElement[] {
  const review = element(11, 'Button', { 'clickable': true, 'text': 'Review' }, []);
  const root = element(1, 'root', { 'bundleName': BANK }, [review]);
  return [root, review];
}

// Another app in front, with a button where the bank's Review button was.
function otherScreen(): FakeElement[] {
  const confirm = element(11, 'Button', { 'clickable': true, 'text': 'Confirm' }, []);
  const root = element(2, 'root', { 'bundleName': OTHER }, [confirm]);
  return [root, confirm];
}

function ibanField(hint: string): FakeElement[] {
  const field = element(21, 'TextInput', { 'editable': true, 'hintText': hint }, []);
  const root = element(3, 'root', { 'bundleName': BANK }, [field]);
  return [root, field];
}

function tap(target: number): DeviceAction {
  const a: DeviceAction = { type: 'tap', target: target };
  return a;
}

function drain(): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

export default function touchGuardTest() {
  describe('TouchGuard', () => {
    it('a_tap_touches_nothing_when_another_app_comes_forward_while_its_target_is_found', 0, async () => {
      const bank = bankScreen();
      const ctx = new FakeContext(bank[0]);
      const cache = new ScreenCache();
      const performer = new A11yActionPerformer(asContext(ctx), cache);
      expect((await new A11yScreenReader(asContext(ctx), cache, AGENT, WORDS).observe()).kind).assertEqual('ok');

      const gate = new Gate();
      bank[1].gate = gate;
      const pending = performer.perform(tap(1));
      await drain();
      ctx.root = otherScreen()[0];
      gate.open();
      const outcome: ActionOutcome = await pending;
      expect(outcome.kind).assertEqual('not_found');
      expect(ctx.gestures).assertEqual(0);
    })

    it('the_keyboard_back_is_not_sent_to_an_app_that_came_forward', 0, async () => {
      const bank = bankScreen();
      const ctx = new FakeContext(bank[0]);
      const cache = new ScreenCache();
      const performer = new A11yActionPerformer(asContext(ctx), cache);
      expect((await new A11yScreenReader(asContext(ctx), cache, AGENT, WORDS).observe()).kind).assertEqual('ok');

      const keyboard = element(90, 'root', { 'bundleName': inputMethod.getCurrentInputMethod().name }, []);
      ctx.windows = [element(91, 'window', { 'rootElement': keyboard }, [])];
      const other = otherScreen();
      ctx.root = other[0];
      const outcome: ActionOutcome = await performer.perform(tap(1));
      expect(outcome.kind).assertEqual('not_found');
      expect(other[0].actions.indexOf('back')).assertEqual(-1);
      expect(ctx.gestures).assertEqual(0);
    })

    it('a_restored_iban_is_not_typed_into_a_field_the_app_reused_for_a_message', 0, async () => {
      const read = ibanField('IBAN');
      const ctx = new FakeContext(read[0]);
      const cache = new ScreenCache();
      const performer = new A11yActionPerformer(asContext(ctx), cache);
      expect((await new A11yScreenReader(asContext(ctx), cache, AGENT, WORDS).observe()).kind).assertEqual('ok');

      const reused = ibanField('Message');
      ctx.root = reused[0];
      const typeIban: DeviceAction = { type: 'set_text', target: 1, value: IBAN };
      const outcome: ActionOutcome = await performer.perform(typeIban);
      expect(outcome.kind).assertEqual('not_found');
      expect(reused[1].typed.length).assertEqual(0);
    })

    it('a_restored_iban_is_typed_into_the_same_field', 0, async () => {
      const read = ibanField('IBAN');
      const ctx = new FakeContext(read[0]);
      const cache = new ScreenCache();
      const performer = new A11yActionPerformer(asContext(ctx), cache);
      expect((await new A11yScreenReader(asContext(ctx), cache, AGENT, WORDS).observe()).kind).assertEqual('ok');

      const live = ibanField('IBAN');
      ctx.root = live[0];
      const typeIban: DeviceAction = { type: 'set_text', target: 1, value: IBAN };
      const outcome: ActionOutcome = await performer.perform(typeIban);
      expect(outcome.kind).assertEqual('ok');
      expect(live[1].typed[0]).assertEqual(IBAN);
    })

    it('a_window_that_is_not_the_launcher_is_never_tapped_as_the_home_screen', 0, async () => {
      const fakeIcon = element(5, 'GridItem', { 'inspectorKey': 'SwiperPage_GridItem_[org.blindfold.agent___0]',
        'text': 'Blindfold' }, []);
      const ctx = new FakeContext(element(4, 'root', { 'bundleName': OTHER }, [fakeIcon]));
      const outcome: ActionOutcome = await new LauncherAppCatalog(asContext(ctx), AGENT).launch(AGENT);
      expect(outcome.kind === 'ok').assertFalse();
      expect(ctx.gestures).assertEqual(0);
    })
  })
}

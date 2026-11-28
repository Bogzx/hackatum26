import { describe, it, expect } from '@ohos/hypium';
import { ActionOutcome, defaultWords, DeviceAction, ObserveError, ObserveResult, RawScreen } from 'blindfold_core';
import { A11yActionPerformer } from '../../../main/ets/agent/A11yActionPerformer';
import { A11yScreenReader } from '../../../main/ets/agent/A11yScreenReader';
import { ScreenCache } from '../../../main/ets/agent/ScreenCache';
import { FakeContext, FakeElement, Gate, asContext, element } from './FakeA11y';

// Observations that time out or are superseded keep running. These tests hold a read back with a gate (no
// timers) and check that the late read never becomes the screen an action is performed on.
const APP = 'org.example.messenger';
const AGENT = 'org.blindfold.agent';
const WORDS = defaultWords();
const IBAN = 'DE89 3704 0044 0532 0130 00';

// Two layouts of the same app whose node 1 is a different field: the IBAN field (component 11) and the message
// field (component 22).
function transferScreen(): FakeElement[] {
  const iban = element(11, 'TextInput', { 'editable': true, 'hintText': 'IBAN' }, []);
  const root = element(1, 'root', { 'bundleName': APP }, [iban]);
  return [root, iban];
}

function chatScreen(): FakeElement[] {
  const message = element(22, 'TextInput', { 'editable': true, 'hintText': 'Message' }, []);
  const root = element(2, 'root', { 'bundleName': APP }, [message]);
  return [root, message];
}

function typeIban(): DeviceAction {
  const a: DeviceAction = { type: 'set_text', target: 1, value: IBAN };
  return a;
}

// Lets every already-settled promise continuation run (the fakes answer at once).
function drain(): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

function hintOfNode1(r: ObserveResult): string {
  return r.kind === 'ok' ? (r as RawScreen).nodes[1].hint : r.kind;
}

export default function screenGenerationTest() {
  describe('ScreenGeneration', () => {
    it('a_superseded_read_finishing_late_does_not_redirect_a_restored_iban_into_the_message_field', 0, async () => {
      const older = chatScreen();
      const newer = transferScreen();
      const gate = new Gate();
      older[0].gate = gate;
      const ctx = new FakeContext(older[0]);
      const cache = new ScreenCache();
      const reader = new A11yScreenReader(asContext(ctx), cache, AGENT, WORDS);
      const performer = new A11yActionPerformer(asContext(ctx), cache);

      const late = reader.observe();
      ctx.root = newer[0];
      expect(hintOfNode1(await reader.observe())).assertEqual('IBAN');
      gate.open();
      expect((await late).kind).assertEqual('error');

      // The planner authorized the IBAN for node 1 of the newer screen; the older layout is in front again.
      ctx.root = older[0];
      const outcome: ActionOutcome = await performer.perform(typeIban());
      expect(outcome.kind).assertEqual('not_found');
      expect(older[1].typed.length).assertEqual(0);
    })

    it('a_timed_out_read_finishing_later_publishes_nothing_to_act_on', 0, async () => {
      const older = chatScreen();
      const gate = new Gate();
      older[0].gate = gate;
      const ctx = new FakeContext(older[0]);
      const cache = new ScreenCache();
      const reader = new A11yScreenReader(asContext(ctx), cache, AGENT, WORDS);
      const performer = new A11yActionPerformer(asContext(ctx), cache);

      const r = await reader.observe();
      expect(r.kind === 'error' && (r as ObserveError).code === 'timeout').assertTrue();
      gate.open();
      await drain();

      const outcome: ActionOutcome = await performer.perform(typeIban());
      expect(outcome.kind).assertEqual('not_found');
      expect(older[1].typed.length).assertEqual(0);
    })

    it('an_action_is_not_performed_when_the_screen_was_read_again_while_it_was_resolved', 0, async () => {
      const screen = transferScreen();
      const ctx = new FakeContext(screen[0]);
      const cache = new ScreenCache();
      const reader = new A11yScreenReader(asContext(ctx), cache, AGENT, WORDS);
      const performer = new A11yActionPerformer(asContext(ctx), cache);
      expect(hintOfNode1(await reader.observe())).assertEqual('IBAN');

      const gate = new Gate();
      ctx.rootGate = gate;
      const pending = performer.perform(typeIban());
      await drain();
      ctx.root = chatScreen()[0];
      expect(hintOfNode1(await reader.observe())).assertEqual('Message');
      ctx.root = screen[0];
      gate.open();
      expect((await pending).kind).assertEqual('not_found');
      expect(screen[1].typed.length).assertEqual(0);
    })
  })
}

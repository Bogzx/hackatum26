import { describe, expect, it } from '@ohos/hypium';
import { StartCommand } from 'blindfold_core';
import { HiddenValue, RefusalNotice } from '../../../main/ets/ui/control/Protocol';
import {
  ApprovalMessage, PhoneFinishedMessage, PhoneProgressMessage, ProgressMessage, RefusalMessage
} from '../../../main/ets/ui/control/Protocol';
import { FakeGatewayProbe } from '../../../main/ets/ui/control/FakeAgentControl';
import { AgentControl, AgentListener, GatewayListener, Unsubscribe } from '../../../main/ets/ui/control/AgentControl';
import { AgentCommand } from '../../../main/ets/ui/control/Protocol';
import { HouseModel } from '../../../main/ets/ui/house/HouseModel';
import { RefusalView, statusView, StatusView } from '../../../main/ets/ui/house/HouseStatus';
import { PostOutcome, StatusNotifier } from '../../../main/ets/ui/house/StatusNotifier';
import { approvalTitle, firstAppQuestion, orderedHidden, refusalReason, refusalTitle } from '../../../main/ets/ui/session/Describe';
import { AgentSession } from '../../../main/ets/ui/session/AgentSession';
import { FakeOwnerSecrets } from '../../../main/ets/vault/FakeOwnerSecrets';

class RecordingNotifier implements StatusNotifier {
  posted: StatusView[] = [];
  refusals: RefusalView[] = [];
  outcome: PostOutcome = 'posted';

  post(view: StatusView): Promise<PostOutcome> {
    this.posted.push(view);
    return Promise.resolve(this.outcome);
  }

  postRefusal(view: RefusalView, slot: number): Promise<PostOutcome> {
    this.refusals.push(view);
    return Promise.resolve(this.outcome);
  }

  last(): StatusView {
    return this.posted[this.posted.length - 1];
  }
}

class Sink implements AgentControl {
  sent: AgentCommand[] = [];

  send(command: AgentCommand): Promise<boolean> {
    this.sent.push(command);
    return Promise.resolve(true);
  }

  subscribe(listener: AgentListener): Unsubscribe {
    return () => {
    };
  }

  onGateway(listener: GatewayListener): Unsubscribe {
    return () => {
    };
  }

  appLabel(app: string): string {
    return app;
  }
}

class Rig {
  session: AgentSession = new AgentSession();
  notifier: RecordingNotifier = new RecordingNotifier();
  control: Sink = new Sink();
  house: HouseModel = new HouseModel();

  constructor() {
    this.session.connect(this.control, new FakeGatewayProbe(true));
    this.house.connect(this.session, new FakeOwnerSecrets(), this.notifier);
  }
}

// A task that ends with `total` placeholders.
function finished(total: number): PhoneFinishedMessage {
  const done: PhoneFinishedMessage = {
    kind: 'finished', result: { kind: 'done', summary: 'sent', history: [] },
    hidden: { total: total, model: 0, image: 0 }
  };
  return done;
}

export default function houseTest() {
  describe('HouseRules', () => {
    // The shade must never claim protection that is switched off.
    it('the_notification_follows_the_switch_and_offers_the_other_way', 0, async () => {
      const rig = new Rig();
      await rig.house.refresh();
      expect(rig.notifier.last().on).assertTrue();
      rig.session.setBlindfold(false);
      await rig.house.post();
      expect(rig.notifier.last().on).assertFalse();
      expect(rig.notifier.posted.length).assertEqual(2);
    });

    it('the_next_task_runs_with_the_switch_as_set', 0, () => {
      const rig = new Rig();
      rig.session.setBlindfold(false);
      rig.session.task = 'open settings';
      rig.session.gateway = 'reachable';
      rig.session.start();
      expect((rig.control.sent[0] as StartCommand).blindfold).assertEqual('off');
    });

    // Without it the vault cannot show what the cloud saw next to what the phone kept; the list arrives even
    // after the finished event, and the notification never carries a value.
    it('the_vault_gets_the_hidden_values_even_when_their_message_arrives_after_the_finish', 0, async () => {
      const rig = new Rig();
      rig.session.handle(finished(1));
      const late: PhoneProgressMessage = {
        kind: 'progress', step: 3, stage: 'finished', note: '',
        hidden: [{ handle: '<PHONE_1>', type: 'PHONE', value: '+49 171 3920017', originApp: 'chat' }]
      };
      rig.session.handle(late);
      expect(rig.session.hiddenValues.length).assertEqual(1);
      expect(rig.session.hiddenValues[0].value).assertEqual('+49 171 3920017');
      await rig.house.post();
      expect(rig.notifier.last().body.indexOf('3920017')).assertEqual(-1);
    });

    // golden 3 on camera: the refusal must be visible without the app coming forward, and a notification can
    // be read by anyone holding the phone, so it names the kind and the app, never the value.
    it('a_refusal_is_posted_as_a_notification_with_the_kind_and_app_and_no_value', 0, async () => {
      const rig = new Rig();
      rig.session.task = 'pay';
      rig.session.gateway = 'reachable';
      rig.session.start();
      const refusal: RefusalMessage = {
        kind: 'refusal',
        notice: {
          handle: '<IBAN_1>', valueType: 'IBAN', fieldKind: 'search', app: 'com.example.search',
          reason: '<IBAN_1> does not belong in a search box',
          displayReason: 'DE89 3704 0044 0532 0130 00 does not belong in a search box'
        }
      };
      rig.session.handle(refusal);
      await rig.house.post();
      expect(rig.notifier.refusals.length).assertEqual(1);
      const text = rig.notifier.refusals[0].title + ' ' + rig.notifier.refusals[0].body;
      expect(text.indexOf('IBAN') >= 0).assertTrue();
      expect(text.indexOf('com.example.search') >= 0).assertTrue();
      expect(text.indexOf('3704')).assertEqual(-1);
      expect(text.indexOf('<IBAN_1>')).assertEqual(-1);
      await rig.house.post();
      expect(rig.notifier.refusals.length).assertEqual(1);
    });

    // A control only the owner presses is refused with no value involved: the shade must not say a value was blocked.
    it('a_refused_confirm_button_is_posted_as_only_you_can_press_it_and_not_as_a_blocked_value', 0, async () => {
      const rig = new Rig();
      rig.session.task = 'pay';
      rig.session.gateway = 'reachable';
      rig.session.start();
      const refusal: RefusalMessage = {
        kind: 'refusal',
        notice: {
          handle: '', valueType: '', fieldKind: '', app: 'com.example.bank', code: 'owner_must_confirm',
          control: 'Confirm transfer',
          reason: 'owner_must_confirm: node 13 commits a payment, a purchase or a deletion; only the owner presses it'
        }
      };
      rig.session.handle(refusal);
      await rig.house.post();
      expect(rig.notifier.refusals.length).assertEqual(1);
      const view = rig.notifier.refusals[0];
      expect(view.title.indexOf('Confirm transfer') >= 0).assertTrue();
      expect((view.title + ' ' + view.body).toLowerCase().indexOf('blocked')).assertEqual(-1);
      expect(view.body.indexOf('com.example.bank') >= 0).assertTrue();
    });

    // The list of one task must not hide the first refusal of the next: a task with one refusal followed by one with
    // one is the case a length comparison cannot tell from "nothing new".
    it('the_first_refusal_of_the_next_task_is_posted_after_a_task_with_one_refusal', 0, async () => {
      const rig = new Rig();
      for (let i = 0; i < 2; i++) {
        rig.session.task = 'pay';
        rig.session.gateway = 'reachable';
        rig.session.start();
        const refusal: RefusalMessage = {
          kind: 'refusal',
          notice: {
            handle: '<IBAN_1>', valueType: 'IBAN', fieldKind: 'search', app: 'com.example.search', reason: 'blocked'
          }
        };
        rig.session.handle(refusal);
        rig.session.handle(finished(1));
        await rig.house.post();
      }
      expect(rig.notifier.refusals.length).assertEqual(2);
    });

    // The shade must not say a running task changed mode when the switch only applies from the next one.
    it('a_switch_flipped_during_a_task_leaves_the_task_s_mode_and_says_it_applies_next_time', 0, async () => {
      const rig = new Rig();
      rig.session.task = 'open settings';
      rig.session.gateway = 'reachable';
      rig.session.start();
      rig.session.setBlindfold(false);
      expect(rig.session.activeBlindfold()).assertTrue();
      await rig.house.refresh();
      const view = rig.notifier.last();
      expect(view.on).assertTrue();
      expect(view.next).assertFalse();
      expect(view.body.indexOf('off') >= 0).assertTrue();
      expect(view.switchLabel).assertEqual('Turn on');
    });

    // The Mate's list opened on amounts, dates and numbers while the IBAN, phone and names sat further down.
    it('the_hidden_list_puts_what_identifies_the_owner_before_amounts_dates_and_numbers', 0, () => {
      const list: HiddenValue[] = [
        { handle: '<NUM_1>', type: 'NUM', value: '100', originApp: 'chat' },
        { handle: '<DATE_1>', type: 'DATE', value: 'Nov 28', originApp: 'chat' },
        { handle: '<TEXT_1>', type: 'TEXT', value: 'Rent Nov', originApp: 'chat' },
        { handle: '<AMOUNT_1>', type: 'AMOUNT', value: '850.00 EUR', originApp: 'chat' },
        { handle: '<IBAN_1>', type: 'IBAN', value: 'DE89 3704 0044 0532 0130 00', originApp: 'chat' },
        { handle: '<NAME_1>', type: 'NAME', value: 'Maria Nowak', originApp: 'chat' },
        { handle: '<TEXT_2>', type: 'TEXT', value: 'JW', originApp: 'chat' }
      ];
      const ordered = orderedHidden(list);
      expect(ordered.map((v: HiddenValue) => v.handle).join(','))
        .assertEqual('<IBAN_1>,<NAME_1>,<TEXT_1>,<TEXT_2>,<NUM_1>,<DATE_1>,<AMOUNT_1>');
    });

    // "Rent Nov is a TEXT value and this is a message field" is the policy's log line, not words for the owner.
    it('says_a_wrong_field_in_plain_words_and_keeps_core_s_sentence_for_other_reasons', 0, () => {
      const wrong: RefusalNotice = {
        handle: '<TEXT_14>', valueType: 'TEXT', fieldKind: 'message', app: 'bank', code: 'wrong_field',
        reason: '<TEXT_14> is a TEXT value and this is a message field',
        displayReason: 'Rent Nov is a TEXT value and this is a message field'
      };
      const plain = refusalReason(wrong);
      expect(plain.indexOf('TEXT')).assertEqual(-1);
      expect(plain.indexOf('message field') >= 0).assertTrue();
      const misread: RefusalNotice = {
        handle: '<IBAN_1>', valueType: 'IBAN', fieldKind: 'account', app: 'bank', code: 'misread',
        reason: '<IBAN_1> was read from a picture and fails the IBAN checksum',
        displayReason: 'DE89 was read from a picture and fails the IBAN checksum'
      };
      expect(refusalReason(misread).indexOf('checksum') >= 0).assertTrue();
    });

    // The agent never presses Confirm transfer or Place order: the phone says the owner must, naming the button.
    it('tells_the_owner_to_press_the_final_confirm_themselves_naming_the_button', 0, () => {
      const notice: RefusalNotice = {
        handle: '', valueType: '', fieldKind: '', app: 'bank', code: 'owner_must_confirm', control: 'Confirm transfer',
        reason: 'owner_must_confirm: node 13 commits a payment, a purchase or a deletion; only the owner presses it'
      };
      expect(refusalTitle(notice).indexOf('Confirm transfer') >= 0).assertTrue();
      expect(refusalReason(notice).indexOf('node')).assertEqual(-1);
    });

    // A task waiting on the owner is not "no task yet": the shade said so while the first-app question was open.
    it('the_status_says_it_waits_for_the_owner_while_a_question_is_open', 0, () => {
      const waiting = statusView({ on: true, next: true, hidden: -1, saved: 3, waiting: true }).body;
      const idle = statusView({ on: true, next: true, hidden: -1, saved: 3, waiting: false }).body;
      expect(waiting.indexOf('No task yet')).assertEqual(-1);
      expect(waiting.length > 0 && waiting !== idle).assertTrue();
      expect(waiting.length <= 34).assertTrue();
    });

    it('an_open_approval_makes_the_posted_status_wait_for_the_owner_and_answering_it_lifts_that', 0, async () => {
      const rig = new Rig();
      rig.session.task = 'pay';
      rig.session.gateway = 'reachable';
      rig.session.start();
      const approval: ApprovalMessage = {
        kind: 'approval', requestId: '1',
        request: {
          reason: 'first_app', handle: '<IBAN_1>', values: [{ type: 'IBAN', count: 1 }], labels: [], value: 'x',
          fieldKind: 'account', app: 'bank', fieldLabel: ''
        }
      };
      rig.session.handle(approval);
      await rig.house.post();
      const waiting = rig.notifier.last().body;
      expect(waiting.indexOf('No task yet')).assertEqual(-1);
      rig.session.decide(true);
      await rig.house.post();
      expect(rig.notifier.last().body !== waiting).assertTrue();
    });

    // The shade keeps saying "Waiting for you" if the watcher is not told that cancelling dropped the approval.
    it('cancelling_a_task_with_an_open_approval_tells_the_watcher_nothing_waits_any_more', 0, () => {
      const session = new AgentSession();
      session.connect(new Sink(), new FakeGatewayProbe(true));
      session.task = 'pay';
      session.gateway = 'reachable';
      session.start();
      const approval: ApprovalMessage = {
        kind: 'approval', requestId: '1',
        request: {
          reason: 'first_app', handle: '<IBAN_1>', values: [{ type: 'IBAN', count: 1 }], labels: [], value: 'x',
          fieldKind: 'account', app: 'bank', fieldLabel: ''
        }
      };
      let waiting = false;
      session.watch(() => {
        waiting = session.approval !== undefined || session.question !== undefined;
      });
      session.handle(approval);
      expect(waiting).assertTrue();
      session.cancel();
      expect(waiting).assertFalse();
    });

    it('the_first_app_question_calls_owner_details_saved_details_not_private_texts', 0, () => {
      const q = firstAppQuestion([{ type: 'DETAIL', count: 7 }], 'Demo Check-in', ['Passport number']);
      expect(q.indexOf('private text')).assertEqual(-1);
      expect(q.indexOf('7 saved details') >= 0).assertTrue();
      expect(approvalTitle([{ type: 'DETAIL', count: 1 }], 'free-text').indexOf('private text')).assertEqual(-1);
    });

    it('a_finished_task_puts_its_hidden_count_in_the_notification', 0, async () => {
      const rig = new Rig();
      await rig.house.refresh();
      const before = rig.notifier.last().body;
      rig.session.handle(finished(12));
      await rig.house.post();
      expect(rig.notifier.last().body !== before).assertTrue();
      expect(rig.notifier.last().body.indexOf('12') >= 0).assertTrue();
    });

    // A longer body wraps in the shade of a 360 px phone, and the system breaks it in the middle of a word.
    it('the_notification_body_stays_on_one_line_with_large_counts', 0, () => {
      const body = statusView({ on: true, next: true, hidden: 999, saved: 999, waiting: false }).body;
      expect(body.length <= 34).assertTrue();
    });

    it('an_unchanged_state_is_not_posted_again_but_a_return_to_the_screen_brings_it_back', 0, async () => {
      const rig = new Rig();
      await rig.house.refresh();
      await rig.house.refresh();
      expect(rig.notifier.posted.length).assertEqual(1);
      await rig.house.refresh(true);
      expect(rig.notifier.posted.length).assertEqual(2);
    });

    // Allowing notifications later must show the status without the state changing.
    it('a_status_the_owner_had_not_allowed_is_posted_once_they_do', 0, async () => {
      const rig = new Rig();
      rig.notifier.outcome = 'disabled';
      await rig.house.refresh();
      expect(rig.house.notice).assertEqual('disabled');
      rig.notifier.outcome = 'posted';
      await rig.house.refresh();
      expect(rig.house.notice).assertEqual('posted');
      expect(rig.notifier.posted.length).assertEqual(2);
    });

    // The consent dialog would cover the approval dialog the phone opens House Rules for in the middle of a task.
    it('asks_for_notification_consent_only_between_tasks', 0, () => {
      const rig = new Rig();
      expect(rig.house.mayAskConsent()).assertTrue();
      rig.session.task = 'open settings';
      rig.session.gateway = 'reachable';
      rig.session.start();
      expect(rig.house.mayAskConsent()).assertFalse();
    });

    // The vault shows the owner what the phone typed in the cloud's place, and only for the current task.
    it('keeps_what_was_typed_back_with_the_placeholder_the_cloud_saw_until_the_next_task', 0, () => {
      const rig = new Rig();
      const step: ProgressMessage = {
        kind: 'progress', step: 1, stage: 'act', note: 'ok', displayText: 'Maria Nowak',
        record: { step: 1, action: { type: 'type', target: 7, text: '<TEXT_7>' }, outcome: 'ok', note: '' }
      };
      rig.session.handle(step);
      rig.session.handle(finished(3));
      expect(rig.session.typedBack.length).assertEqual(1);
      expect(rig.session.typedBack[0].cloud).assertEqual('<TEXT_7>');
      expect(rig.session.typedBack[0].phone).assertEqual('Maria Nowak');
      rig.session.task = 'again';
      rig.session.gateway = 'reachable';
      rig.session.phase = 'idle';
      rig.session.start();
      expect(rig.session.typedBack.length).assertEqual(0);
      expect(rig.session.hiddenCount()).assertEqual(-1);
    });
  })
}

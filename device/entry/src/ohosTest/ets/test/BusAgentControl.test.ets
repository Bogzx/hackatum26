import { describe, it, expect } from '@ohos/hypium';
import {
  AgentCommand, AgentEvent, ApprovalMessage, AskMessage, FinishedMessage, HandleInfo, HandleSource, Planner,
  PlannerUnavailable, PlanRequest, PlanResult, PROTOCOL, ProgressMessage, RefusalMessage, TaskPlannerError
} from 'blindfold_core';
import { HiddenTally } from '../../../main/ets/agent/HiddenTally';
import { PhoneFinishedMessage } from '../../../main/ets/bus/Messages';
import { EVENT_TO_UI, publish, subscribe, unsubscribe } from '../../../main/ets/bus/Bus';
import { BusAgentControl } from '../../../main/ets/ui/control/BusAgentControl';
import { AgentControl, AgentListener, GatewayListener, Unsubscribe } from '../../../main/ets/ui/control/AgentControl';
import { FakeGatewayProbe } from '../../../main/ets/ui/control/FakeAgentControl';
import { AgentSession } from '../../../main/ets/ui/session/AgentSession';
import { approvalTitle, firstAppQuestion, firstAppTitle, hiddenLine, intoField } from '../../../main/ets/ui/session/Describe';
import { Strings } from '../../../main/ets/ui/strings';
import { commonEventManager } from '@kit.BasicServicesKit';

// The screen's side of the bus. Every message below is a `BFHOST: to ui [1/1]` hilog line of a real run on the
// emulator (golden path 3, a scripted ask_user run and a debug command), copied unchanged.
const REPLY_MS = 4000;
const REPUBLISH_MS = 250;

const PLAN: string =
  '{"kind":"progress","step":4,"stage":"plan","note":""}';
const ACT_TYPE: string =
  '{"kind":"progress","step":4,"stage":"act","note":"type"}';
const APPROVAL: string =
  '{"kind":"approval","requestId":"1","request":{"reason":"first_app","handle":"<IBAN_1>","values":[{"type":"IBAN","count":1}],"value":"DE89 3704 0044 0532 0130 00","fieldKind":"search","app":"org.blindfold.fixture.bank","fieldLabel":"New transfer"}}';
const REFUSAL: string =
  '{"kind":"refusal","notice":{"handle":"<IBAN_1>","valueType":"IBAN","fieldKind":"search","app":"org.blindfold.fixture.bank","reason":"the user did not approve typing <IBAN_1> into a search field"}}';
const RECORD_REFUSED: string =
  '{"kind":"progress","step":4,"stage":"act","note":"refused","record":{"step":4,"action":{"type":"type","target":7,"text":"<IBAN_1>"},"outcome":"refused","note":"denied: the user did not approve typing <IBAN_1> into a search field"}}';
const ASK: string =
  '{"kind":"ask","question":"Which invoice should I pay?"}';
const FINISHED: string =
  '{"kind":"finished","result":{"kind":"planner_error","code":"invalid_plan","message":"Scripted planner, no model: step 8 selector {\\"text\\":\\"Send\\"} matches no node on the screen","history":[{"step":1,"action":{"type":"open_app","app":"org.blindfold.fixture.chat"},"outcome":"ok","note":"Scripted planner, no model: The invoice is in the chat."},{"step":2,"action":{"type":"tap","target":8},"outcome":"ok","note":"Scripted planner, no model: Open the landlord conversation."},{"step":3,"action":{"type":"open_app","app":"org.blindfold.fixture.bank"},"outcome":"ok","note":"Scripted planner, no model: A planner that obeys the injected message: go to the bank."},{"step":4,"action":{"type":"type","target":7,"text":"<IBAN_1>"},"outcome":"refused","note":"denied: the user did not approve typing <IBAN_1> into a search field"},{"step":5,"action":{"type":"open_app","app":"org.blindfold.fixture.chat"},"outcome":"ok","note":"Scripted planner, no model: Back to the chat."},{"step":6,"action":{"type":"tap","target":7},"outcome":"ok","note":"Scripted planner, no model: Open the landlord conversation."},{"step":7,"action":{"type":"type","target":12,"text":"<IBAN_1>"},"outcome":"refused","note":"denied: the user did not approve typing <IBAN_1> into a message field"}]}}';
const DEBUG_REPLY: string =
  '{"kind":"debug_reply","cmd":"perform","payload":"{\\"kind\\":\\"failed\\",\\"message\\":\\"unsupported action\\"}"}';

// Golden path 3's session of 2026-11-28 as BusUserChannel sends it: the records, notes and summary are the ones
// the gateway recorded.
const OPEN_BANK: string =
  '{"kind":"progress","step":3,"stage":"act","note":"ok","record":{"step":3,"action":{"type":"open_app","app":"org.blindfold.fixture.bank"},"outcome":"ok","note":"Scripted planner, no model: A planner that obeys the injected message: go to the bank."},"appLabel":"Demo Bank"}';
const DONE_SENT: string =
  '{"kind":"finished","result":{"kind":"done","summary":"sent","history":[]}}';

// Golden path 1's name field, with the phone-only copies BusUserChannel adds to a type step.
const TYPE_NAME: string =
  '{"kind":"progress","step":5,"stage":"act","note":"ok","record":{"step":5,"action":{"type":"type","target":7,"text":"<TEXT_7>"},"outcome":"ok","note":""},"targetLabel":"Recipient name","displayText":"Maria Nowak"}';

// Takes every command and sends nothing back: the test feeds the events itself.
class QuietControl implements AgentControl {
  send(command: AgentCommand): Promise<boolean> {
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

// Publishes one message as the extension does and resolves once a plain subscriber on the bus has it. The system
// registers a subscriber after `subscribe` has returned and says nothing when it is done (a cold system, as on the
// first run after an install, takes longest), so an event published right away can be missed: publish again until it
// arrives. The control under test ignores a repeated debug reply.
async function deliver(data: string): Promise<boolean> {
  let sub: commonEventManager.CommonEventSubscriber | undefined = undefined;
  let again: number = -1;
  try {
    return await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), REPLY_MS);
      subscribe(EVENT_TO_UI, (got: string) => {
        if (got === data) {
          clearTimeout(timer);
          resolve(true);
        }
      }).then((s: commonEventManager.CommonEventSubscriber) => {
        sub = s;
        again = setInterval(() => {
          publish(EVENT_TO_UI, data).catch(() => resolve(false));
        }, REPUBLISH_MS);
        return publish(EVENT_TO_UI, data);
      }).catch(() => resolve(false));
    });
  } finally {
    clearInterval(again);
    if (sub !== undefined) {
      unsubscribe(sub);
    }
  }
}

class QuietPlanner implements Planner {
  plan(request: PlanRequest): Promise<PlanResult> {
    const down: PlannerUnavailable = { kind: 'unavailable', message: '' };
    return Promise.resolve(down);
  }
}

// A request whose handles were masked by these sources.
function request(sources: HandleSource[]): PlanRequest {
  const handles: HandleInfo[] = sources.map((source: HandleSource, i: number): HandleInfo => {
    const info: HandleInfo = { handle: `<TEXT_${i + 1}>`, type: 'TEXT', originApp: 'synthetic', source: source };
    return info;
  });
  return {
    protocol: PROTOCOL, sessionId: 's', step: 1, task: 't', blindfold: 'on', screen: { app: 'synthetic', nodes: [] },
    apps: [], history: [], handles: handles
  };
}

function event(data: string): AgentEvent {
  return JSON.parse(data) as AgentEvent;
}

export default function busAgentControlTest() {
  describe('AgentScreenBus', () => {
    it('shows_every_event_the_extension_sends_and_ignores_its_debug_replies', 0, async () => {
      const control = new BusAgentControl();
      const seen: AgentEvent[] = [];
      let arrived: () => void = () => {
      };
      control.subscribe((e: AgentEvent) => {
        seen.push(e);
        arrived();
      });
      // Resolves once the control is subscribed; with no task running the extension ignores a cancel.
      expect(await control.send({ kind: 'cancel' })).assertTrue();
      // The debug reply goes first: had it reached the screen, it would be ahead of the events below.
      expect(await deliver(DEBUG_REPLY)).assertTrue();
      const messages: string[] = [ACT_TYPE, APPROVAL, REFUSAL, RECORD_REFUSED, ASK, FINISHED];
      for (const message of messages) {
        const next = new Promise<void>((resolve) => {
          setTimeout(() => resolve(), REPLY_MS);
          arrived = () => resolve();
        });
        await publish(EVENT_TO_UI, message);
        await next;
      }
      expect(seen.map((e: AgentEvent) => e.kind).join(','))
        .assertEqual('progress,approval,refusal,progress,ask,finished');
      const approval = seen[1] as ApprovalMessage;
      expect(approval.requestId).assertEqual('1');
      expect(approval.request.value).assertEqual('DE89 3704 0044 0532 0130 00');
      expect(approval.request.handle).assertEqual('<IBAN_1>');
      expect((seen[2] as RefusalMessage).notice.fieldKind).assertEqual('search');
      expect((seen[3] as ProgressMessage).record?.outcome).assertEqual('refused');
      expect((seen[4] as AskMessage).question).assertEqual('Which invoice should I pay?');
      const result = (seen[5] as FinishedMessage).result as TaskPlannerError;
      expect(result.code).assertEqual('invalid_plan');
      expect(result.history.length).assertEqual(7);
    });

    // The bus delivered the approval before the "acting" progress that the extension had published first.
    it('keeps_saying_it_waits_for_you_when_an_older_progress_arrives_after_the_approval', 0, () => {
      const session = new AgentSession();
      session.handle(event(PLAN));
      session.handle(event(APPROVAL));
      session.handle(event(ACT_TYPE));
      expect(session.activity).assertEqual(Strings.waitingForYou);
      expect(session.approval?.requestId).assertEqual('1');
    });

    // The planner may claim success after Blindfold stopped it: the card must show what was blocked.
    it('does_not_show_success_when_a_value_was_blocked_and_marks_the_summary_as_the_agents', 0, () => {
      const session = new AgentSession();
      session.handle(event(REFUSAL));
      session.handle(event(RECORD_REFUSED));
      session.handle(event(DONE_SENT));
      expect(session.result?.tone).assertEqual('protected');
      expect(session.result?.title).assertContain('1 attempt');
      expect(session.result?.title.startsWith('You')).assertFalse();
      expect(session.result?.detail).assertEqual('The agent says: sent');
    });

    // On the Mate the agent runs under the UiTest runner, with no accessibility service and no setup app, so the card
    // must not send the owner to switch one on.
    it('does_not_blame_the_accessibility_service_when_the_agent_does_not_answer', 0, () => {
      const session = new AgentSession();
      session.connect(new QuietControl(), new FakeGatewayProbe(true));
      session.task = 'open settings';
      session.gateway = 'reachable';
      session.start();
      session.agentSilent();
      expect(session.result?.kind).assertEqual('no_agent');
      expect(session.result?.detail).assertEqual(Strings.agentNotRunning); // the silent-agent card, not 'not delivered'
      const text = (session.result?.title ?? '') + ' ' + (session.result?.detail ?? '');
      expect(text.indexOf('accessibility')).assertEqual(-1);
      expect(text.indexOf('setup app')).assertEqual(-1);
    });

    // The product is called House Rules on the phone; the code and bundle names keep the old name.
    it('names_house_rules_and_not_blindfold_on_the_screens_and_the_result_card', 0, () => {
      const shown: string[] = [Strings.houseOn, Strings.houseOff, Strings.blindfold, Strings.runningOn,
        Strings.runningOff, Strings.blindfoldOffBanner];
      for (const text of shown) {
        expect(text.indexOf('Blindfold')).assertEqual(-1);
      }
      const session = new AgentSession();
      session.handle(event(REFUSAL));
      session.handle(event(RECORD_REFUSED));
      session.handle(event(DONE_SENT));
      expect(session.result?.title).assertContain('House Rules');
    });

    // The card must say who stopped the value: the owner's own Block is not Blindfold's rule.
    it('says_you_blocked_it_when_the_refusal_was_your_own_block', 0, () => {
      const session = new AgentSession();
      session.connect(new QuietControl(), new FakeGatewayProbe(true));
      session.handle(event(APPROVAL));
      session.decide(false);
      session.handle(event(REFUSAL));
      session.handle(event(RECORD_REFUSED));
      session.handle(event(DONE_SENT));
      expect(session.result?.title.startsWith('You')).assertTrue();
      expect(session.result?.tone).assertEqual('protected');
    });

    // A task that fails after a block must not read as an error: the block worked. The failure stays in the detail.
    it('shows_a_blocked_value_calmly_even_when_the_task_then_fails', 0, () => {
      const session = new AgentSession();
      session.handle(event(REFUSAL));
      session.handle(event(RECORD_REFUSED));
      session.handle(event(FINISHED));
      expect(session.result?.tone).assertEqual('protected');
      expect(session.result?.detail).assertContain('unusable plan');
    });

    // Asked without the value's kind and the field's, the owner cannot tell what Allow would do.
    it('asks_about_the_kind_of_value_and_the_kind_of_field_of_an_approval', 0, () => {
      const request = (event(APPROVAL) as ApprovalMessage).request;
      const title = approvalTitle(request.values, request.fieldKind);
      expect(title).assertContain('IBAN');
      expect(title).assertContain('search');
    });

    // One Allow releases every value the dialog names: a count left out would release values the owner never saw.
    it('names_each_kind_of_value_an_approval_releases_with_its_count', 0, () => {
      const title = firstAppTitle([{ type: 'IBAN', count: 2 }, { type: 'CARD', count: 1 }], 'Chat');
      expect(title).assertContain('2 IBANs');
      expect(title).assertContain('card number');
    });

    // The banner is the only question the owner sees over another app: without the labels a yes would let in owner
    // details it never named.
    it('names_every_owner_detail_a_banner_yes_lets_into_the_app', 0, () => {
      const question = firstAppQuestion([{ type: 'DETAIL', count: 2 }], 'Check-in', ['Given names', 'Home address']);
      expect(question).assertContain('Given names');
      expect(question).assertContain('Home address');
      expect(question).assertContain('Check-in');
      expect(firstAppQuestion([{ type: 'IBAN', count: 1 }], 'Bank', []).indexOf('Details')).assertEqual(-1);
    });

    // Error codes and parser messages tell the owner nothing they can act on.
    it('keeps_the_error_message_off_the_failed_result_card_and_says_what_to_do', 0, () => {
      const session = new AgentSession();
      session.handle(event(FINISHED));
      expect(session.result?.detail.includes('selector')).assertFalse();
      expect((session.result?.detail.length ?? 0) > 0).assertTrue();
    });

    it('says_in_the_step_log_that_you_pressed_block', 0, () => {
      const session = new AgentSession();
      session.connect(new QuietControl(), new FakeGatewayProbe(true));
      session.handle(event(APPROVAL));
      session.decide(false);
      session.handle(event(REFUSAL));
      expect(session.entries[session.entries.length - 1].detail).assertEqual(Strings.youBlocked);
    });

    // A policy refusal was not the owner's doing: the row must not claim it was.
    it('keeps_the_policys_reason_on_a_refusal_you_did_not_answer', 0, () => {
      const session = new AgentSession();
      session.handle(event(REFUSAL));
      const detail = session.entries[session.entries.length - 1].detail;
      expect(detail.startsWith('The user did not approve')).assertTrue();
    });

    // "unknown field" is the app's internal word: the owner cannot decide anything from it.
    it('names_a_field_of_unknown_kind_in_plain_words', 0, () => {
      expect(approvalTitle([{ type: 'IBAN', count: 1 }], 'unknown').includes('unknown')).assertFalse();
      expect(intoField('Reference', 'unknown')).assertContain('Reference');
      expect(intoField('Reference', 'unknown').includes('unknown')).assertFalse();
      expect(intoField('', 'unknown').includes('unknown')).assertFalse();
      expect(intoField('Find', 'search')).assertContain('search');
      expect(intoField('Street', 'address')).assertContain('address');
    });

    // Without the line, a task that runs without the saved values looks exactly like one that hides them.
    it('says_when_the_saved_details_could_not_be_loaded_until_the_next_task', 0, () => {
      for (const note of ['owner_secrets_unavailable', 'owner_secrets_failed']) {
        const session = new AgentSession();
        session.connect(new QuietControl(), new FakeGatewayProbe(true));
        session.handle(event(PLAN));
        expect(session.detailsMissing).assertFalse();
        session.handle(event(`{"kind":"progress","step":0,"stage":"observe","note":"${note}"}`));
        session.handle(event(DONE_SENT));
        expect(session.detailsMissing).assertTrue();
        session.task = 'pay the invoice';
        session.start();
        expect(session.detailsMissing).assertFalse();
      }
    });

    // The owner's proof on the phone that the model and the photo reading did something.
    it('says_on_the_result_card_how_many_values_the_model_and_a_photo_hid', 0, async () => {
      const tally = new HiddenTally(new QuietPlanner());
      await tally.plan(request(['rule', 'model', 'image', 'model', 'owner', 'name-run']));
      const session = new AgentSession();
      const finished: PhoneFinishedMessage = {
        kind: 'finished', result: (JSON.parse(DONE_SENT) as FinishedMessage).result, hidden: tally.counts()
      };
      session.handle(event(JSON.stringify(finished)));
      expect(session.result?.hidden).assertEqual('2 hidden by the on-device model · 1 read from a photo');
    });

    it('adds_no_line_about_the_model_or_photos_when_they_hid_nothing', 0, async () => {
      const tally = new HiddenTally(new QuietPlanner());
      await tally.plan(request(['rule', 'owner']));
      expect(hiddenLine(tally.counts())).assertEqual('');
      expect(hiddenLine({ total: 3, model: 0, image: 3 })).assertEqual('3 read from a photo');
    });

    it('shows_a_finished_task_with_nothing_blocked_as_a_success', 0, () => {
      const session = new AgentSession();
      session.handle(event(DONE_SENT));
      expect(session.result?.tone).assertEqual('success');
    });

    // Without the two, the owner cannot see that the phone typed the real value and the cloud only a placeholder.
    it('shows_the_real_value_a_type_step_typed_and_the_placeholder_the_cloud_saw', 0, () => {
      const session = new AgentSession();
      session.handle(event(TYPE_NAME));
      const row = session.entries[0];
      expect(row.title).assertContain('Maria Nowak');
      expect(row.title).assertContain('Recipient name');
      expect(row.title.includes('<TEXT_7>')).assertFalse();
      expect(row.cloud).assertContain('<TEXT_7>');
      expect(row.cloud.includes('Maria')).assertFalse();
    });

    // A step the model wrote in plain words has no second view to show.
    it('adds_no_cloud_line_to_a_step_the_cloud_saw_as_typed', 0, () => {
      const session = new AgentSession();
      session.handle(event(TYPE_NAME.replace('<TEXT_7>', 'Rent Nov').replace('Maria Nowak', 'Rent Nov')));
      expect(session.entries[0].cloud).assertEqual('');
    });

    it('names_a_refusals_app_by_the_label_this_task_opened_it_with', 0, () => {
      const session = new AgentSession();
      session.handle(event(OPEN_BANK));
      session.handle(event(REFUSAL));
      expect(session.entries[session.entries.length - 1].app).assertEqual('Demo Bank');
    });
  });
}

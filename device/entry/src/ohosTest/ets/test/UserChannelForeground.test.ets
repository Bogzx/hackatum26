import { describe, it, expect } from '@ohos/hypium';
import {
  Approval, ApprovalMessage, ApprovalRequest, ApproveCommand, ProgressEvent, ProgressMessage, UserAnswer
} from 'blindfold_core';
import { BusUserChannel } from '../../../main/ets/agent/BusUserChannel';
import { BannerCheck } from '../../../main/ets/bus/Banners';
import { Foreground } from '../../../main/ets/agent/Foreground';
import { LauncherAppCatalog } from '../../../main/ets/agent/LauncherAppCatalog';
import { FakeContext, FakeLauncher, Gate, asContext, element, launcherObject } from './FakeA11y';

// The user channel and the foreground switch it uses, over a fake window and launcher. Gates decide when the
// launcher answers, so no timer decides an outcome.
const AGENT = 'org.blindfold.agent';
const APP = 'org.example.messenger';

class Sent {
  events: Object[] = [];
  kinds(): string {
    return this.events.map((e: Object) => (e as Record<string, Object>)['kind'] as string).join(',');
  }
}

class FakeBanners implements BannerCheck {
  shown: boolean;

  constructor(shown: boolean) {
    this.shown = shown;
  }

  on(): Promise<boolean> {
    return Promise.resolve(this.shown);
  }
}

class Rig {
  sent: Sent = new Sent();
  launcher: FakeLauncher = new FakeLauncher();
  channel: BusUserChannel;

  constructor(banners: boolean = false) {
    const ctx = new FakeContext(element(1, 'root', { 'bundleName': APP }, []));
    const foreground = new Foreground(asContext(ctx), launcherObject(this.launcher) as LauncherAppCatalog, AGENT);
    this.channel = new BusUserChannel((e: Object) => this.sent.events.push(e), foreground, new FakeBanners(banners));
  }
}

function ibanRequest(): ApprovalRequest {
  const r: ApprovalRequest = {
    reason: 'first_app', handle: '<IBAN_1>', values: [{ type: 'IBAN', count: 1 }], value: 'DE89 3704 0044 0532 0130 00', fieldKind: 'iban', app: APP,
    fieldLabel: 'IBAN',
  };
  return r;
}

function drain(): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

export default function userChannelForegroundTest() {
  describe('UserChannelForeground', () => {
    // Dropped here, the step log would show the placeholder where the owner expects the value that was typed.
    it('sends_the_phone_the_typed_text_with_the_real_values', 0, () => {
      const rig = new Rig();
      const progress: ProgressEvent = { step: 5, stage: 'act', note: 'ok', displayText: 'Maria Nowak' };
      rig.channel.progress(progress);
      expect((rig.sent.events[0] as ProgressMessage).displayText).assertEqual('Maria Nowak');
    })

    it('a_cancel_during_bring_forward_shows_no_approval_dialog_and_denies_at_once', 0, async () => {
      const rig = new Rig();
      const gate = new Gate();
      rig.launcher.gates[AGENT] = gate;
      let result: Approval | undefined = undefined;
      rig.channel.approve(ibanRequest()).then((a: Approval) => {
        result = a;
      });
      await drain();
      rig.channel.onCancel();
      gate.open();
      await drain();
      const shown = rig.sent.kinds();
      rig.channel.onCancel();
      expect(shown).assertEqual('');
      expect((result as Approval | undefined)?.kind).assertEqual('denied');
    })

    it('a_cancel_during_bring_forward_asks_nothing_and_cancels_at_once', 0, async () => {
      const rig = new Rig();
      const gate = new Gate();
      rig.launcher.gates[AGENT] = gate;
      let result: UserAnswer | undefined = undefined;
      rig.channel.ask('Which account?').then((a: UserAnswer) => {
        result = a;
      });
      await drain();
      rig.channel.onCancel();
      gate.open();
      await drain();
      const shown = rig.sent.kinds();
      rig.channel.onCancel();
      expect(shown).assertEqual('');
      expect((result as UserAnswer | undefined)?.kind).assertEqual('cancelled');
    })

    it('an_approved_value_is_not_released_when_the_app_it_belongs_to_cannot_be_reopened', 0, async () => {
      const rig = new Rig();
      rig.launcher.outcomes[APP] = 'failed';
      const pending = rig.channel.approve(ibanRequest());
      await drain();
      const msg = rig.sent.events[0] as ApprovalMessage;
      expect(msg.kind).assertEqual('approval');
      const yes: ApproveCommand = { kind: 'approve', requestId: msg.requestId, approved: true };
      rig.channel.onApprove(yes);
      const approval = await pending;
      expect(rig.launcher.launched.join(',')).assertEqual(`${AGENT},${APP}`);
      expect(approval.kind).assertEqual('denied');
    })

    // Dropped, the owner's yes would again switch to the agent's screen and back: two app switches per question.
    it('with_banners_on_an_approval_switches_no_app_and_its_yes_releases_the_value', 0, async () => {
      const rig = new Rig(true);
      const pending = rig.channel.approve(ibanRequest());
      await drain();
      const msg = rig.sent.events[0] as ApprovalMessage;
      expect(msg.kind).assertEqual('approval');
      const yes: ApproveCommand = { kind: 'approve', requestId: msg.requestId, approved: true };
      rig.channel.onApprove(yes);
      const approval = await pending;
      expect(rig.launcher.launched.join(',')).assertEqual('');
      expect(approval.kind).assertEqual('approved');
    })

    it('an_approved_value_is_released_once_its_app_is_back_in_front', 0, async () => {
      const rig = new Rig();
      const pending = rig.channel.approve(ibanRequest());
      await drain();
      const msg = rig.sent.events[0] as ApprovalMessage;
      const yes: ApproveCommand = { kind: 'approve', requestId: msg.requestId, approved: true };
      rig.channel.onApprove(yes);
      expect((await pending).kind).assertEqual('approved');
    })
  })
}

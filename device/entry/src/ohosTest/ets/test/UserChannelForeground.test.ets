import { describe, it, expect } from '@ohos/hypium';
import {
  Approval, ApprovalMessage, ApprovalRequest, ApproveCommand, ProgressEvent, ProgressMessage
} from 'blindfold_core';
import { BusUserChannel } from '../../../main/ets/agent/BusUserChannel';
import { BannerCheck } from '../../../main/ets/bus/Banners';
import { Foreground } from '../../../main/ets/agent/Foreground';
import { LauncherAppCatalog } from '../../../main/ets/agent/LauncherAppCatalog';
import { FakeContext, FakeElement, FakeLauncher, Gate, asContext, element, launcherObject } from './FakeA11y';

// The user channel and the foreground switch it uses, over a fake window and launcher. Gates decide when the
// launcher answers, so no timer decides an outcome.
const AGENT = 'org.blindfold.agent';
const APP = 'org.example.messenger';
const SCENEBOARD = 'com.ohos.sceneboard';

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
  ctx: FakeContext;
  channel: BusUserChannel;

  constructor(banners: boolean = false) {
    const ctx = new FakeContext(appWindow());
    this.ctx = ctx;
    const foreground = new Foreground(asContext(ctx), launcherObject(this.launcher) as LauncherAppCatalog, AGENT);
    this.channel = new BusUserChannel((e: Object) => this.sent.events.push(e), foreground, new FakeBanners(banners));
  }
}

function appWindow(): FakeElement {
  return element(1, 'root', { 'bundleName': APP }, []);
}

// The window in front after the owner tapped Allow once in the notification shade (emulator, 2026-11-28): SceneBoard's
// shade, still pulled down over the app. Back closes it when `closes`.
function openShade(ctx: FakeContext, closes: boolean): FakeElement {
  const clear = element(2, 'Text', { 'text': 'Clear all notifications' }, []);
  const more = element(3, 'Text', { 'text': 'More notifications' }, []);
  const shade = element(1, 'WindowScene', { 'bundleName': SCENEBOARD }, [clear, more]);
  shade.onAction = (name: string) => {
    if (name === 'back' && closes) {
      ctx.root = appWindow();
    }
  };
  return shade;
}

async function answerFromShade(rig: Rig, closes: boolean, approved: boolean): Promise<Approval> {
  const pending = rig.channel.approve(ibanRequest());
  await drain();
  const msg = rig.sent.events[0] as ApprovalMessage;
  rig.ctx.root = openShade(rig.ctx, closes);
  const answer: ApproveCommand = { kind: 'approve', requestId: msg.requestId, approved: approved };
  rig.channel.onApprove(answer);
  return pending;
}

async function frontApp(ctx: FakeContext): Promise<string> {
  return (await ctx.getWindowRootElement()).attrs['bundleName'] as string;
}

function ibanRequest(): ApprovalRequest {
  const r: ApprovalRequest = {
    reason: 'first_app', handle: '<IBAN_1>', values: [{ type: 'IBAN', count: 1 }], labels: [], value: 'DE89 3704 0044 0532 0130 00', fieldKind: 'iban', app: APP,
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

    // Dropped, the owner's yes would again switch to the agent's screen and back (two app switches per question), or
    // a Back meant for the shade would land in the app's form.
    it('with_banners_on_an_approval_switches_no_app_and_its_yes_releases_the_value', 0, async () => {
      const rig = new Rig(true);
      const app = rig.ctx.root;
      const pending = rig.channel.approve(ibanRequest());
      await drain();
      const msg = rig.sent.events[0] as ApprovalMessage;
      expect(msg.kind).assertEqual('approval');
      const yes: ApproveCommand = { kind: 'approve', requestId: msg.requestId, approved: true };
      rig.channel.onApprove(yes);
      const approval = await pending;
      expect(rig.launcher.launched.join(',')).assertEqual('');
      expect(app.actions.join(',')).assertEqual('');
      expect(approval.kind).assertEqual('approved');
    })

    // Dropped, an owner who answers after the banner folded (about 5 s) leaves the shade over the app: the value is
    // typed into nothing and the next step reads the shade.
    it('a_yes_from_the_notification_shade_closes_the_shade_and_releases_the_value_into_the_app', 0, async () => {
      const rig = new Rig(true);
      const approval = await answerFromShade(rig, true, true);
      expect(approval.kind).assertEqual('approved');
      expect(await frontApp(rig.ctx)).assertEqual(APP);
    })

    it('a_no_from_the_notification_shade_also_closes_the_shade_so_the_next_step_reads_the_app', 0, async () => {
      const rig = new Rig(true);
      const approval = await answerFromShade(rig, true, false);
      expect(approval.kind).assertEqual('denied');
      expect(await frontApp(rig.ctx)).assertEqual(APP);
    })

    it('a_yes_from_a_shade_that_will_not_close_releases_nothing', 0, async () => {
      const rig = new Rig(true);
      rig.launcher.outcomes[APP] = 'failed';
      const approval = await answerFromShade(rig, false, true);
      expect(approval.kind).assertEqual('denied');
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

import { wantAgent, WantAgent } from '@kit.AbilityKit';
import { BusinessError, commonEventManager } from '@kit.BasicServicesKit';
import { notificationManager } from '@kit.NotificationKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { AGENT_BUNDLE, EVENT_TO_UI, subscribe } from '../../bus/Bus';
import {
  APPROVAL_SLOT, BannerCheck, EVENT_APPROVAL_ALLOW, EVENT_APPROVAL_BLOCK, REQUEST_ID_KEY
} from '../../bus/Banners';
import { ApprovalMessage } from '../control/Protocol';
import { AgentSession } from '../session/AgentSession';
import { approvalTitle, firstAppQuestion } from '../session/Describe';
import { houseIcon } from './HouseIcon';
import { Strings } from '../strings';

const DOMAIN = 0xB1F0;
const TAG = 'BFBANNER';
// The shade's status notification is id 1 (StatusNotifier).
const BANNER_ID = 2;

interface EventKind {
  kind?: string;
}

// The owner's yes or no as a House Rules banner over the app the agent works in. It listens to the same bus events
// as the agent's screen: an approval posts the banner (only when the system shows our banners; otherwise the
// extension brought the agent's screen forward and its dialog asks), a button answers the session's pending
// approval as the dialog would, and the task's end takes the banner away. The banner never shows the real value.
export class ApprovalBanner {
  private session: AgentSession;
  private banners: BannerCheck;
  // Held for the life of the process: a subscriber nothing refers to is collected and stops receiving.
  private subscribers: commonEventManager.CommonEventSubscriber[] = [];
  private shown: boolean = false;

  constructor(session: AgentSession, banners: BannerCheck) {
    this.session = session;
    this.banners = banners;
  }

  async connect(): Promise<void> {
    this.subscribers.push(await subscribe(EVENT_TO_UI, (data: string) => this.onEvent(data)));
    this.subscribers.push(await this.listen(EVENT_APPROVAL_ALLOW, true));
    this.subscribers.push(await this.listen(EVENT_APPROVAL_BLOCK, false));
  }

  private onEvent(data: string): void {
    let kind = '';
    try {
      kind = (JSON.parse(data) as EventKind).kind ?? '';
    } catch (e) {
      return;
    }
    if (kind === 'approval') {
      this.post(JSON.parse(data) as ApprovalMessage);
    } else if (kind === 'finished') {
      this.close();
    }
  }

  private async post(msg: ApprovalMessage): Promise<void> {
    if (!(await this.banners.on())) {
      return;
    }
    const r = msg.request;
    const text = r.reason === 'first_app' ? firstAppQuestion(r.values, this.session.appName(r.app), r.labels) :
      approvalTitle(r.values, r.fieldKind);
    try {
      const block = await this.button(EVENT_APPROVAL_BLOCK, msg.requestId, 12);
      const allow = await this.button(EVENT_APPROVAL_ALLOW, msg.requestId, 11);
      const icon = await houseIcon.get();
      // Long text: the question names the owner's details, and the shade cuts a basic text at one line.
      await notificationManager.publish({
        id: BANNER_ID,
        notificationSlotType: APPROVAL_SLOT,
        tapDismissed: false,
        smallIcon: icon,
        largeIcon: icon,
        content: {
          notificationContentType: notificationManager.ContentType.NOTIFICATION_CONTENT_LONG_TEXT,
          longText: { title: Strings.houseTitle, text: text, longText: text, briefText: Strings.houseTitle,
            expandedTitle: Strings.houseTitle }
        },
        actionButtons: [{ title: Strings.block, wantAgent: block }, { title: Strings.allowOnce, wantAgent: allow }]
      });
      this.shown = true;
      hilog.info(DOMAIN, TAG, 'banner posted request=%{public}s reason=%{public}s', msg.requestId, r.reason);
    } catch (e) {
      // The extension waits for the answer: with no banner the 120 s timeout denies the value.
      hilog.error(DOMAIN, TAG, 'banner failed %{public}d', (e as BusinessError).code);
    }
  }

  private button(event: string, requestId: string, requestCode: number): Promise<WantAgent> {
    const params: Record<string, Object> = {};
    params[REQUEST_ID_KEY] = requestId;
    return wantAgent.getWantAgent({
      wants: [{ action: event, bundleName: AGENT_BUNDLE, parameters: params }],
      actionType: wantAgent.OperationType.SEND_COMMON_EVENT,
      requestCode: requestCode,
      actionFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG]
    });
  }

  private async listen(event: string, approved: boolean): Promise<commonEventManager.CommonEventSubscriber> {
    const info: commonEventManager.CommonEventSubscribeInfo = { events: [event], publisherBundleName: AGENT_BUNDLE };
    const sub = await commonEventManager.createSubscriber(info);
    commonEventManager.subscribe(sub, (err: BusinessError, ev: commonEventManager.CommonEventData) => {
      if (err && err.code) {
        return;
      }
      const params: Record<string, Object> = ev.parameters ?? {};
      const id: Object | undefined = params[REQUEST_ID_KEY];
      this.answer(typeof id === 'string' ? id as string : '', approved);
    });
    return sub;
  }

  // A button of an older banner (an approval that timed out or was answered on the agent's screen) changes nothing.
  private answer(requestId: string, approved: boolean): void {
    const pending = this.session.approval;
    hilog.info(DOMAIN, TAG, 'banner answer request=%{public}s approved=%{public}s pending=%{public}s', requestId,
      String(approved), pending?.requestId ?? '');
    if (pending === undefined || pending.requestId !== requestId) {
      return;
    }
    this.close();
    this.session.decide(approved);
  }

  private close(): void {
    if (!this.shown) {
      return;
    }
    this.shown = false;
    notificationManager.cancel(BANNER_ID).catch((e: BusinessError) => {
      hilog.warn(DOMAIN, TAG, 'banner cancel failed %{public}d', e.code);
    });
  }
}

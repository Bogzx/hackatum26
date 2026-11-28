import { common, wantAgent, WantAgent } from '@kit.AbilityKit';
import { notificationManager } from '@kit.NotificationKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { AGENT_BUNDLE } from '../../bus/Bus';
import { houseIcon } from './HouseIcon';
import { RefusalView, StatusView } from './HouseStatus';

const DOMAIN = 0xB1F0;
const TAG = 'BFUI';
const NOTIFICATION_ID = 1;
const REFUSAL_FIRST_ID = 100; // slots 0..: a task's refusals; the next task reuses them
export const HOUSE_ABILITY = 'HouseAbility';
// The notification's switch button publishes one of these; only our own bundle receives it (bus/Bus.ets). Each says
// which way to switch, so a second tap on a button that is already stale changes nothing.
export const EVENT_SWITCH_ON = 'org.blindfold.agent.event.SWITCH_ON';
export const EVENT_SWITCH_OFF = 'org.blindfold.agent.event.SWITCH_OFF';

// disabled: the owner has not allowed notifications.
export type PostOutcome = 'posted' | 'disabled' | 'failed';

export interface StatusNotifier {
  // Shows the status, replacing the one shown before.
  post(view: StatusView): Promise<PostOutcome>;
  // One notification per blocked value, in its own slot so it never replaces the status. No app switch.
  postRefusal(view: RefusalView, slot: number): Promise<PostOutcome>;
}

// One notification in the pull-down shade, below the system's own switches: no banner, no sound (OTHER_TYPES), so
// it never covers the app the agent is reading. The system offers no ongoing notification to third-party apps, so
// the owner can swipe it away; the next change of state brings it back.
export class ShadeNotifier implements StatusNotifier {
  async post(view: StatusView): Promise<PostOutcome> {
    try {
      if (!(await notificationManager.isNotificationEnabled())) {
        return 'disabled';
      }
      const open: WantAgent = await wantAgent.getWantAgent({
        wants: [{ bundleName: AGENT_BUNDLE, abilityName: HOUSE_ABILITY }],
        actionType: wantAgent.OperationType.START_ABILITY,
        requestCode: 1,
        actionFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG]
      });
      const flip: WantAgent = await wantAgent.getWantAgent({
        wants: [{ action: view.next ? EVENT_SWITCH_OFF : EVENT_SWITCH_ON, bundleName: AGENT_BUNDLE }],
        actionType: wantAgent.OperationType.SEND_COMMON_EVENT,
        requestCode: view.next ? 2 : 3,
        actionFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG]
      });
      const icon = await houseIcon.get();
      await notificationManager.publish({
        id: NOTIFICATION_ID,
        smallIcon: icon,
        largeIcon: icon,
        notificationSlotType: notificationManager.SlotType.OTHER_TYPES,
        tapDismissed: false,
        wantAgent: open,
        content: {
          notificationContentType: notificationManager.ContentType.NOTIFICATION_CONTENT_BASIC_TEXT,
          normal: { title: view.title, text: view.body }
        },
        actionButtons: [{ title: view.switchLabel, wantAgent: flip }, { title: 'Vault', wantAgent: open }]
      });
      return 'posted';
    } catch (e) {
      hilog.error(DOMAIN, TAG, 'notification failed %{public}d', (e as BusinessError).code);
      return 'failed';
    }
  }

  async postRefusal(view: RefusalView, slot: number): Promise<PostOutcome> {
    try {
      if (!(await notificationManager.isNotificationEnabled())) {
        return 'disabled';
      }
      const icon = await houseIcon.get();
      await notificationManager.publish({
        id: REFUSAL_FIRST_ID + slot,
        smallIcon: icon,
        largeIcon: icon,
        notificationSlotType: notificationManager.SlotType.OTHER_TYPES,
        content: {
          notificationContentType: notificationManager.ContentType.NOTIFICATION_CONTENT_BASIC_TEXT,
          normal: { title: view.title, text: view.body }
        }
      });
      return 'posted';
    } catch (e) {
      hilog.error(DOMAIN, TAG, 'refusal notification failed %{public}d', (e as BusinessError).code);
      return 'failed';
    }
  }
}

// Asks the owner once, with the system's dialog; a refusal is not an error.
export async function askToNotify(context: common.UIAbilityContext): Promise<void> {
  try {
    await notificationManager.requestEnableNotification(context);
  } catch (e) {
    hilog.info(DOMAIN, TAG, 'notifications not allowed %{public}d', (e as BusinessError).code);
  }
}

import { notificationManager } from '@kit.NotificationKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

// The owner's yes or no for a value comes from a banner over the app the agent works in, when the system shows
// House Rules' banners; otherwise the agent's own screen comes forward as before. Both the extension (which decides
// whether to bring anything forward) and the UI (which posts the banner) ask the same question here.
export const APPROVAL_SLOT = notificationManager.SlotType.SOCIAL_COMMUNICATION;
// The banner's buttons publish one of these to our own bundle.
export const EVENT_APPROVAL_ALLOW = 'org.blindfold.agent.event.APPROVAL_ALLOW';
export const EVENT_APPROVAL_BLOCK = 'org.blindfold.agent.event.APPROVAL_BLOCK';
export const REQUEST_ID_KEY = 'requestId';

// The SDK's NotificationSlot type has no banner field, but the object the system returns carries reminderMode,
// whose 0x4 bit is the owner's "Banners" setting (emulator: 59 off, 63 on).
const BANNER_BIT = 4;

interface SlotFlags {
  enabled?: boolean;
  reminderMode?: number;
}

export interface BannerCheck {
  // true when a notification posted now drops down as a banner.
  on(): Promise<boolean>;
}

export class NotificationBanners implements BannerCheck {
  async on(): Promise<boolean> {
    try {
      if (!(await notificationManager.isNotificationEnabled())) {
        return false;
      }
      await notificationManager.addSlot(APPROVAL_SLOT);
      const slot = await notificationManager.getSlot(APPROVAL_SLOT);
      const flags = JSON.parse(JSON.stringify(slot)) as SlotFlags;
      return flags.enabled !== false && ((flags.reminderMode ?? 0) & BANNER_BIT) !== 0;
    } catch (e) {
      hilog.warn(0xB1F0, 'BFBANNER', 'banner check failed %{public}d', (e as BusinessError).code);
      return false;
    }
  }
}

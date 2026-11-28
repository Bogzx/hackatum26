import { commonEventManager, BusinessError } from '@kit.BasicServicesKit';

// UI <-> extension messages inside our own bundle. Both directions are common events restricted to
// org.blindfold.agent: published with bundleName (only our bundle receives them) and subscribed with
// publisherBundleName (only events our bundle published are delivered).
export const AGENT_BUNDLE = 'org.blindfold.agent';
export const EVENT_TO_EXT = 'org.blindfold.agent.event.TO_EXT';
export const EVENT_TO_UI = 'org.blindfold.agent.event.TO_UI';

export function publish(event: string, data: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const info: commonEventManager.CommonEventPublishData = { bundleName: AGENT_BUNDLE, data: data };
    commonEventManager.publish(event, info, (err: BusinessError) => {
      if (err && err.code) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

export async function subscribe(event: string,
  onData: (data: string) => void): Promise<commonEventManager.CommonEventSubscriber> {
  const info: commonEventManager.CommonEventSubscribeInfo = {
    events: [event],
    publisherBundleName: AGENT_BUNDLE
  };
  const sub = await commonEventManager.createSubscriber(info);
  commonEventManager.subscribe(sub, (err: BusinessError, ev: commonEventManager.CommonEventData) => {
    if (err && err.code) {
      return;
    }
    onData(ev.data ?? '');
  });
  return sub;
}

export function unsubscribe(sub: commonEventManager.CommonEventSubscriber): void {
  commonEventManager.unsubscribe(sub);
}

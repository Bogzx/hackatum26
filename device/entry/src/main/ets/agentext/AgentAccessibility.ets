import { AccessibilityExtensionAbility, AccessibilityEvent } from '@kit.AccessibilityKit';
import { commonEventManager } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { AgentHost } from '../agent/AgentHost';
import { A11yDevice } from '../agent/composition';
import { EVENT_TO_EXT, subscribe, unsubscribe } from '../bus/Bus';
import { BusCommand } from '../bus/Messages';

const DOMAIN = 0xB1F0;
const TAG = 'BFA11Y';

// The accessibility extension: the only part of Blindfold that can read and act on other apps. It hosts the
// agent loop (AgentHost) and takes its commands from the agent UI over the bus.
export default class AgentAccessibility extends AccessibilityExtensionAbility {
  private sub: commonEventManager.CommonEventSubscriber | undefined = undefined;
  private host: AgentHost | undefined = undefined;

  onConnect(): void {
    hilog.info(DOMAIN, TAG, 'onConnect');
    this.host = new AgentHost(new A11yDevice(this.context));
    subscribe(EVENT_TO_EXT, (data: string) => {
      this.onData(data);
    }).then((s: commonEventManager.CommonEventSubscriber) => {
      this.sub = s;
      hilog.info(DOMAIN, TAG, 'subscribed to %{public}s', EVENT_TO_EXT);
    }).catch((e: Error) => {
      hilog.error(DOMAIN, TAG, 'subscribe failed %{public}s', JSON.stringify(e));
    });
  }

  onDisconnect(): void {
    hilog.info(DOMAIN, TAG, 'onDisconnect');
    if (this.sub) {
      unsubscribe(this.sub);
      this.sub = undefined;
    }
    this.host = undefined;
  }

  onAccessibilityEvent(event: AccessibilityEvent): void {
  }

  private onData(data: string): void {
    let cmd: BusCommand;
    try {
      cmd = JSON.parse(data) as BusCommand;
    } catch (e) {
      hilog.error(DOMAIN, TAG, 'command is not JSON');
      return;
    }
    if (cmd === null || typeof cmd !== 'object' || typeof cmd.kind !== 'string') {
      hilog.error(DOMAIN, TAG, 'command without kind');
      return;
    }
    hilog.info(DOMAIN, TAG, 'command %{public}s', cmd.kind);
    if (this.host) {
      this.host.onCommand(cmd);
    }
  }
}

import { AccessibilityExtensionAbility, AccessibilityEvent } from '@kit.AccessibilityKit';
import { commonEventManager } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { EVENT_TO_EXT, EVENT_TO_UI, publish, subscribe, unsubscribe } from '../bus/Bus';
import { ProbeCommand, runProbe } from './Probes';
import { coreLinked } from '../agent/CoreLink';
import { ActionScope, Screen } from 'blindfold_core';

const DOMAIN = 0xB1F0;
const TAG = 'BFA11Y';

export default class AgentAccessibility extends AccessibilityExtensionAbility {
  private sub: commonEventManager.CommonEventSubscriber | undefined = undefined;
  private events: number = 0;

  onConnect(): void {
    hilog.info(DOMAIN, TAG, 'onConnect');
    const screen: Screen = { app: '', nodes: [] };
    const scope: ActionScope = { screen: screen, handles: [], apps: [] };
    hilog.info(DOMAIN, TAG, 'core linked: %{public}s', coreLinked(scope).kind);
    subscribe(EVENT_TO_EXT, (data: string) => {
      this.onCommand(data);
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
  }

  onAccessibilityEvent(event: AccessibilityEvent): void {
    this.events++;
    if (event.eventType !== 'click' && this.events % 20 !== 1) {
      return;
    }
    hilog.debug(DOMAIN, TAG, 'event %{public}s #%{public}d', String(event.eventType), this.events);
  }

  private onCommand(data: string): void {
    hilog.info(DOMAIN, TAG, 'cmd %{public}s', data);
    let cmd: ProbeCommand;
    try {
      cmd = JSON.parse(data) as ProbeCommand;
    } catch (e) {
      hilog.error(DOMAIN, TAG, 'bad cmd');
      return;
    }
    const delay = Number(cmd.delay ?? '0');
    setTimeout(() => {
      runProbe(this.context, cmd).then((r: string) => {
        this.reply(cmd.probe, r);
      }).catch((e: Error) => {
        this.reply(cmd.probe, 'err ' + JSON.stringify(e) + ' ' + String(e));
      });
    }, delay > 0 ? delay : 0);
  }

  private reply(probe: string, result: string): void {
    for (const line of result.split('\n')) {
      hilog.info(DOMAIN, TAG, 'probe %{public}s: %{public}s', probe, line);
    }
    publish(EVENT_TO_UI, JSON.stringify(new ProbeReply(probe, result))).catch((e: Error) => {
      hilog.error(DOMAIN, TAG, 'publish failed %{public}s', JSON.stringify(e));
    });
  }
}

class ProbeReply {
  probe: string;
  result: string;

  constructor(probe: string, result: string) {
    this.probe = probe;
    this.result = result;
  }
}

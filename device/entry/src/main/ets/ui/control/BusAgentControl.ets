import { commonEventManager } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { EVENT_TO_EXT, EVENT_TO_UI, publish, subscribe } from '../../bus/Bus';
import { RunnerGatewayMessage } from '../../bus/Messages';
import { AgentControl, AgentListener, GatewayListener, Unsubscribe } from './AgentControl';
import { AgentCommand, AgentEvent } from './Protocol';

const DOMAIN = 0xB1F0;
const TAG = 'BFUI';
// The extension's other messages on the same channel (debug replies) are not for the screen.
const EVENT_KINDS: string[] = ['progress', 'ask', 'approval', 'refusal', 'finished'];

// The real agent: core's control.ts messages over the bus to and from the accessibility extension.
export class BusAgentControl implements AgentControl {
  private listeners: AgentListener[] = [];
  private gatewayListeners: GatewayListener[] = [];
  private ready: Promise<boolean>;
  // Held for as long as the control lives: a subscriber nothing refers to is collected and stops receiving.
  private subscriber: commonEventManager.CommonEventSubscriber | undefined = undefined;

  constructor() {
    this.ready = subscribe(EVENT_TO_UI, (data: string) => this.receive(data))
      .then((subscriber: commonEventManager.CommonEventSubscriber) => {
        this.subscriber = subscriber;
        // A runner that started before the screen answers with its gateway.
        publish(EVENT_TO_EXT, JSON.stringify({ kind: 'hello' })).catch((e: Error) => {
          hilog.error(DOMAIN, TAG, 'hello failed %{public}s', JSON.stringify(e));
        });
        return true;
      }).catch((e: Error) => {
        hilog.error(DOMAIN, TAG, 'subscribe failed %{public}s', JSON.stringify(e));
        return false;
      });
  }

  // Waits for the subscription, so that the first events of a task it starts are not lost.
  async send(command: AgentCommand): Promise<boolean> {
    if (!(await this.ready)) {
      return false;
    }
    try {
      await publish(EVENT_TO_EXT, JSON.stringify(command));
    } catch (e) {
      hilog.error(DOMAIN, TAG, 'send failed %{public}s', JSON.stringify(e));
      return false;
    }
    hilog.info(DOMAIN, TAG, 'sent %{public}s', command.kind);
    return true;
  }

  subscribe(listener: AgentListener): Unsubscribe {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l: AgentListener) => l !== listener);
    };
  }

  onGateway(listener: GatewayListener): Unsubscribe {
    this.gatewayListeners.push(listener);
    return () => {
      this.gatewayListeners = this.gatewayListeners.filter((l: GatewayListener) => l !== listener);
    };
  }

  // A normal app cannot read other apps' labels, so the screen names them by bundle.
  appLabel(app: string): string {
    return app;
  }

  private receive(data: string): void {
    let event: AgentEvent;
    try {
      event = JSON.parse(data) as AgentEvent;
    } catch (e) {
      hilog.error(DOMAIN, TAG, 'event is not JSON');
      return;
    }
    if (event === null || typeof event !== 'object') {
      return;
    }
    if ((event as Object as RunnerGatewayMessage).kind === 'runner_gateway') {
      const gateway = (event as Object as RunnerGatewayMessage).gateway;
      if (typeof gateway === 'string' && gateway !== '') {
        this.gatewayListeners.forEach((l: GatewayListener) => l(gateway));
      }
      return;
    }
    if (!EVENT_KINDS.includes(event.kind)) {
      return;
    }
    hilog.info(DOMAIN, TAG, 'event %{public}s', event.kind);
    this.listeners.forEach((l: AgentListener) => l(event));
  }
}

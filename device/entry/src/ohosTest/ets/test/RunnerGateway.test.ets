import { describe, it, expect } from '@ohos/hypium';
import { commonEventManager } from '@kit.BasicServicesKit';
import { AgentCommand, StartCommand, TaskPlannerError } from 'blindfold_core';
import { EVENT_TO_EXT, EVENT_TO_UI, publish, subscribe, unsubscribe } from '../../../main/ets/bus/Bus';
import { BusAgentControl } from '../../../main/ets/ui/control/BusAgentControl';
import {
  AgentControl, AgentListener, GatewayListener, GatewayProbe, Unsubscribe
} from '../../../main/ets/ui/control/AgentControl';
import { AgentSession, DEFAULT_GATEWAY } from '../../../main/ets/ui/session/AgentSession';
import { RunnerStart, routeStart } from '../runner/RunnerGateway';

// On the Mate the agent loop runs in the UiTest runner, which phone-runner.sh starts with the gateway the phone can
// reach (http://127.0.0.1:P over hdc rport). The app's own default, the emulator's 10.0.2.2:8110, is not reachable
// there.
const RUNNER_GATEWAY = 'http://127.0.0.1:8115';
const REPLY_MS = 4000;

const typed: StartCommand = { kind: 'start', task: 'pay the invoice', blindfold: 'on', gateway: DEFAULT_GATEWAY };

// Records what the screen sends and lets the test announce a runner's gateway.
class RunnerControl implements AgentControl {
  sent: AgentCommand[] = [];
  private gatewayListeners: GatewayListener[] = [];

  send(command: AgentCommand): Promise<boolean> {
    this.sent.push(command);
    return Promise.resolve(true);
  }

  subscribe(listener: AgentListener): Unsubscribe {
    return () => {
    };
  }

  onGateway(listener: GatewayListener): Unsubscribe {
    this.gatewayListeners.push(listener);
    return () => {
    };
  }

  appLabel(app: string): string {
    return app;
  }

  announce(gateway: string): void {
    this.gatewayListeners.forEach((l: GatewayListener) => l(gateway));
  }
}

// Reachable only at the runner's gateway, like a phone.
class PhoneProbe implements GatewayProbe {
  asked: string[] = [];

  reachable(gateway: string): Promise<boolean> {
    this.asked.push(gateway);
    return Promise.resolve(gateway === RUNNER_GATEWAY);
  }
}

export default function runnerGatewayTest() {
  describe('RunnerGateway', () => {
    it('a_task_typed_in_the_app_runs_against_the_gateway_the_runner_was_started_with', 0, () => {
      const r: RunnerStart = routeStart(typed, RUNNER_GATEWAY);
      expect(r.kind).assertEqual('ok');
      if (r.kind === 'ok') {
        expect(r.command.gateway).assertEqual(RUNNER_GATEWAY);
        expect(r.command.task).assertEqual('pay the invoice');
      }
    });

    // Emulator runs start the runner without --gateway-port and name the gateway per task (`--ps gateway`).
    it('a_runner_started_without_a_gateway_runs_the_task_against_the_gateway_the_task_names', 0, () => {
      const perTask: StartCommand = { kind: 'start', task: 't', blindfold: 'on', gateway: 'http://10.0.2.2:8113' };
      const r: RunnerStart = routeStart(perTask, '');
      expect(r.kind).assertEqual('ok');
      if (r.kind === 'ok') {
        expect(r.command.gateway).assertEqual('http://10.0.2.2:8113');
      }
    });

    it('a_task_with_no_gateway_on_a_runner_without_one_is_refused', 0, () => {
      const none: StartCommand = { kind: 'start', task: 't', blindfold: 'on', gateway: '' };
      const r: RunnerStart = routeStart(none, '');
      expect(r.kind).assertEqual('refused');
      if (r.kind === 'refused') {
        const result = r.finished.result as TaskPlannerError;
        expect(result.kind).assertEqual('planner_error');
        expect(result.code).assertEqual('unavailable');
      }
    });

    // Without it the phone shows the gateway as unreachable and Start stays disabled.
    it('the_screen_probes_and_starts_with_the_gateway_the_runner_announces', 0, async () => {
      const control = new RunnerControl();
      const probe = new PhoneProbe();
      const session = new AgentSession();
      session.connect(control, probe);
      await session.checkGateway();
      expect(session.gateway).assertEqual('unreachable');
      control.announce(RUNNER_GATEWAY);
      await session.checkGateway();
      expect(session.gatewayUrl).assertEqual(RUNNER_GATEWAY);
      expect(session.gateway).assertEqual('reachable');
      session.task = 'pay the invoice';
      session.start();
      expect((control.sent[control.sent.length - 1] as StartCommand).gateway).assertEqual(RUNNER_GATEWAY);
    });

    // `aa start --ps task ...` without --ps gateway: the task goes to the gateway the screen already uses.
    it('a_task_started_by_the_shell_without_a_gateway_keeps_the_runners_gateway', 0, () => {
      const control = new RunnerControl();
      const session = new AgentSession();
      session.connect(control, new PhoneProbe());
      control.announce(RUNNER_GATEWAY);
      session.launch('pay the invoice', 'on', '');
      expect((control.sent[control.sent.length - 1] as StartCommand).gateway).assertEqual(RUNNER_GATEWAY);
    });

    // The runner may have started before the screen: the screen asks, and takes the answer from the bus.
    it('the_screen_says_hello_on_the_bus_and_takes_the_runners_answer', 0, async () => {
      let saidHello: () => void = () => {
      };
      const hello = new Promise<boolean>((resolve) => {
        setTimeout(() => resolve(false), REPLY_MS);
        saidHello = () => resolve(true);
      });
      const toExt: commonEventManager.CommonEventSubscriber = await subscribe(EVENT_TO_EXT, (data: string) => {
        if (data === '{"kind":"hello"}') {
          saidHello();
        }
      });
      const control = new BusAgentControl();
      const heard = new Promise<string>((resolve) => {
        setTimeout(() => resolve(''), REPLY_MS);
        control.onGateway((gateway: string) => resolve(gateway));
      });
      expect(await hello).assertTrue();
      await publish(EVENT_TO_UI, JSON.stringify({ kind: 'runner_gateway', gateway: RUNNER_GATEWAY }));
      expect(await heard).assertEqual(RUNNER_GATEWAY);
      unsubscribe(toExt);
    });
  })
}

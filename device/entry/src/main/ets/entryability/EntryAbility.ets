import { AbilityConstant, ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';
import { DeviceAction, StartCommand } from 'blindfold_core';
import { EVENT_TO_EXT, publish } from '../bus/Bus';
import { BusCommand, DebugCommand } from '../bus/Messages';
import { BusAgentControl } from '../ui/control/BusAgentControl';
import { HttpGatewayProbe } from '../ui/control/HttpGatewayProbe';
import { agentSession, DEFAULT_GATEWAY } from '../ui/session/AgentSession';

const DOMAIN = 0xB1F0;
const TAG = 'BFUI';

function param(want: Want, name: string): string {
  const p = want.parameters;
  if (!p) {
    return '';
  }
  const v = p[name];
  return typeof v === 'string' ? (v as string) : '';
}

// `aa start -b org.blindfold.agent -a EntryAbility --ps task "<task>" [--ps blindfold off] [--ps gateway <url>]`
// starts a task without touching the UI (e2e). `--ps cmd observe|apps|open|perform|plan_smoke` (with `app`,
// `action` JSON, `delay` ms) sends a debug command.
export function commandFromWant(want: Want): BusCommand | undefined {
  const task = param(want, 'task');
  const gateway = param(want, 'gateway');
  if (task !== '') {
    const start: StartCommand = {
      kind: 'start', task: task, blindfold: param(want, 'blindfold') === 'off' ? 'off' : 'on', gateway: gateway
    };
    return start;
  }
  const cmd = param(want, 'cmd');
  if (cmd === '') {
    return undefined;
  }
  const debug: DebugCommand = {
    kind: 'debug', cmd: cmd, app: param(want, 'app'), gateway: gateway, delayMs: Number(param(want, 'delay') || '0')
  };
  const action = param(want, 'action');
  if (action !== '') {
    try {
      debug.action = JSON.parse(action) as DeviceAction;
    } catch (e) {
      return undefined;
    }
  }
  return debug;
}

export default class EntryAbility extends UIAbility {
  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    try {
      this.context.getApplicationContext().setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_NOT_SET);
    } catch (err) {
      hilog.error(DOMAIN, TAG, 'Failed to set colorMode. Cause: %{public}s', JSON.stringify(err));
    }
    agentSession.connect(new BusAgentControl(), new HttpGatewayProbe());
    this.forward(want);
  }

  onNewWant(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    this.forward(want);
  }

  private forward(want: Want): void {
    const cmd = commandFromWant(want);
    if (cmd === undefined) {
      return;
    }
    // A task goes through the screen's session, so the screen shows it like one typed in.
    if (cmd.kind === 'start') {
      const start = cmd as StartCommand;
      agentSession.launch(start.task, start.blindfold, start.gateway === '' ? DEFAULT_GATEWAY : start.gateway);
      return;
    }
    publish(EVENT_TO_EXT, JSON.stringify(cmd)).then(() => {
      hilog.info(DOMAIN, TAG, 'sent %{public}s', cmd.kind);
    }).catch((e: Error) => {
      hilog.error(DOMAIN, TAG, 'send failed %{public}s', JSON.stringify(e));
    });
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err) => {
      if (err.code) {
        hilog.error(DOMAIN, TAG, 'Failed to load the content. Cause: %{public}s', JSON.stringify(err));
      }
    });
  }
}

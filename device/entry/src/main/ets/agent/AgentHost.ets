import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  AgentDeps,
  AnswerCommand,
  ApproveCommand,
  CommonWords,
  defaultWords,
  MAX_STEPS,
  PlanRequest,
  PROTOCOL,
  runTask,
  Screen,
  StartCommand,
  TaskOptions,
  TaskResult,
} from 'blindfold_core';
import { EVENT_TO_UI, publish } from '../bus/Bus';
import { BannerCheck, NotificationBanners } from '../bus/Banners';
import { BusCommand, DebugCommand, DebugReply, PhoneFinishedMessage } from '../bus/Messages';
import { errorText, sleep } from './A11yRead';
import { BusUserChannel, ForegroundSwitch } from './BusUserChannel';
import { compose, Device } from './composition';
import { HiddenTally } from './HiddenTally';
import { captureDebug } from '../vision/VisionDebug';

const DOMAIN = 0xB1F0;
const TAG = 'BFHOST';

// What a log line may show of an event: its kind and counters, never screen text or a value. hilog is readable by
// anyone with hdc, and events carry real values (an approval's value, a debug screen).
interface LoggedFields {
  kind: string;
  step?: number;
  stage?: string;
  requestId?: string;
  cmd?: string;
}

class DebugError {
  error: string;

  constructor(error: string) {
    this.error = error;
  }
}

// Runs where the device can read other apps (the accessibility extension, or the UiTest runner): starts core's
// runTask with that device's adapters on a StartCommand and relays the UI's answers, approvals and cancel to the
// running task.
export class AgentHost {
  private device: Device;
  private words: CommonWords | undefined = undefined;
  private user: BusUserChannel | undefined = undefined;
  private debugDeps: AgentDeps | undefined = undefined;
  private banners: BannerCheck = new NotificationBanners();

  constructor(device: Device) {
    this.device = device;
  }

  onCommand(cmd: BusCommand): void {
    switch (cmd.kind) {
      case 'start':
        this.start(cmd as StartCommand);
        return;
      case 'cancel':
        if (this.user) {
          this.user.onCancel();
        }
        return;
      case 'answer':
        if (this.user) {
          this.user.onAnswer(cmd as AnswerCommand);
        }
        return;
      case 'approve':
        if (this.user) {
          this.user.onApprove(cmd as ApproveCommand);
        }
        return;
      case 'debug':
        this.debug(cmd as DebugCommand);
        return;
      case 'hello':
        // The extension runs tasks against the gateway each start names; only the runner answers.
        return;
      default:
        hilog.warn(DOMAIN, TAG, 'unknown command kind');
    }
  }

  private foreground(): ForegroundSwitch {
    return this.device.foreground();
  }

  private commonWords(): CommonWords {
    if (!this.words) {
      this.words = defaultWords();
    }
    return this.words;
  }

  private start(cmd: StartCommand): void {
    if (this.user) {
      hilog.warn(DOMAIN, TAG, 'start ignored: a task is already running');
      return;
    }
    const task = (cmd.task ?? '').trim();
    if (task === '') {
      hilog.warn(DOMAIN, TAG, 'start ignored: empty task');
      return;
    }
    const user = new BusUserChannel((event: Object) => this.send(event), this.foreground(), this.banners);
    this.user = user;
    const options: TaskOptions = {
      sessionId: 'dev-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36),
      task: task,
      blindfold: cmd.blindfold === 'off' ? 'off' : 'on',
      maxSteps: MAX_STEPS,
    };
    hilog.info(DOMAIN, TAG, 'task start session=%{public}s blindfold=%{public}s gateway=%{public}s',
      options.sessionId, options.blindfold, cmd.gateway ?? '');
    const deps = compose(this.device, cmd.gateway ?? '', user, this.commonWords());
    const tally = new HiddenTally(deps.planner);
    deps.planner = tally;
    // The phone stays where the task ended (GP1: the bank's review screen); the result waits on the agent's screen.
    runTask(deps, options).then((result: TaskResult) => {
      // The e2e driver waits for this exact line.
      hilog.info(DOMAIN, 'BlindfoldAgent', 'task_end result=%{public}s steps=%{public}d session=%{public}s',
        result.kind, result.history.length, options.sessionId);
      const done: PhoneFinishedMessage = { kind: 'finished', result: result, hidden: tally.counts() };
      this.send(done);
    }).catch((e: Object) => {
      hilog.error(DOMAIN, TAG, 'task crashed session=%{public}s: %{public}s', options.sessionId, errorText(e));
      hilog.info(DOMAIN, 'BlindfoldAgent', 'task_end result=crashed steps=0 session=%{public}s', options.sessionId);
    }).finally(() => {
      this.user = undefined;
    });
  }

  private debug(cmd: DebugCommand): void {
    this.debugCommand(cmd).then((payload: string) => {
      this.reply(cmd, payload);
    }).catch((e: Object) => {
      this.reply(cmd, JSON.stringify(new DebugError(errorText(e))));
    });
  }

  private async debugCommand(cmd: DebugCommand): Promise<string> {
    if (!this.debugDeps) {
      const user = new BusUserChannel((e: Object) => this.send(e), this.foreground(), this.banners);
      this.debugDeps = compose(this.device, cmd.gateway ?? '', user, this.commonWords());
    }
    const d = this.debugDeps;
    if ((cmd.delayMs ?? 0) > 0) {
      await sleep(Math.min(cmd.delayMs, 10000));
    }
    switch (cmd.cmd) {
      case 'observe':
        return JSON.stringify(await d.screen.observe());
      case 'apps':
        return JSON.stringify(await d.apps.list());
      case 'open':
        return JSON.stringify(await d.apps.open(cmd.app ?? ''));
      case 'perform':
        if (cmd.action === undefined) {
          return JSON.stringify(new DebugError('perform needs an action'));
        }
        return JSON.stringify(await d.performer.perform(cmd.action));
      case 'capture':
        return captureDebug(this.device.context(), d.screen);
      case 'plan_smoke': {
        // A synthetic request with an empty screen: checks the HTTP path without sending any screen text.
        const screen: Screen = { app: 'smoke', nodes: [] };
        const req: PlanRequest = {
          protocol: PROTOCOL, sessionId: 'device-smoke', step: 0, task: 'smoke test', blindfold: 'on',
          screen: screen, apps: [], history: [], handles: []
        };
        const user = new BusUserChannel((e: Object) => this.send(e), this.foreground(), this.banners);
        const planner = compose(this.device, cmd.gateway ?? '', user, this.commonWords()).planner;
        return JSON.stringify(await planner.plan(req));
      }
      default:
        return JSON.stringify(new DebugError('unknown debug command ' + cmd.cmd));
    }
  }

  private reply(cmd: DebugCommand, payload: string): void {
    const r: DebugReply = { kind: 'debug_reply', cmd: cmd.cmd, payload: payload };
    this.send(r);
  }

  private send(event: Object): void {
    const data = JSON.stringify(event);
    const e = JSON.parse(data) as LoggedFields;
    hilog.info(DOMAIN, TAG, 'to ui %{public}s step=%{public}d stage=%{public}s request=%{public}s cmd=%{public}s',
      e.kind, e.step ?? -1, e.stage ?? '', e.requestId ?? '', e.cmd ?? '');
    publish(EVENT_TO_UI, data).catch((e: Object) => {
      hilog.error(DOMAIN, TAG, 'publish failed %{public}s', errorText(e));
    });
  }
}

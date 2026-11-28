import { Want } from '@kit.AbilityKit';
import { DeviceAction, StartCommand } from 'blindfold_core';
import { BusCommand, DebugCommand } from '../bus/Messages';

// What a start of EntryAbility asks for. EntryAbility is exported (the launcher starts it), so any app can start it
// with any parameters; only the shell may start tasks, switch Blindfold off, change the gateway or send debug
// commands. The system writes `ohos.aafwk.param.callerUid` into every start and overwrites a value the caller put
// there itself. `aa start` from hdc runs as root on the emulator and as the shell user on a device.
export const CALLER_UID = 'ohos.aafwk.param.callerUid';
const CALLER_BUNDLE = 'ohos.aafwk.param.callerBundleName';
const SHELL_UIDS: number[] = [0, 2000];

export interface WantOk {
  kind: 'ok';
  command: BusCommand;
}

export interface WantNothing {
  kind: 'nothing';
}

export interface WantRefused {
  kind: 'refused';
  callerUid: number; // -1 when the system set none
  callerBundle: string;
}

export interface WantBadAction {
  kind: 'bad_action';
}

export type WantCommand = WantOk | WantNothing | WantRefused | WantBadAction;

function param(want: Want, name: string): string {
  const p = want.parameters;
  if (!p) {
    return '';
  }
  const v = p[name];
  return typeof v === 'string' ? (v as string) : '';
}

function callerUid(want: Want): number {
  const p = want.parameters;
  if (!p) {
    return -1;
  }
  const v = p[CALLER_UID];
  return typeof v === 'number' ? (v as number) : -1;
}

// `aa start -b org.blindfold.agent -a EntryAbility --ps task "<task>" [--ps blindfold off] [--ps gateway <url>]`
// starts a task without touching the UI (e2e). `--ps cmd observe|apps|open|perform|plan_smoke` (with `app`,
// `action` JSON, `delay` ms) sends a debug command.
export function commandFromWant(want: Want): WantCommand {
  const task = param(want, 'task');
  const cmd = param(want, 'cmd');
  if (task === '' && cmd === '') {
    return { kind: 'nothing' } as WantNothing;
  }
  const uid = callerUid(want);
  if (!SHELL_UIDS.includes(uid)) {
    return { kind: 'refused', callerUid: uid, callerBundle: param(want, CALLER_BUNDLE) } as WantRefused;
  }
  const gateway = param(want, 'gateway');
  if (task !== '') {
    const start: StartCommand = {
      kind: 'start', task: task, blindfold: param(want, 'blindfold') === 'off' ? 'off' : 'on', gateway: gateway
    };
    return { kind: 'ok', command: start } as WantOk;
  }
  const debug: DebugCommand = {
    kind: 'debug', cmd: cmd, app: param(want, 'app'), gateway: gateway, delayMs: Number(param(want, 'delay') || '0')
  };
  const action = param(want, 'action');
  if (action !== '') {
    try {
      debug.action = JSON.parse(action) as DeviceAction;
    } catch (e) {
      return { kind: 'bad_action' } as WantBadAction;
    }
  }
  return { kind: 'ok', command: debug } as WantOk;
}

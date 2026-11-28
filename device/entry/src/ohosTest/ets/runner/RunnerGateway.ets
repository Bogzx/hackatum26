import { FinishedMessage, StartCommand, TaskPlannerError } from 'blindfold_core';

export interface RunnerStartOk {
  kind: 'ok';
  command: StartCommand;
}

export interface RunnerStartRefused {
  kind: 'refused';
  finished: FinishedMessage;
}

export type RunnerStart = RunnerStartOk | RunnerStartRefused;

// The runner runs every task against the gateway it was started with (phone-runner.sh --gateway-port P:
// http://127.0.0.1:P), whatever the screen asked for: the screen's default is the emulator's address, which a
// phone cannot reach. Started without one (emulator runs that pass `--ps gateway` per task), the task's own gateway
// is used; with neither, it runs nothing.
export function routeStart(cmd: StartCommand, gateway: string): RunnerStart {
  const target = gateway !== '' ? gateway : (cmd.gateway ?? '');
  if (target === '') {
    const result: TaskPlannerError = {
      kind: 'planner_error', code: 'unavailable',
      message: 'no gateway: neither the runner (phone-runner.sh --gateway-port) nor the task names one', history: []
    };
    const finished: FinishedMessage = { kind: 'finished', result: result };
    return { kind: 'refused', finished: finished } as RunnerStartRefused;
  }
  const command: StartCommand = { kind: 'start', task: cmd.task, blindfold: cmd.blindfold, gateway: target };
  return { kind: 'ok', command: command } as RunnerStartOk;
}

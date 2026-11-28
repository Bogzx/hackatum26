import { AgentCommand, DeviceAction } from 'blindfold_core';

// The UI <-> extension bus (Bus.ets) carries core's control.ts messages as JSON in the common event's `data`:
// AgentCommand (UI -> extension) and AgentEvent (extension -> UI), tagged with `kind`. On top of those, debug
// commands for on-device tests and manual checks; their replies come back as DebugReply.
export interface DebugCommand {
  kind: 'debug';
  cmd: string; // observe | apps | open | perform | plan_smoke
  app: string; // open
  action?: DeviceAction; // perform
  gateway: string; // plan_smoke; '' = default
  delayMs: number; // wait before running, so a test can bring another app to the front first
}

export interface DebugReply {
  kind: 'debug_reply';
  cmd: string;
  payload: string; // JSON of the result
}

export type BusCommand = AgentCommand | DebugCommand;

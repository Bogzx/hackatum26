import { AgentCommand, DeviceAction, FinishedMessage, HiddenValue, ProgressMessage } from 'blindfold_core';

// The UI <-> extension bus (Bus.ets) carries core's control.ts messages as JSON in the common event's `data`:
// AgentCommand (UI -> extension) and AgentEvent (extension -> UI), tagged with `kind`. On top of those, debug
// commands for on-device tests and manual checks; their replies come back as DebugReply. `finished` also carries
// HiddenCounts.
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

// The screen asks which gateway the agent uses (sent once it listens). Only the UiTest runner answers, with
// RunnerGatewayMessage: it runs every task against the gateway it was started with.
export interface HelloCommand {
  kind: 'hello';
}

export interface RunnerGatewayMessage {
  kind: 'runner_gateway';
  gateway: string;
}

export type BusCommand = AgentCommand | DebugCommand | HelloCommand;

// How many placeholders the task has, and how many of them hide a value that the on-device model, or the reading
// of a photo, caught first. Counts only.
export interface HiddenCounts {
  total: number;
  model: number;
  image: number;
}

// The extension's `finished` message: core's, plus what it counted for the result card.
export interface PhoneFinishedMessage extends FinishedMessage {
  hidden?: HiddenCounts;
}

// The finished `progress` message also carries every value the task hid, for the House Rules vault. Phone only: it
// is never logged and never reaches the notification.
export interface PhoneProgressMessage extends ProgressMessage {
  hidden?: HiddenValue[];
}

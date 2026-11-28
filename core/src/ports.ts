// Every core port. Each has one real adapter (device or gateway) and one fake in src/fakes/.
// Core imports nothing platform-specific; adapters implement these interfaces.

import {
  ActionOutcome,
  AppListResult,
  Approval,
  ObserveResult,
  PlanResult,
  UserAnswer,
} from './result';
import { BackAction, HomeAction, LongPressAction, PlanRequest, ScrollAction, StepRecord, TapAction } from './wire';

// Typing a resolved value: `value` is the literal text, with every handle already restored on the device.
export interface SetTextAction {
  type: 'set_text';
  target: number;
  value: string;
}

// What the device actually performs. Node ids refer to the last observed screen.
export type DeviceAction = TapAction | LongPressAction | ScrollAction | BackAction | HomeAction | SetTextAction;

// Reads the foreground window (accessibility tree).
export interface ScreenReader {
  observe(): Promise<ObserveResult>;
}

// Performs one resolved action on the last observed screen.
export interface ActionPerformer {
  perform(action: DeviceAction): Promise<ActionOutcome>;
}

// Installed launchable apps.
export interface AppCatalog {
  list(): Promise<AppListResult>;
  open(app: string): Promise<ActionOutcome>;
}

// The cloud planner behind the gateway (HttpPlanner on the device).
export interface Planner {
  plan(request: PlanRequest): Promise<PlanResult>;
}

// The phone asks before a vault value goes into a field the sink policy does not accept by itself.
// `value` is the real value: it is shown on the phone only.
export interface ApprovalRequest {
  handle: string;
  valueType: string;
  value: string;
  fieldKind: string;
  app: string;
  fieldLabel: string;
}

export interface RefusalNotice {
  handle: string;
  valueType: string;
  fieldKind: string;
  app: string;
  reason: string; // with handles, as the step's note in the history
  displayReason?: string; // the same with the real values, for the phone only
}

export type ProgressStage = 'observe' | 'plan' | 'act' | 'finished';

export interface ProgressEvent {
  step: number;
  stage: ProgressStage;
  note: string;
  record?: StepRecord;
  // For the phone's step log only, with the record; never in a PlanRequest. The opened app's label, the
  // target's real name on the raw screen (fieldkind's displayLabel), the record's note with every handle the
  // vault knows replaced by its value, and for a type step (typed or refused) the text the planner asked for,
  // its handles replaced the same way.
  appLabel?: string;
  targetLabel?: string;
  displayNote?: string;
  displayText?: string;
}

// The user on the phone: questions, approvals, refusals, progress and cancel.
export interface UserChannel {
  ask(question: string): Promise<UserAnswer>;
  approve(request: ApprovalRequest): Promise<Approval>;
  showRefusal(notice: RefusalNotice): void;
  progress(event: ProgressEvent): void;
  cancelRequested(): boolean;
}

export interface Clock {
  nowMs(): number; // UTC epoch milliseconds
  sleep(ms: number): Promise<void>;
}

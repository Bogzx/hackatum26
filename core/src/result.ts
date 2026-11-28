// Typed result variants shared by the ports and the use cases. Every failure is a variant with a `kind`,
// never null, undefined, an empty list or a thrown string.

import { AppEntry, PlanActionResponse, PlanErrorResponse, StepRecord } from './wire';

// One node of the foreground window as the device read it: unmasked text. Never leaves the device.
export interface RawNode {
  id: number;
  role: string;
  text: string;
  hint: string;
  bounds: number[]; // x1, y1, x2, y2, or [] when the position could not be read
  flags: string[];
  parent: number; // -1 for a root
}

export interface RawScreen {
  kind: 'ok';
  app: string; // bundle name of the foreground app
  nodes: RawNode[];
}

export type ObserveErrorCode = 'no_window' | 'timeout' | 'failed';

export interface ObserveError {
  kind: 'error';
  code: ObserveErrorCode;
  message: string;
}

export type ObserveResult = RawScreen | ObserveError;

export interface OutcomeOk {
  kind: 'ok';
}

export interface OutcomeNotFound {
  kind: 'not_found';
  message: string;
}

export interface OutcomeFailed {
  kind: 'failed';
  message: string;
}

export type ActionOutcome = OutcomeOk | OutcomeNotFound | OutcomeFailed;

export interface AppListOk {
  kind: 'ok';
  apps: AppEntry[];
}

export interface AppListError {
  kind: 'error';
  message: string;
}

export type AppListResult = AppListOk | AppListError;

export interface UserAnswered {
  kind: 'answer';
  text: string;
}

export interface UserCancelled {
  kind: 'cancelled';
}

export type UserAnswer = UserAnswered | UserCancelled;

export interface ApprovalGranted {
  kind: 'approved';
}

export interface ApprovalDenied {
  kind: 'denied';
}

export type Approval = ApprovalGranted | ApprovalDenied;

// The gateway could not be reached or sent something that is not a PlanResponse.
export interface PlannerUnavailable {
  kind: 'unavailable';
  message: string;
}

export type PlanResult = PlanActionResponse | PlanErrorResponse | PlannerUnavailable;

// `summary` and `reason` are the planner's words with handles. The display copies have every handle the vault knows
// replaced by its value: for the owner's phone only (result card), never in a PlanRequest.
export interface TaskDone {
  kind: 'done';
  summary: string;
  displaySummary?: string;
  history: StepRecord[];
}

// agent_gave_up: the planner chose `fail`. observe_failed: OBSERVE_ATTEMPTS screen reads in a row failed.
// invalid_actions: three invalid actions in a row. apps_unavailable: the installed apps could not be listed.
export type TaskFailCause = 'agent_gave_up' | 'observe_failed' | 'invalid_actions' | 'apps_unavailable';

export interface TaskFailed {
  kind: 'failed';
  cause: TaskFailCause;
  reason: string;
  displayReason?: string;
  history: StepRecord[];
}

export interface TaskCancelled {
  kind: 'cancelled';
  history: StepRecord[];
}

export interface TaskStepLimit {
  kind: 'step_limit';
  history: StepRecord[];
}

// code is a PlanErrorCode from the gateway, or 'unavailable' when the gateway could not be reached.
export interface TaskPlannerError {
  kind: 'planner_error';
  code: string;
  message: string;
  history: StepRecord[];
}

export type TaskResult = TaskDone | TaskFailed | TaskCancelled | TaskStepLimit | TaskPlannerError;

// A detector that could not run (no model loaded, out of memory, error inside the runtime).
export interface DetectorUnavailable {
  kind: 'unavailable';
  message: string;
}

export interface DetectorFailed {
  kind: 'failed';
  message: string;
}

// One verdict per PiiCandidate, matched by `id`. `score` is the detector's confidence in [0, 1] that the span
// is personal; `personal` is its decision at its own threshold.
export interface PiiVerdict {
  id: number;
  personal: boolean;
  score: number;
}

export interface PiiDetected {
  kind: 'ok';
  verdicts: PiiVerdict[];
}

export type PiiResult = PiiDetected | DetectorUnavailable | DetectorFailed;

// One line of text read from an image node, with its box in screen coordinates (x1, y1, x2, y2).
export interface ImageTextLine {
  text: string;
  bounds: number[];
}

export interface ImageTextRead {
  kind: 'ok';
  lines: ImageTextLine[];
}

// denied: the user or the system refused the screen capture.
export interface ImageTextDenied {
  kind: 'denied';
  message: string;
}

export type ImageTextResult = ImageTextRead | DetectorUnavailable | ImageTextDenied | DetectorFailed;

// 'detail': any other value the owner keeps (a document number, a date of birth, a member code), named by its label.
export type OwnerSecretKind = 'name' | 'iban' | 'address' | 'phone' | 'email' | 'detail';

// A value the owner saved on the phone. Never leaves the device.
export interface OwnerSecret {
  kind: OwnerSecretKind;
  value: string;
  label?: string; // a detail's label, as the owner wrote it ("Document number"); unused for the other kinds
}

// `secrets` is empty when the owner saved nothing.
export interface OwnerSecretsLoaded {
  kind: 'ok';
  secrets: OwnerSecret[];
}

export type OwnerSecretsResult = OwnerSecretsLoaded | DetectorUnavailable | DetectorFailed;

// The names the phone remembers (NameMemory), oldest first.
export interface NamesRemembered {
  kind: 'ok';
  names: string[];
}

export interface NamesStored {
  kind: 'ok';
}

export interface NameMemoryFailed {
  kind: 'failed';
  message: string;
}

export type NameMemoryResult = NamesRemembered | NameMemoryFailed;
export type NameMemoryWriteResult = NamesStored | NameMemoryFailed;

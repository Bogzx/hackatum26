// Every core port. Each has one real adapter (device or gateway) and one fake in src/fakes/.
// Core imports nothing platform-specific; adapters implement these interfaces.

import {
  ActionOutcome,
  AppListResult,
  Approval,
  ImageTextResult,
  NameMemoryResult,
  NameMemoryWriteResult,
  ObserveResult,
  OwnerSecretsResult,
  PiiResult,
  PlanResult,
} from './result';
import { ValueType } from './rules/span';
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

// The phone asks before vault values go into a field the sink policy does not accept by itself, once per type
// action: `handle` lists the values asked about (space-separated), `values` counts them by type in the order they
// come (the dialog names each type with its count; a yes releases exactly these values), and `value` is the whole
// text that would be typed, real values included: shown on the phone only.
// Why the owner is asked, the only two cases left (owner, 2026-11-28): an IBAN, card number or owner detail going into
// an app it has not gone into in this task (first_app), and a value read from a password field going into an app
// (secret_origin). A yes allows that app for the rest of the task.
export type ApprovalReason = 'first_app' | 'secret_origin';

export interface ApprovalValue {
  type: string;
  count: number;
}

export interface ApprovalRequest {
  reason: ApprovalReason;
  handle: string;
  values: ApprovalValue[];
  labels: string[]; // the labels of the owner details the yes releases, for the phone's dialog ([] when none)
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
  code?: string; // why: wrong_field | misread | denied (restore.ts RefusalCode) | owner_must_confirm (agent.ts), so the phone can say it in its own words
  control?: string; // owner_must_confirm: the label of the control only the owner presses, for the phone only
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
  // On the 'finished' event only, for the phone's vault screen: every value this task hid from the cloud, in handle
  // order ([] with Blindfold off). Never in a PlanRequest.
  hidden?: HiddenValue[];
}

// A value the task hid: the placeholder the cloud saw and the real value the phone kept.
export interface HiddenValue {
  handle: string;
  type: ValueType;
  value: string;
  originApp: string;
}

// The user on the phone: approvals, refusals, progress and cancel. The agent never asks the owner a question
// (owner, 2026-11-28): a model that tries gets an invalid action and a repair turn.
export interface UserChannel {
  approve(request: ApprovalRequest): Promise<Approval>;
  showRefusal(notice: RefusalNotice): void;
  progress(event: ProgressEvent): void;
  cancelRequested(): boolean;
}

export interface Clock {
  nowMs(): number; // UTC epoch milliseconds
  sleep(ms: number): Promise<void>;
}

// The screen around a candidate, the same for every candidate of one screen (screenGist in pii-encode.ts).
export interface ScreenGist {
  title: string; // the screen's title text ('' when none)
  types: string[]; // rule span types present in the screen's texts, in GIST_ORDER
}

// A word of screen text the rules and the word filter would let through, with the context it appeared in
// (pii-encode-v3, ml/model/ENCODING.md; built by screenCandidates in pii-encode.ts). Raw text: the detector runs
// on the device. `id` matches the verdict to the candidate.
export interface PiiCandidate {
  id: number;
  text: string; // the word
  nodeText: string; // the whole text of its node
  start: number; // where the word starts in nodeText (UTF-16)
  role: string; // the node's role
  label: string; // an input node's field label (fieldLabel), '' for any other node
  neighbours: string[]; // texts of the 2 text nodes before and the 2 after, without ancestors and descendants
  flags: string[]; // the node's own flags
  parentRole: string; // '' for a root
  parentFlags: string[]; // [] for a root
  fieldKind: string; // an input node's classifyField, '' for any other node
  gist: ScreenGist; // the screen's title and the rule types on it
  remembered?: boolean; // true when the word is part of a name the phone remembers (memory.ts); absent otherwise
}

// Decides per span whether it is personal data. It may only make masking stricter: the rules mask first.
export interface PiiDetector {
  detect(candidates: PiiCandidate[]): Promise<PiiResult>;
}

// An image node of the last observed screen.
export interface ImageNode {
  id: number;
  bounds: number[]; // x1, y1, x2, y2
}

// Reads the text shown inside an image node (screen capture, crop, OCR on the device).
export interface ImageText {
  read(node: ImageNode): Promise<ImageTextResult>;
}

// The values the owner saved on the phone (encrypted store): always masked, tagged by their kind.
export interface OwnerSecrets {
  load(): Promise<OwnerSecretsResult>;
}

// Names the phone saw where the context says they are a name (a name field, an owner's saved name), kept on the
// phone across sessions (encrypted store, never sent): a remembered name is masked wherever it shows again, also
// where the context is weak (a chat line, a notification). Stricter only: an entry can only add masking.
export interface NameMemory {
  remembered(): Promise<NameMemoryResult>;
  // Adds names not remembered yet (memory.ts mergeNames: case-insensitive, oldest out past MAX_NAMES).
  remember(names: string[]): Promise<NameMemoryWriteResult>;
}

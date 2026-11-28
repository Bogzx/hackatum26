// Wire format between the device and the gateway, protocol 1. Single source of truth: the gateway imports
// these types from ../core/src/wire. Written in the ArkTS-compatible subset that test/architecture.test.ts checks.

export const PROTOCOL: number = 1;

export type Blindfold = 'on' | 'off';

export type Direction = 'up' | 'down' | 'left' | 'right';

// `unchanged`: a tap the device performed, after which the next screen read was the same as the one it acted on.
export type StepOutcome = 'ok' | 'refused' | 'not_found' | 'invalid' | 'failed' | 'unchanged';

export type PlanErrorCode = 'bad_request' | 'llm_timeout' | 'llm_failed' | 'invalid_plan' | 'spend_cap';

export type ActionType =
  | 'tap'
  | 'long_press'
  | 'type'
  | 'scroll'
  | 'back'
  | 'home'
  | 'open_app'
  | 'wait'
  | 'done'
  | 'fail';

export const ACTION_TYPES: ActionType[] = [
  'tap',
  'long_press',
  'type',
  'scroll',
  'back',
  'home',
  'open_app',
  'wait',
  'done',
  'fail',
];

export const DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];

export const NODE_FLAGS: string[] = [
  'clickable',
  'editable',
  'checkable',
  'checked',
  'scrollable',
  'focused',
  'selected',
  'password',
];

// Scroll target meaning "the whole screen".
export const SCREEN_TARGET: number = -1;

// Root marker for WireNode.parent.
export const NO_PARENT: number = -1;

export const MAX_WAIT_MS: number = 3000;

export interface WireNode {
  id: number;
  role: string;
  text: string;
  hint: string;
  bounds: number[]; // x1, y1, x2, y2, or [] when the phone could not read the node's position
  flags: string[]; // subset of NODE_FLAGS
  parent: number; // NO_PARENT for a root
}

export interface Screen {
  app: string; // bundle name of the foreground app
  nodes: WireNode[];
}

export interface AppEntry {
  app: string;
  label: string;
}

// What on the phone masked a value: the owner's saved values, a rule (typed spans and the default-deny word
// filter), a run of capitalised words in prose, the on-device PII model, or text read from a picture.
export type HandleSource = 'owner' | 'rule' | 'name-run' | 'model' | 'image';
export const HANDLE_SOURCES: HandleSource[] = ['owner', 'rule', 'name-run', 'model', 'image'];

export interface HandleInfo {
  handle: string; // e.g. <IBAN_1>
  type: string; // IBAN, EMAIL, PHONE, CARD, AMOUNT, DATE, NUM, URL, TEXT, NAME, ADDRESS (free text: <TEXT_n>)
  originApp: string;
  source?: HandleSource; // the first one that masked the value; absent in requests from older phones
  label?: string; // an owner detail's label, masked like screen text; absent for every other handle
}

export interface TapAction {
  type: 'tap';
  target: number;
}

export interface LongPressAction {
  type: 'long_press';
  target: number;
}

export interface TypeAction {
  type: 'type';
  target: number;
  text: string; // literal words and handles mixed
}

export interface ScrollAction {
  type: 'scroll';
  target: number; // SCREEN_TARGET = whole screen
  direction: Direction;
}

export interface BackAction {
  type: 'back';
}

export interface HomeAction {
  type: 'home';
}

export interface OpenAppAction {
  type: 'open_app';
  app: string;
}

export interface WaitAction {
  type: 'wait';
  ms: number; // 0..MAX_WAIT_MS
}

export interface DoneAction {
  type: 'done';
  summary: string;
}

export interface FailAction {
  type: 'fail';
  reason: string;
}

export type Action =
  | TapAction
  | LongPressAction
  | TypeAction
  | ScrollAction
  | BackAction
  | HomeAction
  | OpenAppAction
  | WaitAction
  | DoneAction
  | FailAction;

export interface StepRecord {
  step: number;
  action: Action;
  outcome: StepOutcome;
  note: string;
}

export interface PlanRequest {
  protocol: number; // PROTOCOL
  sessionId: string;
  step: number;
  task: string;
  blindfold: Blindfold;
  screen: Screen;
  apps: AppEntry[];
  history: StepRecord[];
  handles: HandleInfo[];
}

export interface Usage {
  promptTokens: number;
  completionTokens: number;
  costMicroUsd: number; // integer micro-dollars
  cached: boolean;
}

export interface PlanActionResponse {
  kind: 'action';
  action: Action;
  thought: string;
  usage: Usage;
}

export interface PlanErrorResponse {
  kind: 'error';
  code: PlanErrorCode;
  message: string;
}

export type PlanResponse = PlanActionResponse | PlanErrorResponse;

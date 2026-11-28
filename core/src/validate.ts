// Validates an Action that arrived as untrusted JSON (model output on the gateway, the gateway's reply on the
// device) against the masked screen it is meant for. The result is a fresh, typed Action built field by field,
// so nothing unexpected from the input can pass through.

import {
  Action,
  ACTION_TYPES,
  AppEntry,
  AskUserAction,
  BackAction,
  Direction,
  DIRECTIONS,
  DoneAction,
  FailAction,
  HomeAction,
  LongPressAction,
  MAX_WAIT_MS,
  OpenAppAction,
  PlanRequest,
  SCREEN_TARGET,
  Screen,
  ScrollAction,
  TapAction,
  TypeAction,
  WaitAction,
} from './wire';

// A value from JSON.parse: an object, array, string, number, boolean or null.
export type JsonValue = Object | null | undefined;

export type ActionErrorCode =
  | 'bad_json'
  | 'not_object'
  | 'missing_field'
  | 'wrong_type'
  | 'unexpected_field'
  | 'unknown_type'
  | 'unknown_target'
  | 'not_a_field'
  | 'unknown_handle'
  | 'bad_direction'
  | 'wait_out_of_range'
  | 'unknown_app'
  | 'empty_text';

export interface ValidAction {
  kind: 'ok';
  action: Action;
}

export interface InvalidAction {
  kind: 'invalid';
  code: ActionErrorCode;
  field: string;
  message: string; // for the repair prompt and the logs, never for the user
}

export type ActionValidation = ValidAction | InvalidAction;

// What an action may refer to: node ids on the screen, handles in the vault, apps on the phone.
export interface ActionScope {
  screen: Screen;
  handles: string[];
  apps: AppEntry[];
}

export interface JsonOk {
  kind: 'ok';
  value: JsonValue;
}

export interface JsonBad {
  kind: 'bad_json';
  message: string;
}

export type JsonParse = JsonOk | JsonBad;

interface NumberField {
  kind: 'ok';
  value: number;
}

interface StringField {
  kind: 'ok';
  value: string;
}

type NumberRead = NumberField | InvalidAction;
type StringRead = StringField | InvalidAction;

export function parseJson(text: string): JsonParse {
  try {
    const value: JsonValue = JSON.parse(text) as JsonValue;
    const ok: JsonOk = { kind: 'ok', value: value };
    return ok;
  } catch (e) {
    const bad: JsonBad = { kind: 'bad_json', message: (e as Error).message };
    return bad;
  }
}

export function scopeOf(request: PlanRequest): ActionScope {
  const handles: string[] = request.handles.map((h) => h.handle);
  const scope: ActionScope = { screen: request.screen, handles: handles, apps: request.apps };
  return scope;
}

// Every handle-shaped token (<TYPE_n>, TYPE in A-Z, n in 0-9) in a text, in order, with repeats.
export function findHandles(text: string): string[] {
  const found: string[] = [];
  let i = 0;
  while (i < text.length) {
    const end = handleEndAt(text, i);
    if (end > i) {
      found.push(text.substring(i, end));
      i = end;
    } else {
      i++;
    }
  }
  return found;
}

// If a handle starts at `start`, the index just past its '>'; otherwise `start`.
export function handleEndAt(text: string, start: number): number {
  if (text.charAt(start) !== '<') {
    return start;
  }
  let i = start + 1;
  let letters = 0;
  while (i < text.length && isUpper(text.charCodeAt(i))) {
    i++;
    letters++;
  }
  if (letters === 0 || text.charAt(i) !== '_') {
    return start;
  }
  i++;
  let digits = 0;
  while (i < text.length && isDigit(text.charCodeAt(i))) {
    i++;
    digits++;
  }
  if (digits === 0 || text.charAt(i) !== '>') {
    return start;
  }
  return i + 1;
}

export function validateActionJson(text: string, scope: ActionScope): ActionValidation {
  const parsed = parseJson(text);
  if (parsed.kind === 'bad_json') {
    return invalid('bad_json', '', 'not valid JSON: ' + parsed.message);
  }
  return validateAction(parsed.value, scope);
}

export function validateAction(raw: JsonValue, scope: ActionScope): ActionValidation {
  if (raw === null || raw === undefined || typeof raw !== 'object' || Array.isArray(raw)) {
    return invalid('not_object', '', 'the action must be a JSON object');
  }
  const obj = raw as Record<string, JsonValue>;
  const typeRead = readString(obj, 'type');
  if (typeRead.kind === 'invalid') {
    return typeRead;
  }
  const type = typeRead.value;
  if (!isActionType(type)) {
    return invalid('unknown_type', 'type', 'unknown action type "' + type + '"; use one of ' + ACTION_TYPES.join(', '));
  }
  const extra = unexpectedField(obj, fieldsOf(type));
  if (extra.length > 0) {
    return invalid('unexpected_field', extra, 'field "' + extra + '" is not allowed on a ' + type + ' action');
  }
  switch (type) {
    case 'tap':
      return validateTap(obj, scope);
    case 'long_press':
      return validateLongPress(obj, scope);
    case 'type':
      return validateType(obj, scope);
    case 'scroll':
      return validateScroll(obj, scope);
    case 'back': {
      const back: BackAction = { type: 'back' };
      return ok(back);
    }
    case 'home': {
      const home: HomeAction = { type: 'home' };
      return ok(home);
    }
    case 'open_app':
      return validateOpenApp(obj, scope);
    case 'wait':
      return validateWait(obj);
    case 'ask_user':
      return validateAskUser(obj);
    case 'done':
      return validateDone(obj);
    default:
      return validateFail(obj);
  }
}

function validateTap(obj: Record<string, JsonValue>, scope: ActionScope): ActionValidation {
  const target = readTarget(obj, scope, false);
  if (target.kind === 'invalid') {
    return target;
  }
  const action: TapAction = { type: 'tap', target: target.value };
  return ok(action);
}

function validateLongPress(obj: Record<string, JsonValue>, scope: ActionScope): ActionValidation {
  const target = readTarget(obj, scope, false);
  if (target.kind === 'invalid') {
    return target;
  }
  const action: LongPressAction = { type: 'long_press', target: target.value };
  return ok(action);
}

function validateType(obj: Record<string, JsonValue>, scope: ActionScope): ActionValidation {
  const target = readTarget(obj, scope, false);
  if (target.kind === 'invalid') {
    return target;
  }
  // Text goes only into a field the phone reports as editable: a text that shows a value (a dialer's number
  // display) or a control that opens a field ("Phone number" in a contact form) takes nothing, and the planner has
  // to tap or use the keys instead.
  for (const node of scope.screen.nodes) {
    if (node.id === target.value && node.flags.indexOf('editable') < 0) {
      return invalid('not_a_field', 'target', 'target ' + target.value + ' is a ' + node.role +
        ', not a text field (no editable flag); type only into an editable node, or tap what opens the field first');
    }
  }
  const text = readString(obj, 'text');
  if (text.kind === 'invalid') {
    return text;
  }
  const handles = findHandles(text.value);
  for (const h of handles) {
    if (scope.handles.indexOf(h) < 0) {
      return invalid('unknown_handle', 'text', 'handle ' + h + ' does not exist; use only handles listed in the request');
    }
  }
  const action: TypeAction = { type: 'type', target: target.value, text: text.value };
  return ok(action);
}

function validateScroll(obj: Record<string, JsonValue>, scope: ActionScope): ActionValidation {
  const target = readTarget(obj, scope, true);
  if (target.kind === 'invalid') {
    return target;
  }
  const direction = readString(obj, 'direction');
  if (direction.kind === 'invalid') {
    return direction;
  }
  let dir: Direction = 'down';
  let known = false;
  for (const d of DIRECTIONS) {
    if (d === direction.value) {
      dir = d;
      known = true;
    }
  }
  if (!known) {
    return invalid('bad_direction', 'direction', 'direction must be one of ' + DIRECTIONS.join(', '));
  }
  const action: ScrollAction = { type: 'scroll', target: target.value, direction: dir };
  return ok(action);
}

function validateOpenApp(obj: Record<string, JsonValue>, scope: ActionScope): ActionValidation {
  const app = readString(obj, 'app');
  if (app.kind === 'invalid') {
    return app;
  }
  let known = false;
  for (const entry of scope.apps) {
    if (entry.app === app.value) {
      known = true;
    }
  }
  if (!known) {
    return invalid('unknown_app', 'app', 'app "' + app.value + '" is not in the apps list; use its bundle name');
  }
  const action: OpenAppAction = { type: 'open_app', app: app.value };
  return ok(action);
}

function validateWait(obj: Record<string, JsonValue>): ActionValidation {
  const ms = readInteger(obj, 'ms');
  if (ms.kind === 'invalid') {
    return ms;
  }
  if (ms.value < 0 || ms.value > MAX_WAIT_MS) {
    return invalid('wait_out_of_range', 'ms', 'ms must be between 0 and ' + MAX_WAIT_MS);
  }
  const action: WaitAction = { type: 'wait', ms: ms.value };
  return ok(action);
}

function validateAskUser(obj: Record<string, JsonValue>): ActionValidation {
  const question = readNonEmpty(obj, 'question');
  if (question.kind === 'invalid') {
    return question;
  }
  const action: AskUserAction = { type: 'ask_user', question: question.value };
  return ok(action);
}

function validateDone(obj: Record<string, JsonValue>): ActionValidation {
  const summary = readString(obj, 'summary');
  if (summary.kind === 'invalid') {
    return summary;
  }
  const action: DoneAction = { type: 'done', summary: summary.value };
  return ok(action);
}

function validateFail(obj: Record<string, JsonValue>): ActionValidation {
  const reason = readString(obj, 'reason');
  if (reason.kind === 'invalid') {
    return reason;
  }
  const action: FailAction = { type: 'fail', reason: reason.value };
  return ok(action);
}

function isActionType(type: string): boolean {
  for (const t of ACTION_TYPES) {
    if (t === type) {
      return true;
    }
  }
  return false;
}

function fieldsOf(type: string): string[] {
  switch (type) {
    case 'tap':
    case 'long_press':
      return ['type', 'target'];
    case 'type':
      return ['type', 'target', 'text'];
    case 'scroll':
      return ['type', 'target', 'direction'];
    case 'open_app':
      return ['type', 'app'];
    case 'wait':
      return ['type', 'ms'];
    case 'ask_user':
      return ['type', 'question'];
    case 'done':
      return ['type', 'summary'];
    case 'fail':
      return ['type', 'reason'];
    default:
      return ['type'];
  }
}

// The first key of obj that is not in allowed, or '' when there is none.
function unexpectedField(obj: Record<string, JsonValue>, allowed: string[]): string {
  for (const key of Object.keys(obj)) {
    if (allowed.indexOf(key) < 0) {
      return key;
    }
  }
  return '';
}

function readTarget(obj: Record<string, JsonValue>, scope: ActionScope, screenAllowed: boolean): NumberRead {
  const target = readInteger(obj, 'target');
  if (target.kind === 'invalid') {
    return target;
  }
  if (screenAllowed && target.value === SCREEN_TARGET) {
    return target;
  }
  for (const node of scope.screen.nodes) {
    if (node.id === target.value) {
      return target;
    }
  }
  return invalid('unknown_target', 'target', 'target ' + target.value + ' is not a node id on the current screen');
}

function readInteger(obj: Record<string, JsonValue>, key: string): NumberRead {
  const v = obj[key];
  if (v === undefined || v === null) {
    return invalid('missing_field', key, 'missing field "' + key + '"');
  }
  if (typeof v !== 'number' || !Number.isInteger(v)) {
    return invalid('wrong_type', key, 'field "' + key + '" must be an integer');
  }
  const field: NumberField = { kind: 'ok', value: v };
  return field;
}

function readString(obj: Record<string, JsonValue>, key: string): StringRead {
  const v = obj[key];
  if (v === undefined || v === null) {
    return invalid('missing_field', key, 'missing field "' + key + '"');
  }
  if (typeof v !== 'string') {
    return invalid('wrong_type', key, 'field "' + key + '" must be a string');
  }
  const field: StringField = { kind: 'ok', value: v };
  return field;
}

function readNonEmpty(obj: Record<string, JsonValue>, key: string): StringRead {
  const read = readString(obj, key);
  if (read.kind === 'ok' && read.value.trim().length === 0) {
    return invalid('empty_text', key, 'field "' + key + '" must not be empty');
  }
  return read;
}

function ok(action: Action): ValidAction {
  const result: ValidAction = { kind: 'ok', action: action };
  return result;
}

function invalid(code: ActionErrorCode, field: string, message: string): InvalidAction {
  const result: InvalidAction = { kind: 'invalid', code: code, field: field, message: message };
  return result;
}

function isUpper(c: number): boolean {
  return c >= 65 && c <= 90;
}

function isDigit(c: number): boolean {
  return c >= 48 && c <= 57;
}

// Validates a PlanRequest body from the device and rebuilds it field by field, so nothing outside the
// protocol reaches the prompt. Types come from core (the single source of the wire format).
import {
  ACTION_TYPES,
  HANDLE_SOURCES,
  NODE_FLAGS,
  NO_PARENT,
  PROTOCOL,
  type Action,
  type AppEntry,
  type HandleInfo,
  type PlanRequest,
  type StepOutcome,
  type StepRecord,
  type WireNode,
} from '../../../core/src/wire';
import { findHandles } from '../../../core/src/validate';
import { SESSION_ID } from '../adapters/recorder';

export type RequestCheck = { kind: 'ok'; request: PlanRequest } | { kind: 'bad_request'; message: string };

const OUTCOMES: StepOutcome[] = ['ok', 'refused', 'not_found', 'invalid', 'failed', 'unchanged'];

class BadRequest extends Error {}

type Obj = Record<string, unknown>;

function object(value: unknown, path: string, keys: string[]): Obj {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequest(`${path} must be an object`);
  }
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) throw new BadRequest(`${path}.${key} is not part of protocol ${PROTOCOL}`);
  }
  return value as Obj;
}

function str(obj: Obj, key: string, path: string): string {
  const value = obj[key];
  if (typeof value !== 'string') throw new BadRequest(`${path}.${key} must be a string`);
  return value;
}

function int(obj: Obj, key: string, path: string): number {
  const value = obj[key];
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new BadRequest(`${path}.${key} must be an integer`);
  }
  return value;
}

function list(obj: Obj, key: string, path: string): unknown[] {
  const value = obj[key];
  if (!Array.isArray(value)) throw new BadRequest(`${path}.${key} must be an array`);
  return value;
}

function node(value: unknown, path: string): WireNode {
  const obj = object(value, path, ['id', 'role', 'text', 'hint', 'bounds', 'flags', 'parent']);
  const bounds = list(obj, 'bounds', path).map((n, i) => {
    if (typeof n !== 'number' || !Number.isFinite(n)) throw new BadRequest(`${path}.bounds[${i}] must be a number`);
    return n;
  });
  // [] is a node whose position the phone could not read; it is kept, with no position.
  if (bounds.length !== 4 && bounds.length !== 0) throw new BadRequest(`${path}.bounds must have 4 numbers or none`);
  const flags = list(obj, 'flags', path).map((flag, i) => {
    if (typeof flag !== 'string' || !NODE_FLAGS.includes(flag)) {
      throw new BadRequest(`${path}.flags[${i}] must be one of ${NODE_FLAGS.join(', ')}`);
    }
    return flag;
  });
  return {
    id: int(obj, 'id', path),
    role: str(obj, 'role', path),
    text: str(obj, 'text', path),
    hint: str(obj, 'hint', path),
    bounds,
    flags,
    parent: int(obj, 'parent', path),
  };
}

function historyAction(value: unknown, path: string): Action {
  // Past actions were validated against the screens they were made on; here they only need their shape.
  const obj = object(value, path, ['type', 'target', 'text', 'direction', 'app', 'ms', 'question', 'summary', 'reason']);
  const type = str(obj, 'type', path);
  if (!(ACTION_TYPES as string[]).includes(type)) throw new BadRequest(`${path}.type is not an action type`);
  return obj as unknown as Action;
}

function step(value: unknown, path: string): StepRecord {
  const obj = object(value, path, ['step', 'action', 'outcome', 'note']);
  const outcome = str(obj, 'outcome', path);
  const known = OUTCOMES.find((o) => o === outcome);
  if (known === undefined) throw new BadRequest(`${path}.outcome must be one of ${OUTCOMES.join(', ')}`);
  return {
    step: int(obj, 'step', path),
    action: historyAction(obj.action, `${path}.action`),
    outcome: known,
    note: str(obj, 'note', path),
  };
}

function app(value: unknown, path: string): AppEntry {
  const obj = object(value, path, ['app', 'label']);
  return { app: str(obj, 'app', path), label: str(obj, 'label', path) };
}

function handle(value: unknown, path: string): HandleInfo {
  const obj = object(value, path, ['handle', 'type', 'originApp', 'source', 'label']);
  const name = str(obj, 'handle', path);
  const found = findHandles(name);
  if (found.length !== 1 || found[0] !== name) throw new BadRequest(`${path}.handle must look like <TYPE_n>`);
  const info: HandleInfo = { handle: name, type: str(obj, 'type', path), originApp: str(obj, 'originApp', path) };
  if (obj.label !== undefined) info.label = str(obj, 'label', path);
  if (obj.source === undefined) return info;
  const source = HANDLE_SOURCES.find((s) => s === obj.source);
  if (source === undefined) throw new BadRequest(`${path}.source must be one of ${HANDLE_SOURCES.join(', ')}`);
  return { ...info, source };
}

function build(value: unknown): PlanRequest {
  const body = object(value, 'body', [
    'protocol', 'sessionId', 'step', 'task', 'blindfold', 'screen', 'apps', 'history', 'handles',
  ]);
  if (body.protocol !== PROTOCOL) throw new BadRequest(`unknown protocol ${String(body.protocol)}; expected ${PROTOCOL}`);
  const sessionId = str(body, 'sessionId', 'body');
  if (!SESSION_ID.test(sessionId)) throw new BadRequest('body.sessionId must match [A-Za-z0-9][A-Za-z0-9_-]{0,63}');
  const stepNumber = int(body, 'step', 'body');
  if (stepNumber < 0) throw new BadRequest('body.step must be >= 0');
  const blindfold = body.blindfold;
  if (blindfold !== 'on' && blindfold !== 'off') throw new BadRequest('body.blindfold must be on or off');
  const task = str(body, 'task', 'body');
  if (task.trim() === '') throw new BadRequest('body.task must not be empty');

  const screenObj = object(body.screen, 'body.screen', ['app', 'nodes']);
  const nodes = list(screenObj, 'nodes', 'body.screen').map((n, i) => node(n, `body.screen.nodes[${i}]`));
  const ids = new Set<number>();
  for (const n of nodes) {
    if (n.id < 0) throw new BadRequest(`body.screen.nodes id ${n.id} must be >= 0`);
    if (ids.has(n.id)) throw new BadRequest(`body.screen.nodes has id ${n.id} twice`);
    ids.add(n.id);
  }
  for (const n of nodes) {
    if (n.parent !== NO_PARENT && !ids.has(n.parent)) {
      throw new BadRequest(`body.screen.nodes id ${n.id} has unknown parent ${n.parent}`);
    }
  }

  return {
    protocol: PROTOCOL,
    sessionId,
    step: stepNumber,
    task,
    blindfold,
    screen: { app: str(screenObj, 'app', 'body.screen'), nodes },
    apps: list(body, 'apps', 'body').map((a, i) => app(a, `body.apps[${i}]`)),
    history: list(body, 'history', 'body').map((s, i) => step(s, `body.history[${i}]`)),
    handles: list(body, 'handles', 'body').map((h, i) => handle(h, `body.handles[${i}]`)),
  };
}

export function checkPlanRequest(text: string): RequestCheck {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { kind: 'bad_request', message: 'body is not valid JSON' };
  }
  try {
    return { kind: 'ok', request: build(value) };
  } catch (error) {
    if (error instanceof BadRequest) return { kind: 'bad_request', message: error.message };
    throw error;
  }
}

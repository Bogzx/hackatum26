// The planner use case: one device step in, one validated action (or a typed error) out. Every body is
// recorded exactly as received, with each provider exchange, before anything is answered.
import type { PlanErrorCode, PlanRequest, PlanResponse, Usage } from '../../../core/src/wire';
import { parseJson, scopeOf, validateAction, type ActionScope } from '../../../core/src/validate';
import { REJECTED_SESSION } from '../adapters/recorder';
import { cacheKey } from '../adapters/replyCache';
import type { ChatMessage, CostLedger, LlmCall, LlmClient, LlmResult, PlanScript, Recorder, ReplyCache } from '../ports';
import { planMessages, PROMPT_VERSION, repairMessages } from '../prompt/v11';
import { checkPlanRequest } from './request';

export const MAX_TOKENS = 512;
export const TEMPERATURE = 0;
const MAX_THOUGHT = 500;

/** A request body as read by the HTTP layer: whole, or only its first 256 KB when it was larger. */
export type RawBody = { kind: 'ok'; bytes: Buffer } | { kind: 'too_large'; prefix: Buffer };

export interface PlanOutcome {
  status: number;
  body: PlanResponse;
}

export interface ModelPlanner {
  kind: 'model';
  llm: LlmClient;
  cache: ReplyCache;
  ledger: CostLedger;
}

/** Replies come from a script instead of a model (e2e runs without a key); every reply is labelled. */
export interface ScriptedPlanner {
  kind: 'script';
  script: PlanScript;
}

export interface PlanDeps {
  planner: ModelPlanner | ScriptedPlanner;
  recorder: Recorder;
}

const STATUS: Record<PlanErrorCode, number> = {
  bad_request: 400,
  llm_timeout: 504,
  llm_failed: 502,
  invalid_plan: 502,
  spend_cap: 503,
};

type ModelReply =
  | { kind: 'ok'; content: string; usage: Usage }
  | { kind: 'error'; code: PlanErrorCode; message: string; usage: Usage };

type ParsedPlan =
  | { kind: 'ok'; response: PlanResponse }
  | { kind: 'invalid'; problem: string };

function error(code: PlanErrorCode, message: string): PlanOutcome {
  const body: PlanResponse = { kind: 'error', code, message };
  return { status: STATUS[code], body };
}

function addUsage(a: Usage, b: Usage): Usage {
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    completionTokens: a.completionTokens + b.completionTokens,
    costMicroUsd: a.costMicroUsd + b.costMicroUsd,
    cached: a.cached && b.cached,
  };
}

function parsePlan(content: string, scope: ActionScope, usage: Usage): ParsedPlan {
  const parsed = parseJson(content);
  if (parsed.kind === 'bad_json') return { kind: 'invalid', problem: `not valid JSON (${parsed.message})` };
  const value = parsed.value;
  if (value === null || value === undefined || typeof value !== 'object' || Array.isArray(value)) {
    return { kind: 'invalid', problem: 'the reply must be a JSON object with "thought" and "action"' };
  }
  const envelope = value as Record<string, unknown>;
  if (typeof envelope.thought !== 'string') return { kind: 'invalid', problem: '"thought" must be a string' };
  const checked = validateAction(envelope.action as object | null | undefined, scope);
  if (checked.kind === 'invalid') {
    return { kind: 'invalid', problem: `action ${checked.code}${checked.field !== '' ? ` at "${checked.field}"` : ''}: ${checked.message}` };
  }
  return {
    kind: 'ok',
    response: { kind: 'action', action: checked.action, thought: envelope.thought.slice(0, MAX_THOUGHT), usage },
  };
}

const NO_USAGE: Usage = { promptTokens: 0, completionTokens: 0, costMicroUsd: 0, cached: false };

async function scriptReply(
  recorder: Recorder,
  script: PlanScript,
  request: PlanRequest,
  attempt: number,
): Promise<ModelReply> {
  const reply = script.reply(request);
  const record = { kind: 'provider', step: request.step, attempt, scripted: true, result: reply.kind };
  if (reply.kind === 'no_match') {
    await recorder.append(request.sessionId, { ...record, message: reply.message });
    return { kind: 'error', code: 'invalid_plan', message: reply.message, usage: NO_USAGE };
  }
  await recorder.append(request.sessionId, { ...record, content: reply.content });
  return { kind: 'ok', content: reply.content, usage: NO_USAGE };
}

function reply(deps: PlanDeps, request: PlanRequest, messages: ChatMessage[], attempt: number): Promise<ModelReply> {
  const planner = deps.planner;
  if (planner.kind === 'script') return scriptReply(deps.recorder, planner.script, request, attempt);
  return callModel({ ...planner, recorder: deps.recorder }, request, messages, attempt);
}

/** An adapter that throws still yields a typed failure, charged at its worst case so its reservation is settled.
 * Only the error's name is kept: its message could hold anything the adapter saw. */
async function complete(llm: LlmClient, call: LlmCall, worstCase: number): Promise<LlmResult> {
  try {
    return await llm.complete(call);
  } catch (thrown) {
    const name = thrown instanceof Error ? thrown.name : typeof thrown;
    const usage = { promptTokens: 0, completionTokens: 0 };
    return { kind: 'failed', message: `the LLM adapter threw ${name}`, usage, costMicroUsd: worstCase, exchanges: [] };
  }
}

async function callModel(
  deps: ModelPlanner & { recorder: Recorder },
  request: PlanRequest,
  messages: ChatMessage[],
  attempt: number,
): Promise<ModelReply> {
  const call: LlmCall = { messages, temperature: TEMPERATURE, maxTokens: MAX_TOKENS };
  const key = cacheKey({ promptVersion: PROMPT_VERSION, model: deps.llm.model, params: deps.llm.requestParams, call });
  const free: Usage = { promptTokens: 0, completionTokens: 0, costMicroUsd: 0, cached: true };
  const record = { kind: 'provider', step: request.step, attempt, cacheKey: key };

  const hit = await deps.cache.get(key);
  if (hit !== undefined) {
    await deps.recorder.append(request.sessionId, { ...record, cached: true, result: 'ok', content: hit.content });
    return { kind: 'ok', content: hit.content, usage: free };
  }

  const worstCase = deps.llm.worstCaseCostMicroUsd(call);
  const reservation = deps.ledger.reserve(worstCase);
  if (reservation.kind === 'refused') {
    await deps.recorder.append(request.sessionId, { ...record, cached: false, result: 'spend_cap' });
    const message = `spend cap reached (${reservation.spentMicroUsd} of ${deps.ledger.capMicroUsd} micro-USD)`;
    return { kind: 'error', code: 'spend_cap', message, usage: { ...free, cached: false } };
  }
  const result = await complete(deps.llm, call, worstCase);
  // A timed-out call may still be billed, so it is charged at its worst case.
  const cost = result.kind === 'timeout' ? worstCase : result.costMicroUsd;
  await deps.ledger.settle(reservation.id, cost);
  await deps.recorder.append(request.sessionId, {
    ...record,
    cached: false,
    result: result.kind,
    message: result.kind === 'ok' ? '' : result.message,
    costMicroUsd: cost,
    exchanges: result.exchanges,
  });

  const tokens = result.kind === 'timeout' ? { promptTokens: 0, completionTokens: 0 } : result.usage;
  const usage: Usage = { ...tokens, costMicroUsd: cost, cached: false };
  if (result.kind === 'timeout') return { kind: 'error', code: 'llm_timeout', message: result.message, usage };
  if (result.kind === 'failed') return { kind: 'error', code: 'llm_failed', message: result.message, usage };
  await deps.cache.put(key, { content: result.content, model: result.model, usage: result.usage });
  return { kind: 'ok', content: result.content, usage };
}

async function planStep(deps: PlanDeps, request: PlanRequest): Promise<PlanOutcome> {
  const scope = scopeOf(request);
  const messages = planMessages(request);
  const first = await reply(deps, request, messages, 1);
  if (first.kind === 'error') return error(first.code, first.message);
  const plan = parsePlan(first.content, scope, first.usage);
  if (plan.kind === 'ok') return { status: 200, body: plan.response };

  const second = await reply(deps, request, repairMessages(messages, first.content, plan.problem), 2);
  if (second.kind === 'error') return error(second.code, second.message);
  const repaired = parsePlan(second.content, scope, addUsage(first.usage, second.usage));
  if (repaired.kind === 'ok') return { status: 200, body: repaired.response };
  return error('invalid_plan', `model reply invalid after one repair: ${repaired.problem}`);
}

export async function plan(deps: PlanDeps, body: RawBody): Promise<PlanOutcome> {
  if (body.kind === 'too_large') {
    await deps.recorder.append(REJECTED_SESSION, {
      kind: 'rejected',
      step: -1,
      reason: 'body over 256 KB',
      receivedPrefix: body.prefix.toString('utf8'),
    });
    return error('bad_request', 'body over 256 KB');
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(body.bytes);
  } catch {
    await deps.recorder.append(REJECTED_SESSION, {
      kind: 'rejected',
      step: -1,
      reason: 'body is not UTF-8',
      receivedBase64: body.bytes.toString('base64'),
    });
    return error('bad_request', 'body is not UTF-8');
  }
  const checked = checkPlanRequest(text);
  if (checked.kind === 'bad_request') {
    await deps.recorder.append(REJECTED_SESSION, { kind: 'rejected', step: -1, reason: checked.message, received: text });
    return error('bad_request', checked.message);
  }
  const request = checked.request;
  await deps.recorder.append(request.sessionId, {
    kind: 'request',
    step: request.step,
    blindfold: request.blindfold,
    received: text,
  });
  const outcome = await planStep(deps, request);
  await deps.recorder.append(request.sessionId, {
    kind: 'response',
    step: request.step,
    status: outcome.status,
    response: outcome.body,
  });
  return outcome;
}

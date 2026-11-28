import { http } from '@kit.NetworkKit';
import {
  Action,
  PlanActionResponse,
  PlanErrorCode,
  PlanErrorResponse,
  PlannerUnavailable,
  PlanRequest,
  Planner,
  PlanResult,
  Usage,
} from 'blindfold_core';
import { errorText } from './A11yRead';

const CONNECT_TIMEOUT_MS = 5000;
// The gateway may spend up to two 20 s model calls (one repair attempt) plus retries on 429/503.
const READ_TIMEOUT_MS = 60000;
const ERROR_CODES: string[] = ['bad_request', 'llm_timeout', 'llm_failed', 'invalid_plan', 'spend_cap'];

function unavailable(message: string): PlannerUnavailable {
  const u: PlannerUnavailable = { kind: 'unavailable', message: message };
  return u;
}

function num(v: Object | undefined): number {
  return typeof v === 'number' ? (v as number) : 0;
}

// Maps the gateway's reply body to a PlanResult. The action stays untrusted: runTask validates it against the
// masked screen before anything acts on it.
export function parsePlanResponse(body: string): PlanResult {
  let obj: Record<string, Object>;
  try {
    obj = JSON.parse(body) as Record<string, Object>;
  } catch (e) {
    return unavailable('gateway reply is not JSON');
  }
  if (obj === null || typeof obj !== 'object') {
    return unavailable('gateway reply is not an object');
  }
  const kind = obj['kind'];
  if (kind === 'action') {
    const action = obj['action'];
    if (action === undefined || action === null || typeof action !== 'object') {
      return unavailable('gateway reply has no action object');
    }
    const u = (obj['usage'] ?? new Object()) as Record<string, Object>;
    const usage: Usage = {
      promptTokens: num(u['promptTokens']),
      completionTokens: num(u['completionTokens']),
      costMicroUsd: num(u['costMicroUsd']),
      cached: u['cached'] === true,
    };
    const thought = obj['thought'];
    const res: PlanActionResponse = {
      kind: 'action',
      action: action as Action,
      thought: typeof thought === 'string' ? (thought as string) : '',
      usage: usage,
    };
    return res;
  }
  if (kind === 'error') {
    const code = obj['code'];
    if (typeof code !== 'string' || ERROR_CODES.indexOf(code as string) < 0) {
      return unavailable('gateway error with an unknown code');
    }
    const message = obj['message'];
    const res: PlanErrorResponse = {
      kind: 'error',
      code: code as PlanErrorCode,
      message: typeof message === 'string' ? (message as string) : '',
    };
    return res;
  }
  return unavailable('gateway reply has no known kind');
}

// Planner adapter: POST <gateway>/api/plan with @ohos.net.http.
export class HttpPlanner implements Planner {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
  }

  async plan(request: PlanRequest): Promise<PlanResult> {
    const req = http.createHttp();
    try {
      const header: Record<string, string> = { 'Content-Type': 'application/json' };
      const opts: http.HttpRequestOptions = {
        method: http.RequestMethod.POST,
        header: header,
        extraData: JSON.stringify(request),
        expectDataType: http.HttpDataType.STRING,
        connectTimeout: CONNECT_TIMEOUT_MS,
        readTimeout: READ_TIMEOUT_MS,
      };
      const res = await req.request(this.baseUrl + '/api/plan', opts);
      const body = typeof res.result === 'string' ? (res.result as string) : '';
      const parsed = parsePlanResponse(body);
      if (parsed.kind === 'unavailable') {
        return unavailable(`HTTP ${res.responseCode}: ${parsed.message}`);
      }
      return parsed;
    } catch (e) {
      return unavailable(errorText(e as Object));
    } finally {
      req.destroy();
    }
  }
}

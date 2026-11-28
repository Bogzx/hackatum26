// Gateway ports. Each has one real adapter and one fake in src/adapters/.
import type { PlanRequest } from '../../core/src/wire';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** One provider-neutral chat completion request. */
export interface LlmCall {
  messages: ChatMessage[];
  temperature: number;
  maxTokens: number;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
}

/** One HTTP attempt to the provider, exactly as sent and received (no headers, so no key). */
export interface ProviderExchange {
  requestText: string;
  status: number;
  responseText: string;
}

export type LlmResult =
  | {
      kind: 'ok';
      content: string;
      model: string;
      usage: TokenUsage;
      costMicroUsd: number;
      exchanges: ProviderExchange[];
    }
  | { kind: 'timeout'; message: string; exchanges: ProviderExchange[] }
  | {
      kind: 'failed';
      message: string;
      usage: TokenUsage;
      costMicroUsd: number;
      exchanges: ProviderExchange[];
    };

export interface LlmClient {
  readonly model: string;
  /** Fixed parameters the adapter adds to every call; part of the reply cache key. */
  readonly requestParams: Readonly<Record<string, unknown>>;
  /** Upper bound of what `complete(call)` can cost, used to reserve against the spend cap. */
  worstCaseCostMicroUsd(call: LlmCall): number;
  complete(call: LlmCall): Promise<LlmResult>;
}

export interface CachedReply {
  content: string;
  model: string;
  usage: TokenUsage;
}

export interface ReplyCache {
  get(key: string): Promise<CachedReply | undefined>;
  put(key: string, reply: CachedReply): Promise<void>;
}

export type Reservation = { kind: 'reserved'; id: number } | { kind: 'refused'; spentMicroUsd: number };

export interface CostLedger {
  readonly capMicroUsd: number;
  spentMicroUsd(): number;
  /** Reserve the worst-case cost of one call; refused when it could cross the cap. */
  reserve(worstCaseMicroUsd: number): Reservation;
  /** Replace a reservation by what the call actually cost. */
  settle(reservationId: number, actualMicroUsd: number): Promise<void>;
}

export interface NewRecord {
  kind: string;
  step: number;
  [field: string]: unknown;
}

export interface RecordEntry extends NewRecord {
  seq: number;
  at: string;
}

export interface SessionSummary {
  id: string;
  records: number;
  steps: number;
  blindfoldOff: boolean;
  updatedAt: string;
}

export interface Recorder {
  append(sessionId: string, entry: NewRecord): Promise<void>;
  sessions(): Promise<SessionSummary[]>;
  session(sessionId: string): Promise<RecordEntry[] | undefined>;
}

export interface Clock {
  now(): Date;
}

export type ScriptReply = { kind: 'ok'; content: string } | { kind: 'no_match'; message: string };

/** A scripted stand-in for the model (PLANNER=script): one reply per step, in the model's reply format. */
export interface PlanScript {
  reply(request: PlanRequest): ScriptReply;
}

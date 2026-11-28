// LlmClient over DeepSeek's OpenAI-compatible chat completions API.
import type { LlmCall, LlmClient, LlmResult, ProviderExchange, TokenUsage } from '../ports';

/** USD per 1M tokens, as integer micro-USD. Upper estimates (cache-miss input price), so the cap is safe. */
const INPUT_MICRO_USD_PER_MTOK = 300_000;
const OUTPUT_MICRO_USD_PER_MTOK = 1_200_000;
const RETRY_STATUSES = new Set([429, 503]);

export interface DeepSeekOptions {
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs?: number;
  retryDelaysMs?: number[];
  sleep?: (ms: number) => Promise<void>;
}

export function costMicroUsd(usage: TokenUsage): number {
  return Math.ceil(
    (usage.promptTokens * INPUT_MICRO_USD_PER_MTOK +
      usage.completionTokens * OUTPUT_MICRO_USD_PER_MTOK) /
      1_000_000,
  );
}

interface CompletionBody {
  model?: unknown;
  choices?: ({ message?: { content?: unknown } | null; finish_reason?: unknown } | null)[];
  usage?: unknown;
}

export class DeepSeekClient implements LlmClient {
  readonly model: string;
  /** Thinking is off: with it on, deepseek-flash spends all of max_tokens on reasoning and returns no
   * content (finish_reason=length). */
  readonly requestParams = {
    response_format: { type: 'json_object' },
    thinking: { type: 'disabled' },
    stream: false,
  } as const;
  private readonly apiKey: string;
  private readonly url: string;
  private readonly timeoutMs: number;
  private readonly retryDelaysMs: number[];
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: DeepSeekOptions) {
    this.model = options.model;
    this.apiKey = options.apiKey;
    this.url = `${options.baseUrl}/chat/completions`;
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.retryDelaysMs = options.retryDelaysMs ?? [500, 1500];
    this.sleep = options.sleep ?? ((ms) => new Promise((done) => setTimeout(done, ms)));
  }

  worstCaseCostMicroUsd(call: LlmCall): number {
    // A token is at least one byte of input, so the UTF-8 size bounds the prompt tokens.
    const promptBytes = Buffer.byteLength(this.requestText(call), 'utf8');
    return costMicroUsd({ promptTokens: promptBytes, completionTokens: call.maxTokens });
  }

  async complete(call: LlmCall): Promise<LlmResult> {
    const requestText = this.requestText(call);
    const exchanges: ProviderExchange[] = [];
    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await fetch(this.url, {
          method: 'POST',
          headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
          body: requestText,
          signal: AbortSignal.timeout(this.timeoutMs),
        });
      } catch (error) {
        exchanges.push({ requestText, status: 0, responseText: '' });
        if (isTimeout(error)) return { kind: 'timeout', message: `no reply within ${this.timeoutMs} ms`, exchanges };
        return this.failed(`provider unreachable: ${errorMessage(error)}`, NO_TOKENS, 0, exchanges);
      }
      const status = response.status;
      let responseText: string;
      try {
        responseText = this.redact(await response.text());
      } catch (error) {
        exchanges.push({ requestText, status, responseText: '' });
        if (isTimeout(error)) return { kind: 'timeout', message: `no reply within ${this.timeoutMs} ms`, exchanges };
        // A 2xx answer may have been billed although its body never arrived.
        const cost = status >= 200 && status <= 299 ? this.worstCaseCostMicroUsd(call) : 0;
        return this.failed(`provider reply could not be read: ${errorMessage(error)}`, NO_TOKENS, cost, exchanges);
      }
      exchanges.push({ requestText, status, responseText });

      const delay = this.retryDelaysMs[attempt];
      if (RETRY_STATUSES.has(status) && delay !== undefined) {
        await this.sleep(delay);
        continue;
      }
      if (status < 200 || status > 299) {
        return this.failed(`provider returned HTTP ${status}`, NO_TOKENS, 0, exchanges);
      }
      return this.interpret(responseText, this.worstCaseCostMicroUsd(call), exchanges);
    }
  }

  /** A 2xx reply may have been billed, so one whose token counts can't be read is charged `worstCase`. */
  private interpret(responseText: string, worstCase: number, exchanges: ProviderExchange[]): LlmResult {
    let parsed: unknown;
    try {
      parsed = JSON.parse(responseText);
    } catch {
      return this.failed('provider reply is not JSON', NO_TOKENS, worstCase, exchanges);
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return this.failed('provider reply is not a JSON object', NO_TOKENS, worstCase, exchanges);
    }
    const body = parsed as CompletionBody;
    const billed = readUsage(body.usage);
    const usage = billed.kind === 'ok' ? billed.usage : NO_TOKENS;
    const cost = billed.kind === 'ok' ? costMicroUsd(usage) : worstCase;
    if (body.model !== this.model) {
      return this.failed(`model substituted: asked for ${this.model}, got ${String(body.model)}`, usage, cost, exchanges);
    }
    const choice = Array.isArray(body.choices) ? body.choices[0] : undefined;
    if (choice?.finish_reason === 'length') {
      return this.failed('reply cut off at max_tokens (finish_reason=length)', usage, cost, exchanges);
    }
    if (choice?.finish_reason !== 'stop') {
      return this.failed(`unexpected finish_reason ${String(choice?.finish_reason)}`, usage, cost, exchanges);
    }
    const content = choice.message?.content;
    if (typeof content !== 'string') {
      return this.failed('reply has no text content', usage, cost, exchanges);
    }
    if (billed.kind === 'unknown') {
      return this.failed('reply has no valid token usage, so its cost is unknown', usage, cost, exchanges);
    }
    return { kind: 'ok', content, model: this.model, usage, costMicroUsd: cost, exchanges };
  }

  private failed(message: string, usage: TokenUsage, cost: number, exchanges: ProviderExchange[]): LlmResult {
    return { kind: 'failed', message: this.redact(message), usage, costMicroUsd: cost, exchanges };
  }

  private requestText(call: LlmCall): string {
    return JSON.stringify({
      model: this.model,
      messages: call.messages,
      temperature: call.temperature,
      max_tokens: call.maxTokens,
      ...this.requestParams,
    });
  }

  private redact(text: string): string {
    return text.split(this.apiKey).join('[redacted]');
  }
}

const NO_TOKENS: TokenUsage = { promptTokens: 0, completionTokens: 0 };

function readUsage(value: unknown): { kind: 'ok'; usage: TokenUsage } | { kind: 'unknown' } {
  if (value === null || typeof value !== 'object') return { kind: 'unknown' };
  const usage = value as Record<string, unknown>;
  const promptTokens = usage.prompt_tokens;
  const completionTokens = usage.completion_tokens;
  if (!isCount(promptTokens) || !isCount(completionTokens)) return { kind: 'unknown' };
  return { kind: 'ok', usage: { promptTokens, completionTokens } };
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isTimeout(error: unknown): boolean {
  const name = error instanceof Error ? error.name : '';
  return name === 'TimeoutError' || name === 'AbortError';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

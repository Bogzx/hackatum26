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
  choices?: { message?: { content?: unknown }; finish_reason?: unknown }[];
  usage?: { prompt_tokens?: unknown; completion_tokens?: unknown };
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
    const none: TokenUsage = { promptTokens: 0, completionTokens: 0 };
    for (let attempt = 0; ; attempt++) {
      let status: number;
      let responseText: string;
      try {
        const response = await fetch(this.url, {
          method: 'POST',
          headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
          body: requestText,
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        status = response.status;
        responseText = this.redact(await response.text());
      } catch (error) {
        exchanges.push({ requestText, status: 0, responseText: '' });
        const name = error instanceof Error ? error.name : '';
        if (name === 'TimeoutError' || name === 'AbortError') {
          return { kind: 'timeout', message: `no reply within ${this.timeoutMs} ms`, exchanges };
        }
        const message = error instanceof Error ? error.message : String(error);
        return this.failed(`provider unreachable: ${message}`, none, exchanges);
      }
      exchanges.push({ requestText, status, responseText });

      const delay = this.retryDelaysMs[attempt];
      if (RETRY_STATUSES.has(status) && delay !== undefined) {
        await this.sleep(delay);
        continue;
      }
      if (status < 200 || status > 299) {
        return this.failed(`provider returned HTTP ${status}`, none, exchanges);
      }
      return this.interpret(responseText, exchanges);
    }
  }

  private interpret(responseText: string, exchanges: ProviderExchange[]): LlmResult {
    let body: CompletionBody;
    try {
      body = JSON.parse(responseText) as CompletionBody;
    } catch {
      return this.failed('provider reply is not JSON', { promptTokens: 0, completionTokens: 0 }, exchanges);
    }
    const usage: TokenUsage = {
      promptTokens: toCount(body.usage?.prompt_tokens),
      completionTokens: toCount(body.usage?.completion_tokens),
    };
    if (body.model !== this.model) {
      return this.failed(`model substituted: asked for ${this.model}, got ${String(body.model)}`, usage, exchanges);
    }
    const choice = body.choices?.[0];
    if (choice?.finish_reason === 'length') {
      return this.failed('reply cut off at max_tokens (finish_reason=length)', usage, exchanges);
    }
    if (choice?.finish_reason !== 'stop') {
      return this.failed(`unexpected finish_reason ${String(choice?.finish_reason)}`, usage, exchanges);
    }
    const content = choice.message?.content;
    if (typeof content !== 'string') {
      return this.failed('reply has no text content', usage, exchanges);
    }
    return { kind: 'ok', content, model: this.model, usage, costMicroUsd: costMicroUsd(usage), exchanges };
  }

  private failed(message: string, usage: TokenUsage, exchanges: ProviderExchange[]): LlmResult {
    return { kind: 'failed', message: this.redact(message), usage, costMicroUsd: costMicroUsd(usage), exchanges };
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

function toCount(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0;
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import { DeepSeekClient } from '../src/adapters/deepseek';
import type { LlmCall } from '../src/ports';
import { close, completion, fakeProvider, TEST_KEY } from './helpers';

const CALL: LlmCall = { messages: [{ role: 'user', content: 'plan' }], temperature: 0, maxTokens: 400 };
const servers: Server[] = [];

afterEach(async () => {
  vi.unstubAllGlobals();
  for (const server of servers.splice(0)) await close(server);
});

function stubbed(): DeepSeekClient {
  return new DeepSeekClient({ apiKey: TEST_KEY, baseUrl: 'http://provider.invalid', model: 'deepseek-flash' });
}

async function client(
  reply: Parameters<typeof fakeProvider>[0],
  options: { timeoutMs?: number } = {},
): Promise<{ llm: DeepSeekClient; calls: { body: string; authorization: string | undefined }[]; delays: number[] }> {
  const provider = await fakeProvider(reply);
  servers.push(provider.server);
  const delays: number[] = [];
  const llm = new DeepSeekClient({
    apiKey: TEST_KEY,
    baseUrl: provider.url,
    model: 'deepseek-flash',
    timeoutMs: options.timeoutMs,
    sleep: async (ms) => {
      delays.push(ms);
    },
  });
  return { llm, calls: provider.calls, delays };
}

describe('DeepSeekClient', () => {
  it('returns the reply text and charges its tokens when the provider answers normally', async () => {
    const { llm, calls } = await client((_call, _n, res) => res.end(completion('{"a":1}')));
    const result = await llm.complete(CALL);
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.content).toBe('{"a":1}');
    expect(result.costMicroUsd).toBeGreaterThan(0);
    expect(calls[0]?.authorization).toBe(`Bearer ${TEST_KEY}`);
    expect(result.exchanges[0]?.requestText).toBe(calls[0]?.body);
  });

  it('asks for the answer with thinking off, so the reasoning cannot use up max_tokens before any content', async () => {
    const { llm, calls } = await client((_call, _n, res) => res.end(completion('{"a":1}')));
    await llm.complete(CALL);
    expect(JSON.parse(calls[0]?.body ?? '{}')).toMatchObject({ thinking: { type: 'disabled' }, max_tokens: 400 });
  });

  it('retries a rate-limited call and succeeds when the provider recovers', async () => {
    const { llm, calls, delays } = await client((_call, n, res) => {
      if (n === 1) {
        res.statusCode = 429;
        res.end('{"error":"rate limited"}');
      } else res.end(completion('{"a":1}'));
    });
    const result = await llm.complete(CALL);
    expect(result.kind).toBe('ok');
    expect(calls).toHaveLength(2);
    expect(delays).toEqual([500]);
  });

  it('gives up after two retries when the provider stays overloaded', async () => {
    const { llm, calls } = await client((_call, _n, res) => {
      res.statusCode = 503;
      res.end('busy');
    });
    const result = await llm.complete(CALL);
    expect(result.kind).toBe('failed');
    expect(calls).toHaveLength(3);
  });

  it('does not retry a server error that retrying cannot fix', async () => {
    const { llm, calls } = await client((_call, _n, res) => {
      res.statusCode = 500;
      res.end('boom');
    });
    expect((await llm.complete(CALL)).kind).toBe('failed');
    expect(calls).toHaveLength(1);
  });

  it('reports a timeout when the provider never answers', async () => {
    const { llm } = await client(() => undefined, { timeoutMs: 30 });
    expect((await llm.complete(CALL)).kind).toBe('timeout');
  });

  it('charges the worst case when the provider accepted the call but its reply body cannot be read, so the cap still holds', async () => {
    const body = () => Promise.reject(new TypeError('terminated'));
    vi.stubGlobal('fetch', async () => ({ status: 200, text: body }) as unknown as Response);
    const llm = stubbed();
    const result = await llm.complete(CALL);
    expect(result.kind).toBe('failed');
    if (result.kind === 'failed') expect(result.costMicroUsd).toBe(llm.worstCaseCostMicroUsd(CALL));
  });

  it('charges nothing when the call fails before the provider answered', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed')));
    const result = await stubbed().complete(CALL);
    expect(result.kind).toBe('failed');
    if (result.kind === 'failed') expect(result.costMicroUsd).toBe(0);
  });

  it('refuses a reply cut off at max_tokens instead of acting on half an answer', async () => {
    const { llm } = await client((_call, _n, res) => res.end(completion('{"a":', { finishReason: 'length' })));
    const result = await llm.complete(CALL);
    expect(result.kind).toBe('failed');
    if (result.kind === 'failed') expect(result.costMicroUsd).toBeGreaterThan(0);
  });

  it('refuses a reply from a different model than the one configured', async () => {
    const { llm } = await client((_call, _n, res) => res.end(completion('{"a":1}', { model: 'other-model' })));
    expect((await llm.complete(CALL)).kind).toBe('failed');
  });

  it('never returns the API key, even when the provider echoes it in an error', async () => {
    const { llm } = await client((call, _n, res) => {
      res.statusCode = 401;
      res.end(JSON.stringify({ error: `invalid key ${call.authorization ?? ''}` }));
    });
    const result = await llm.complete(CALL);
    expect(result.kind).toBe('failed');
    expect(JSON.stringify(result)).not.toContain(TEST_KEY);
  });
});

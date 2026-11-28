import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { HandleInfo, PlanResponse } from '../../core/src/wire';
import { FakeClock } from '../src/adapters/clock';
import { MemoryCostLedger } from '../src/adapters/costLedger';
import { DeepSeekClient } from '../src/adapters/deepseek';
import { FakeLlm, type FakeStep } from '../src/adapters/fakeLlm';
import { JsonlRecorder, MemoryRecorder } from '../src/adapters/recorder';
import { FileReplyCache, MemoryReplyCache } from '../src/adapters/replyCache';
import { createServer } from '../src/http/server';
import { MAX_TOKENS, plan, TEMPERATURE } from '../src/planner/plan';
import type { LlmCall, LlmClient, LlmResult } from '../src/ports';
import { planMessages, PROMPT_VERSION } from '../src/prompt/v10';
import { request } from './fixtures';
import { close, completion, fakeProvider, listen, tempDir, TEST_KEY } from './helpers';

const TYPE_IBAN = JSON.stringify({
  thought: 'The IBAN field is empty; fill it.',
  action: { type: 'type', target: 3, text: '<IBAN_1>' },
});

interface Gateway {
  url: string;
  dataDir: string;
  logs: string[];
  ledger: MemoryCostLedger;
}

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await close(server);
});

async function gateway(llm: LlmClient, capMicroUsd = 2_000_000): Promise<Gateway> {
  const dataDir = await tempDir();
  const clock = new FakeClock();
  const recorder = new JsonlRecorder(join(dataDir, 'sessions'), clock);
  const ledger = new MemoryCostLedger(capMicroUsd);
  const cache = new FileReplyCache(join(dataDir, 'cache'));
  const logs: string[] = [];
  const server = createServer({
    plan: (body) => plan({ planner: { kind: 'model', llm, cache, ledger }, recorder }, body),
    recorder,
    ledger,
    clock,
    info: { planner: 'test', model: llm.model, promptVersion: PROMPT_VERSION },
    publicDir: resolve(import.meta.dirname, '..', 'public'),
    log: (line) => logs.push(line),
  });
  servers.push(server);
  return { url: await listen(server), dataDir, logs, ledger };
}

async function post(url: string, body: string): Promise<{ status: number; body: PlanResponse }> {
  const response = await fetch(`${url}/api/plan`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  });
  return { status: response.status, body: (await response.json()) as PlanResponse };
}

async function deepseek(reply: Parameters<typeof fakeProvider>[0], timeoutMs?: number): Promise<DeepSeekClient> {
  const provider = await fakeProvider(reply);
  servers.push(provider.server);
  return new DeepSeekClient({
    apiKey: TEST_KEY,
    baseUrl: provider.url,
    model: 'deepseek-flash',
    timeoutMs,
    sleep: async () => undefined,
  });
}

async function everythingStored(dataDir: string): Promise<string> {
  const dir = join(dataDir, 'sessions');
  const files = await readdir(dir);
  const texts = await Promise.all(files.map((file) => readFile(join(dir, file), 'utf8')));
  return texts.join('\n');
}

describe('POST /api/plan', () => {
  it('returns the model action once it is valid on the current screen', async () => {
    const gw = await gateway(new FakeLlm([TYPE_IBAN]));
    const { status, body } = await post(gw.url, JSON.stringify(request()));
    expect(status).toBe(200);
    expect(body).toMatchObject({ kind: 'action', action: { type: 'type', target: 3, text: '<IBAN_1>' } });
  });

  const badBodies: [string, string][] = [
    ['not JSON', '{"protocol":1,'],
    ['an unknown protocol', JSON.stringify(request({ protocol: 2 }))],
    ['a wrong type', JSON.stringify({ ...request(), step: '4' })],
    ['a missing screen', JSON.stringify({ ...request(), screen: undefined })],
    ['a field outside the protocol', JSON.stringify({ ...request(), extra: 1 })],
    ['a session id that is a path', JSON.stringify(request({ sessionId: '../../etc' }))],
    ['a node whose parent is missing', JSON.stringify(request({
      screen: { app: 'a', nodes: [{ id: 1, role: 'Text', text: '', hint: '', bounds: [0, 0, 1, 1], flags: [], parent: 9 }] },
    }))],
    ['an unknown node flag', JSON.stringify(request({
      screen: { app: 'a', nodes: [{ id: 1, role: 'Text', text: '', hint: '', bounds: [0, 0, 1, 1], flags: ['hot'], parent: -1 }] },
    }))],
    ['a node with two bounds numbers', JSON.stringify(request({
      screen: { app: 'a', nodes: [{ id: 1, role: 'Text', text: '', hint: '', bounds: [0, 0], flags: [], parent: -1 }] },
    }))],
    ['a body over 256 KB', JSON.stringify(request({ task: 'x'.repeat(300 * 1024) }))],
    ['a handle with an unknown source', JSON.stringify({
      ...request(),
      handles: [{ handle: '<IBAN_1>', type: 'IBAN', originApp: 'org.example.chat', source: 'guess' }],
    })],
  ];
  it.each(badBodies)('rejects %s with bad_request without calling the model', async (_name, body) => {
    const llm = new FakeLlm([TYPE_IBAN]);
    const gw = await gateway(llm);
    const result = await post(gw.url, body);
    expect(result.status).toBe(400);
    expect(result.body).toMatchObject({ kind: 'error', code: 'bad_request' });
    expect(llm.calls).toHaveLength(0);
  });

  it('plans for a phone that says what masked each handle, and keeps it in the recording for the panel', async () => {
    const gw = await gateway(new FakeLlm([TYPE_IBAN]));
    const handles: HandleInfo[] = [
      { handle: '<IBAN_1>', type: 'IBAN', originApp: 'org.example.chat', source: 'rule' },
      { handle: '<AMOUNT_1>', type: 'AMOUNT', originApp: 'org.example.chat', source: 'model' },
    ];
    const { status } = await post(gw.url, JSON.stringify(request({ handles })));
    expect(status).toBe(200);
    const lines = (await everythingStored(gw.dataDir)).split('\n').filter((l) => l.trim() !== '');
    const recorded = lines.map((l) => JSON.parse(l) as { kind: string; received?: string })
      .find((r) => r.kind === 'request');
    const sent = JSON.parse(recorded?.received ?? '{}') as { handles: HandleInfo[] };
    expect(sent.handles.map((h) => h.source)).toEqual(['rule', 'model']);
  });

  it('plans for a phone that offers an owner detail by its label, and the model is told which handle that label is', async () => {
    const llm = new FakeLlm([TYPE_IBAN]);
    const gw = await gateway(llm);
    const handles: HandleInfo[] = [
      { handle: '<IBAN_1>', type: 'IBAN', originApp: 'org.example.chat', source: 'rule' },
      { handle: '<DETAIL_1>', type: 'DETAIL', originApp: '', source: 'owner', label: 'Document number' },
    ];
    const { status } = await post(gw.url, JSON.stringify(request({ handles })));
    expect(status).toBe(200);
    expect(JSON.stringify(llm.calls[0])).toContain('<DETAIL_1> (DETAIL, from , label \\"Document number\\")');
  });

  it('plans on a screen where the phone could not read one node\'s position (bounds []) instead of ending the task', async () => {
    const llm = new FakeLlm([TYPE_IBAN]);
    const gw = await gateway(llm);
    const base = request();
    const nodes = base.screen.nodes.map((n) => (n.id === 4 ? { ...n, bounds: [] } : n));
    const { status, body } = await post(gw.url, JSON.stringify(request({ screen: { ...base.screen, nodes } })));
    expect(status).toBe(200);
    expect(body).toMatchObject({ kind: 'action', action: { type: 'type', target: 3 } });
    const prompt = llm.calls[0]?.messages.map((m) => m.content).join('\n') ?? '';
    expect(prompt).toMatch(/^\s*#4 Button "Continue" \[clickable\]$/m);
  });

  it('keeps rejected bodies in the record too, so the panel shows everything the cloud saw', async () => {
    const gw = await gateway(new FakeLlm([TYPE_IBAN]));
    await post(gw.url, '{"protocol":1,');
    expect(await everythingStored(gw.dataDir)).toContain(JSON.stringify('{"protocol":1,'));
  });

  it('repairs a prose reply once and then returns the repaired action', async () => {
    const llm = new FakeLlm(['Sure! I will type the IBAN now.', TYPE_IBAN]);
    const gw = await gateway(llm);
    const { status, body } = await post(gw.url, JSON.stringify(request()));
    expect(status).toBe(200);
    expect(body.kind).toBe('action');
    expect(llm.calls).toHaveLength(2);
    expect(llm.calls[1]?.messages.at(-2)).toEqual({ role: 'assistant', content: 'Sure! I will type the IBAN now.' });
  });

  it('gives invalid_plan when the repaired reply is still invalid', async () => {
    const llm = new FakeLlm(['not json', '{"thought":"x","action":{"type":"tap","target":99}}']);
    const gw = await gateway(llm);
    const { status, body } = await post(gw.url, JSON.stringify(request()));
    expect(status).toBe(502);
    expect(body).toMatchObject({ kind: 'error', code: 'invalid_plan' });
    expect(llm.calls).toHaveLength(2);
  });

  const invalidActions: [string, string][] = [
    ['taps a node that is not on the screen', '{"thought":"x","action":{"type":"tap","target":42}}'],
    ['types a handle that does not exist', '{"thought":"x","action":{"type":"type","target":3,"text":"<IBAN_9>"}}'],
    ['opens an app that is not installed', '{"thought":"x","action":{"type":"open_app","app":"com.other"}}'],
    ['waits too long', '{"thought":"x","action":{"type":"wait","ms":60000}}'],
    ['adds fields to the action', '{"thought":"x","action":{"type":"back","why":"x"}}'],
    ['leaves out the thought', '{"action":{"type":"back"}}'],
  ];
  it.each(invalidActions)('never passes on a model action that %s', async (_name, reply) => {
    const gw = await gateway(new FakeLlm([reply]));
    const { body } = await post(gw.url, JSON.stringify(request()));
    expect(body).toMatchObject({ kind: 'error', code: 'invalid_plan' });
  });

  it('answers a repeated step from the reply cache without a provider call', async () => {
    const llm = new FakeLlm([TYPE_IBAN], 5);
    const gw = await gateway(llm);
    await post(gw.url, JSON.stringify(request()));
    const second = await post(gw.url, JSON.stringify(request()));
    expect(llm.calls).toHaveLength(1);
    expect(second.body).toMatchObject({ kind: 'action', usage: { cached: true, costMicroUsd: 0 } });
    expect(gw.ledger.spentMicroUsd()).toBe(5);
  });

  it('does not answer from a reply cached under other provider parameters', async () => {
    class ThinkingOff extends FakeLlm {
      override readonly requestParams = { thinking: { type: 'disabled' } };
    }
    const cache = new MemoryReplyCache();
    const recorder = new MemoryRecorder(new FakeClock());
    const ledger = new MemoryCostLedger(2_000_000);
    const body = { kind: 'ok' as const, bytes: Buffer.from(JSON.stringify(request())) };
    await plan({ planner: { kind: 'model', llm: new FakeLlm([TYPE_IBAN]), cache, ledger }, recorder }, body);
    const llm = new ThinkingOff([TYPE_IBAN]);
    const outcome = await plan({ planner: { kind: 'model', llm, cache, ledger }, recorder }, body);
    expect(llm.calls).toHaveLength(1);
    expect(outcome.body).toMatchObject({ kind: 'action', usage: { cached: false } });
  });

  it('refuses with spend_cap and does not call the provider once the cap is reached', async () => {
    const llm = new FakeLlm([TYPE_IBAN], 600);
    const gw = await gateway(llm, 1000);
    expect((await post(gw.url, JSON.stringify(request({ step: 1 })))).body.kind).toBe('action');
    const capped = await post(gw.url, JSON.stringify(request({ step: 2 })));
    expect(capped.status).toBe(503);
    expect(capped.body).toMatchObject({ kind: 'error', code: 'spend_cap' });
    expect(llm.calls).toHaveLength(1);
  });

  it('stores the exact bytes the device sent', async () => {
    const gw = await gateway(new FakeLlm([TYPE_IBAN]));
    const sent = JSON.stringify(request({ task: 'Überweise die Miete  ' }), null, 3).replace('"protocol"', ' "protocol"');
    await post(gw.url, sent);
    const records = (await everythingStored(gw.dataDir)).trimEnd().split('\n').map((line) => JSON.parse(line) as { kind: string; received?: string });
    expect(records.find((r) => r.kind === 'request')?.received).toBe(sent);
  });
});

describe('POST /api/plan against the provider API', () => {
  it('maps a provider that never answers to llm_timeout', async () => {
    const gw = await gateway(await deepseek(() => undefined, 30));
    const { status, body } = await post(gw.url, JSON.stringify(request()));
    expect(status).toBe(504);
    expect(body).toMatchObject({ kind: 'error', code: 'llm_timeout' });
  });

  it('plans normally when a rate-limited call succeeds on retry', async () => {
    const llm = await deepseek((_call, n, res) => {
      if (n === 1) {
        res.statusCode = 429;
        res.end('{}');
      } else res.end(completion(TYPE_IBAN));
    });
    const gw = await gateway(llm);
    expect((await post(gw.url, JSON.stringify(request()))).body.kind).toBe('action');
  });

  it('gives llm_failed for a reply cut off at max_tokens', async () => {
    const gw = await gateway(await deepseek((_c, _n, res) => res.end(completion(TYPE_IBAN, { finishReason: 'length' }))));
    expect((await post(gw.url, JSON.stringify(request()))).body).toMatchObject({ kind: 'error', code: 'llm_failed' });
  });

  it('gives llm_failed when the provider answers with another model', async () => {
    const gw = await gateway(await deepseek((_c, _n, res) => res.end(completion(TYPE_IBAN, { model: 'deepseek-other' }))));
    expect((await post(gw.url, JSON.stringify(request()))).body).toMatchObject({ kind: 'error', code: 'llm_failed' });
  });

  /** What the gateway reserves against the cap for the first model call of `body`. */
  function worstCase(llm: LlmClient, body = request()): number {
    const call: LlmCall = { messages: planMessages(body), temperature: TEMPERATURE, maxTokens: MAX_TOKENS };
    return llm.worstCaseCostMicroUsd(call);
  }

  const unbillable: [string, unknown][] = [
    ['no usage', undefined],
    ['usage null', null],
    ['negative token counts', { prompt_tokens: -5, completion_tokens: 50 }],
    ['token counts as strings', { prompt_tokens: '1000', completion_tokens: '50' }],
    ['a fractional token count', { prompt_tokens: 1000.5, completion_tokens: 50 }],
    ['no completion tokens', { prompt_tokens: 1000 }],
  ];
  it.each(unbillable)('charges the worst case for a reply with %s, so the spend cap still holds', async (_name, usage) => {
    const llm = await deepseek((_c, _n, res) => res.end(completion(TYPE_IBAN, { usage })));
    const gw = await gateway(llm);
    const { status, body } = await post(gw.url, JSON.stringify(request()));
    expect(status).toBe(502);
    expect(body).toMatchObject({ kind: 'error', code: 'llm_failed' });
    expect(gw.ledger.spentMicroUsd()).toBe(worstCase(llm));
  });

  it('gives llm_failed for a reply body of JSON null, charges its worst case and frees its reservation', async () => {
    const llm = await deepseek((_c, _n, res) => res.end('null'));
    const gw = await gateway(llm);
    const { status, body } = await post(gw.url, JSON.stringify(request()));
    expect(status).toBe(502);
    expect(body).toMatchObject({ kind: 'error', code: 'llm_failed' });
    const spent = gw.ledger.spentMicroUsd();
    expect(spent).toBe(worstCase(llm));
    expect(gw.ledger.reserve(gw.ledger.capMicroUsd - spent).kind).toBe('reserved');
  });

  it('settles a call whose adapter throws at its worst case and answers llm_failed, so no reservation is stranded', async () => {
    class Throwing extends FakeLlm {
      override async complete(): Promise<LlmResult> {
        throw new TypeError('adapter bug');
      }
    }
    const gw = await gateway(new Throwing([TYPE_IBAN], 700), 1000);
    const { status, body } = await post(gw.url, JSON.stringify(request()));
    expect(status).toBe(502);
    expect(body).toMatchObject({ kind: 'error', code: 'llm_failed' });
    expect(gw.ledger.spentMicroUsd()).toBe(700);
    expect(gw.ledger.reserve(300).kind).toBe('reserved');
    const session = await (await fetch(`${gw.url}/api/sessions/sess-1`)).text();
    expect(session).toContain('"result":"failed"');
  });

  it('never puts the API key in a response, a record or a log line', async () => {
    const llm = await deepseek((call, n, res) => {
      if (n === 1) res.end(completion(TYPE_IBAN));
      else {
        res.statusCode = 401;
        res.end(JSON.stringify({ error: { message: `bad key: ${call.authorization ?? ''}` } }));
      }
    });
    const gw = await gateway(llm);
    const ok = await post(gw.url, JSON.stringify(request({ step: 1 })));
    const failed = await post(gw.url, JSON.stringify(request({ step: 2 })));
    expect(failed.body).toMatchObject({ kind: 'error', code: 'llm_failed' });
    const session = await (await fetch(`${gw.url}/api/sessions/sess-1`)).text();
    for (const text of [JSON.stringify(ok.body), JSON.stringify(failed.body), session, await everythingStored(gw.dataDir), gw.logs.join('\n')]) {
      expect(text).not.toContain(TEST_KEY);
    }
    expect(session).toContain('[redacted]');
  });
});

describe('recorded sessions API', () => {
  it('lists sessions and flags one that ran with Blindfold off', async () => {
    const gw = await gateway(new FakeLlm([TYPE_IBAN]));
    await post(gw.url, JSON.stringify(request({ sessionId: 'on-1' })));
    await post(gw.url, JSON.stringify(request({ sessionId: 'off-1', blindfold: 'off' })));
    const { sessions } = (await (await fetch(`${gw.url}/api/sessions`)).json()) as {
      sessions: { id: string; blindfoldOff: boolean; steps: number }[];
    };
    expect(sessions.find((s) => s.id === 'off-1')).toMatchObject({ blindfoldOff: true, steps: 1 });
    expect(sessions.find((s) => s.id === 'on-1')).toMatchObject({ blindfoldOff: false, steps: 1 });
    expect((await fetch(`${gw.url}/api/sessions/nope`)).status).toBe(404);
  });

  it('searches every record and keeps the search text out of the logs', async () => {
    const gw = await gateway(new FakeLlm([TYPE_IBAN]));
    await post(gw.url, JSON.stringify(request()));
    const hit = (await (await fetch(`${gw.url}/api/search?q=${encodeURIComponent('<IBAN_1>')}`)).json()) as { total: number };
    const miss = (await (await fetch(`${gw.url}/api/search?q=DE89370400440532013000`)).json()) as { total: number };
    expect(hit.total).toBeGreaterThan(0);
    expect(miss.total).toBe(0);
    expect(gw.logs.join('\n')).not.toContain('DE8937');
  });
});

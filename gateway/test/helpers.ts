import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';

/** A key that looks like nothing real, so secret scanners stay quiet. */
export const TEST_KEY = 'gateway-test-key-not-a-secret';

export async function tempDir(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'gateway-test-'));
}

export async function listen(server: Server): Promise<string> {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}

export async function close(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>((done) => server.close(() => done()));
}

export interface ProviderCall {
  authorization: string | undefined;
  body: string;
}

/** A local stand-in for an OpenAI-compatible provider; `reply` answers each call in turn. */
export async function fakeProvider(
  reply: (call: ProviderCall, n: number, res: ServerResponse) => void,
): Promise<{ url: string; calls: ProviderCall[]; server: Server }> {
  const calls: ProviderCall[] = [];
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const call = { authorization: req.headers.authorization, body: Buffer.concat(chunks).toString('utf8') };
      calls.push(call);
      reply(call, calls.length, res);
    });
  });
  return { url: await listen(server), calls, server };
}

export function completion(
  content: string,
  options: { model?: string; finishReason?: string; promptTokens?: number; completionTokens?: number; usage?: unknown } = {},
): string {
  const usage =
    'usage' in options
      ? options.usage
      : {
          prompt_tokens: options.promptTokens ?? 1000,
          completion_tokens: options.completionTokens ?? 50,
          total_tokens: (options.promptTokens ?? 1000) + (options.completionTokens ?? 50),
        };
  return JSON.stringify({
    id: 'cmpl-test',
    object: 'chat.completion',
    model: options.model ?? 'deepseek-flash',
    choices: [
      { index: 0, message: { role: 'assistant', content }, finish_reason: options.finishReason ?? 'stop' },
    ],
    usage,
  });
}

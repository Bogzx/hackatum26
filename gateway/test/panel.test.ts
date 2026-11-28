import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { FakeClock } from '../src/adapters/clock';
import { MemoryCostLedger } from '../src/adapters/costLedger';
import { MemoryRecorder } from '../src/adapters/recorder';
import { createServer } from '../src/http/server';
import { close, listen } from './helpers';

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await close(server);
});

async function panel(): Promise<string> {
  const clock = new FakeClock();
  const server = createServer({
    plan: async () => ({ status: 500, body: { kind: 'error', code: 'llm_failed', message: 'unused' } }),
    recorder: new MemoryRecorder(clock),
    ledger: new MemoryCostLedger(0),
    clock,
    info: { planner: 'test', model: 'test', promptVersion: 'test' },
    publicDir: resolve(import.meta.dirname, '..', 'public'),
    log: () => undefined,
  });
  servers.push(server);
  return listen(server);
}

describe('panel', () => {
  it('serves the panel at / with a policy that blocks injected scripts', async () => {
    const response = await fetch(`${await panel()}/`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(response.headers.get('content-security-policy')).toContain("script-src 'self'");
  });

  it('serves every script the panel loads, so the page does not come up blank', async () => {
    const url = await panel();
    for (const path of ['/panel.js', '/steps.js']) {
      const response = await fetch(`${url}${path}`);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('text/javascript');
    }
  });

  it('never serves a file outside the panel folder', async () => {
    const url = await panel();
    for (const path of ['/package.json', '/%2e%2e/package.json', '/..%2fsrc%2fsettings.ts']) {
      expect((await fetch(`${url}${path}`)).status).toBe(404);
    }
  });
});

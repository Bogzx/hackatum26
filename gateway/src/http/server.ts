// HTTP layer: parse, call one use case, map the result. Bodies are never logged, and neither are
// query strings (a judge's search for their IBAN must not land in a log).
import { createServer as createHttpServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Clock, CostLedger, Recorder } from '../ports';
import { searchRecords } from '../search';

export const MAX_BODY_BYTES = 256 * 1024;

export type RawBody = { kind: 'ok'; bytes: Buffer } | { kind: 'too_large'; prefix: Buffer };

export interface PlanOutcome {
  status: number;
  body: unknown;
}

export interface GatewayApp {
  plan: (body: RawBody) => Promise<PlanOutcome>;
  recorder: Recorder;
  ledger: CostLedger;
  clock: Clock;
  info: { planner: string; model: string; promptVersion: string };
  publicDir: string;
  log: (line: string) => void;
}

const STATIC: Record<string, string> = {
  '/': 'index.html',
  '/panel.js': 'panel.js',
  '/panel.css': 'panel.css',
};
const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
};

/** Reads at most MAX_BODY_BYTES; the rest of an oversize body is drained (so the client can read the
 * 400), and a body far beyond the limit gets its connection dropped. */
function readBody(req: IncomingMessage): Promise<RawBody> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size <= MAX_BODY_BYTES) chunks.push(chunk);
      else if (size > 16 * MAX_BODY_BYTES) req.destroy();
    });
    req.on('end', () => {
      const bytes = Buffer.concat(chunks);
      resolve(
        size > MAX_BODY_BYTES
          ? { kind: 'too_large', prefix: bytes.subarray(0, MAX_BODY_BYTES) }
          : { kind: 'ok', bytes },
      );
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(text);
}

async function sendStatic(app: GatewayApp, res: ServerResponse, file: string): Promise<void> {
  const content = await readFile(join(app.publicDir, file));
  res.writeHead(200, {
    'content-type': TYPES[file.split('.').pop() ?? ''] ?? 'application/octet-stream',
    'cache-control': 'no-cache',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'self'; style-src 'self'; script-src 'self'",
  });
  res.end(content);
}

async function route(app: GatewayApp, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://gateway.local');
  const path = url.pathname;
  const method = req.method ?? 'GET';

  if (method === 'POST' && path === '/api/plan') {
    const body = await readBody(req);
    const outcome = await app.plan(body);
    if (body.kind === 'too_large') res.setHeader('connection', 'close');
    return sendJson(res, outcome.status, outcome.body);
  }
  if (method !== 'GET') {
    return sendJson(res, 405, { kind: 'error', code: 'method_not_allowed', message: method });
  }
  if (path === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      ...app.info,
      spentMicroUsd: app.ledger.spentMicroUsd(),
      capMicroUsd: app.ledger.capMicroUsd,
      time: app.clock.now().toISOString(),
    });
  }
  if (path === '/api/sessions') {
    return sendJson(res, 200, { sessions: await app.recorder.sessions() });
  }
  const sessionMatch = /^\/api\/sessions\/([^/]+)$/.exec(path);
  if (sessionMatch?.[1] !== undefined) {
    const id = decodeURIComponent(sessionMatch[1]);
    const records = await app.recorder.session(id);
    if (records === undefined) return sendJson(res, 404, { kind: 'error', code: 'not_found', message: id });
    return sendJson(res, 200, { id, records });
  }
  if (path === '/api/search') {
    const query = url.searchParams.get('q') ?? '';
    if (query.trim() === '' || query.length > 200) {
      return sendJson(res, 400, { kind: 'error', code: 'bad_request', message: 'q must be 1-200 chars' });
    }
    return sendJson(res, 200, await searchRecords(app.recorder, query));
  }
  const file = STATIC[path];
  if (file !== undefined) return sendStatic(app, res, file);
  return sendJson(res, 404, { kind: 'error', code: 'not_found', message: path });
}

export function createServer(app: GatewayApp): Server {
  return createHttpServer((req, res) => {
    const started = performance.now();
    const path = (req.url ?? '/').split('?')[0];
    res.on('finish', () => {
      const ms = Math.round(performance.now() - started);
      app.log(`${req.method ?? '?'} ${path} ${res.statusCode} ${ms}ms`);
    });
    route(app, req, res).catch((error: unknown) => {
      app.log(`error on ${req.method ?? '?'} ${path}: ${error instanceof Error ? error.name : 'unknown'}`);
      if (!res.headersSent) sendJson(res, 500, { kind: 'error', code: 'internal', message: 'internal error' });
      else res.end();
    });
  });
}

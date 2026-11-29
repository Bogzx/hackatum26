// A whole planner for House Rules in one file, no dependencies. The phone POSTs its masked screen to /api/plan and
// gets back one action. Policy: open the app named in the task, tap the text quoted in the task, then stop.
// Run: node examples/minimal-agent/agent.mjs 8120, then start the phone with --ps gateway http://10.0.2.2:8120
import { createServer } from 'node:http';

const reply = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};
const usage = { promptTokens: 0, completionTokens: 0, costMicroUsd: 0, cached: false };

export function decide(req) {
  const task = req.task.toLowerCase();
  const done = (type) => req.history.some((h) => h.action.type === type && h.outcome === 'ok');
  const app = req.apps.find((a) => task.includes(a.label.toLowerCase()));
  if (app && !done('open_app')) return { type: 'open_app', app: app.app };
  const quoted = /"([^"]+)"/.exec(req.task)?.[1]?.toLowerCase();
  const node = quoted && req.screen.nodes.find((n) => n.text.toLowerCase().includes(quoted));
  if (node && !done('tap')) return { type: 'tap', target: node.id };
  // The agent never sees a private value, only placeholders such as <PHONE_1>.
  return { type: 'done', summary: `saw ${req.handles.map((h) => h.handle).join(' ') || 'no placeholders'}` };
}

export function createAgent() {
  return createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/api/health') return reply(res, 200, { ok: true });
    if (req.method !== 'POST' || req.url !== '/api/plan') return reply(res, 404, { kind: 'error', code: 'bad_request', message: 'not found' });
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        const action = decide(JSON.parse(body));
        reply(res, 200, { kind: 'action', action, thought: action.type, usage });
      } catch (error) {
        reply(res, 400, { kind: 'error', code: 'bad_request', message: String(error) });
      }
    });
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.argv[2] ?? 8120);
  createAgent().listen(port, '127.0.0.1', () => console.log(`minimal agent on http://127.0.0.1:${port}`));
}

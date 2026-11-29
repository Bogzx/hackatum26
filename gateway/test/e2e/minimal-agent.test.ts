// Host e2e for docs/AGENT-INTERFACE.md: a third-party agent (examples/minimal-agent, no code of ours) drives core's
// runTask on the simulated phone with golden 7's Demo Chat and Contacts screens, over real HTTP on port 0.
import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import type { Planner } from '../../../core/src/ports';
import type { PlanRequest } from '../../../core/src/wire';
import { contactsPhone } from '../../../core/test/support/world';
import { createAgent } from '../../../examples/minimal-agent/agent.mjs';
import { sentValues } from '../../../core/test/support/private';
import { close, listen } from '../helpers';
import { HttpPlanner } from './httpPlanner';

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await close(server);
});

describe('any agent plugs in through /api/plan and sees only placeholders', () => {
  it('a minimal outside agent finishes a task on the phone and never receives the plumber name or number', async () => {
    const server = createAgent() as Server;
    servers.push(server);
    const http = new HttpPlanner(await listen(server));
    const received: string[] = [];
    const recording: Planner = {
      plan: (request: PlanRequest) => {
        received.push(JSON.stringify(request));
        return http.plan(request);
      },
    };
    const phone = contactsPhone(recording);
    const result = await phone.run('open Demo Chat and tap "who fixed our"', 10);

    expect(result.kind).toBe('done');
    expect(phone.reader.current()).toBe('chat-thread');
    expect(received.length).toBe(3);
    expect(received[2]).toContain('<PHONE_');
    // Golden 7's private values (fixtures/chat ChatStore) and every value the phone hid on any screen.
    const finished = phone.user.events.filter((e) => e.stage === 'finished');
    const hidden = (finished[0]?.hidden ?? []).map((h) => h.value).filter((v) => v.length >= 5);
    expect(hidden.length).toBeGreaterThan(5);
    const values = ['Marek Zielinski', 'Zielinski', '+49 171 3920017', '3920017', ...hidden];
    expect(sentValues(received, values.map((value) => ({ type: 'TEXT', value })))).toEqual([]);
  });
});

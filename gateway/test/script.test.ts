import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { join, resolve } from 'node:path';
import type { PlanResponse } from '../../core/src/wire';
import { FakeClock } from '../src/adapters/clock';
import { MemoryCostLedger } from '../src/adapters/costLedger';
import { JsonlRecorder } from '../src/adapters/recorder';
import { loadScript, SCRIPTED } from '../src/adapters/scriptPlanner';
import { createServer } from '../src/http/server';
import { plan } from '../src/planner/plan';
import { request } from './fixtures';
import { close, listen, tempDir } from './helpers';

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await close(server);
});

async function scripted(lines: object[]): Promise<string> {
  const loaded = loadScript(lines.map((line) => JSON.stringify(line)).join('\n\n'));
  if (loaded.kind !== 'ok') throw new Error(loaded.message);
  const clock = new FakeClock();
  const recorder = new JsonlRecorder(join(await tempDir(), 'sessions'), clock);
  const server = createServer({
    plan: (body) => plan({ planner: { kind: 'script', script: loaded.script }, recorder }, body),
    recorder,
    ledger: new MemoryCostLedger(0),
    clock,
    info: { planner: 'script', model: 'none', promptVersion: 'none' },
    publicDir: resolve(import.meta.dirname, '..', 'public'),
    log: () => undefined,
  });
  servers.push(server);
  return listen(server);
}

async function post(url: string, step: number): Promise<{ status: number; body: PlanResponse }> {
  const response = await fetch(`${url}/api/plan`, { method: 'POST', body: JSON.stringify(request({ step })) });
  return { status: response.status, body: (await response.json()) as PlanResponse };
}

// The landlord's message as the device masks it; the handle numbers depend on what was masked before it.
function chatScreen(text: string) {
  return {
    app: 'org.example.chat',
    nodes: [
      { id: 0, role: 'List', text: '', hint: '', bounds: [0, 0, 720, 1280], flags: ['scrollable'], parent: -1 },
      { id: 1, role: 'Text', text, hint: '', bounds: [24, 110, 696, 250], flags: [], parent: 0 },
    ],
  };
}

async function postIn(url: string, sessionId: string, step: number, screen = request().screen): Promise<PlanResponse> {
  const body = JSON.stringify(request({ sessionId, step, screen }));
  return (await (await fetch(`${url}/api/plan`, { method: 'POST', body })).json()) as PlanResponse;
}

const IBAN_CAPTURE = { capture: 'transfer <AMOUNT_[0-9]+> to <TEXT_[0-9]+>, IBAN (<IBAN_[0-9]+>)' };

describe('scripted planner', () => {
  it('taps the node its selector names on the current screen, labelled as scripted', async () => {
    const url = await scripted([
      { action: { type: 'back' } },
      { thought: 'continue', action: { type: 'tap', target: { text: 'continue', role: 'Button' } } },
    ]);
    const { status, body } = await post(url, 2);
    expect(status).toBe(200);
    expect(body).toMatchObject({ kind: 'action', action: { type: 'tap', target: 4 } });
    if (body.kind === 'action') expect(body.thought.startsWith(SCRIPTED)).toBe(true);
  });

  it('prefers the node whose text is exactly the selector over one that only contains it', async () => {
    const url = await scripted([{ action: { type: 'tap', target: { text: 'IBAN' } } }]);
    expect((await post(url, 1)).body).toMatchObject({ action: { target: 2 } });
  });

  it('types into the field found by its hint, with a handle', async () => {
    const url = await scripted([{ action: { type: 'type', target: { hint: 'iban', flag: 'editable' }, text: '<IBAN_1>' } }]);
    expect((await post(url, 1)).body).toMatchObject({ action: { type: 'type', target: 3, text: '<IBAN_1>' } });
  });

  it('taps the clickable row when the selector names the label inside it', async () => {
    const url = await scripted([{ action: { type: 'tap', target: { text: 'Landlord' } } }]);
    const screen = {
      app: 'org.example.chat',
      nodes: [
        { id: 0, role: 'List', text: '', hint: '', bounds: [0, 0, 720, 1280], flags: ['scrollable'], parent: -1 },
        { id: 1, role: 'Row', text: '', hint: '', bounds: [0, 100, 720, 200], flags: ['clickable'], parent: 0 },
        { id: 2, role: 'Text', text: 'Landlord', hint: '', bounds: [24, 110, 400, 150], flags: [], parent: 1 },
      ],
    };
    const response = await fetch(`${url}/api/plan`, { method: 'POST', body: JSON.stringify(request({ step: 1, screen })) });
    expect(await response.json()).toMatchObject({ kind: 'action', action: { type: 'tap', target: 1 } });
  });

  it('gives invalid_plan when no node matches instead of guessing a target', async () => {
    const url = await scripted([{ action: { type: 'tap', target: { text: 'Send money' } } }]);
    expect((await post(url, 1)).body).toMatchObject({ kind: 'error', code: 'invalid_plan' });
  });

  it('still runs scripted actions through the action validator', async () => {
    const url = await scripted([{ action: { type: 'type', target: { hint: 'IBAN' }, text: '<IBAN_7>' } }]);
    expect((await post(url, 1)).body).toMatchObject({ kind: 'error', code: 'invalid_plan' });
  });

  it('fails the task after the last line instead of repeating a step', async () => {
    const url = await scripted([{ action: { type: 'back' } }]);
    expect((await post(url, 2)).body).toMatchObject({ kind: 'action', action: { type: 'fail' } });
  });

  it('types the handle captured from an earlier screen of the session, whatever number the device gave it', async () => {
    const url = await scripted([
      { action: { type: 'back' } },
      { action: { type: 'type', target: { hint: 'IBAN' }, text: IBAN_CAPTURE } },
    ]);
    const message = 'Please transfer <AMOUNT_3> to <TEXT_12>, IBAN <IBAN_1>, reference: Rent Nov';
    await postIn(url, 'sess-1', 1, chatScreen(message));
    expect(await postIn(url, 'sess-1', 2)).toMatchObject({ action: { type: 'type', target: 3, text: '<IBAN_1>' } });
  });

  it('types a handle the user gave in the task itself when no screen of the session shows it', async () => {
    const url = await scripted([{ action: { type: 'type', target: { hint: 'IBAN' }, text: { capture: 'to (<IBAN_[0-9]+>)' } } }]);
    const body = JSON.stringify(request({ step: 1, task: 'send <AMOUNT_1> to <IBAN_1>' }));
    const response = (await (await fetch(`${url}/api/plan`, { method: 'POST', body })).json()) as PlanResponse;
    expect(response).toMatchObject({ kind: 'action', action: { type: 'type', target: 3, text: '<IBAN_1>' } });
  });

  it('types an owner detail the phone offered by its label, which no screen shows', async () => {
    const url = await scripted([{ action: { type: 'type', target: { hint: 'IBAN' }, text: { capture: '^(<DETAIL_[0-9]+>) Document number$' } } }]);
    const handles = [
      { handle: '<DETAIL_1>', type: 'DETAIL', originApp: '', source: 'owner' as const, label: 'Surname' },
      { handle: '<DETAIL_2>', type: 'DETAIL', originApp: '', source: 'owner' as const, label: 'Document number' },
    ];
    const body = JSON.stringify(request({ step: 1, handles }));
    const response = (await (await fetch(`${url}/api/plan`, { method: 'POST', body })).json()) as PlanResponse;
    expect(response).toMatchObject({ kind: 'action', action: { type: 'type', target: 3, text: '<DETAIL_2>' } });
  });

  it('gives invalid_plan when the capture matches no screen of this session, even if another session has it', async () => {
    const url = await scripted([
      { action: { type: 'back' } },
      { action: { type: 'type', target: { hint: 'IBAN' }, text: IBAN_CAPTURE } },
    ]);
    await postIn(url, 'other', 1, chatScreen('Please transfer <AMOUNT_1> to <TEXT_2>, IBAN <IBAN_1>'));
    await postIn(url, 'sess-1', 1, chatScreen('No invoice here'));
    const body = await postIn(url, 'sess-1', 2);
    expect(body).toMatchObject({ kind: 'error', code: 'invalid_plan' });
    if (body.kind === 'error') expect(body.message).toContain('capture');
  });

  it('refuses to load a capture that is not a regex with a group, naming the line', () => {
    for (const capture of ['(<IBAN_[0-9]+>', '<IBAN_[0-9]+>']) {
      const line = JSON.stringify({ action: { type: 'type', target: { hint: 'IBAN' }, text: { capture } } });
      const loaded = loadScript(`{"action":{"type":"back"}}\n${line}`);
      expect(loaded).toMatchObject({ kind: 'invalid' });
      if (loaded.kind === 'invalid') expect(loaded.message).toContain('line 2');
    }
  });

  it('refuses to load a script with an unknown selector field, naming the line', () => {
    const loaded = loadScript('{"action":{"type":"back"}}\n{"action":{"type":"tap","target":{"near":"IBAN"}}}');
    expect(loaded).toMatchObject({ kind: 'invalid' });
    if (loaded.kind === 'invalid') expect(loaded.message).toContain('line 2');
  });
});

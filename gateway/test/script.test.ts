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

  // The Mate's Calendar as its lookup reader gives it: picker items are children of their picker, and the month view
  // behind the new-event sheet keeps its own add button ahead of the sheet's save.
  const mateCalendar = {
    app: 'com.huawei.hmos.calendar',
    nodes: [
      { id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 1280, 2832], flags: [], parent: -1 },
      { id: 1, role: 'Button', text: '', hint: 'phone add agenda', bounds: [916, 161, 1056, 301], flags: ['clickable'], parent: 0 },
      { id: 2, role: 'Button', text: '', hint: 'add agenda', bounds: [1084, 220, 1224, 360], flags: ['clickable'], parent: 0 },
      { id: 3, role: 'DatePicker', text: 'Nov282026', hint: '', bounds: [140, 1080, 740, 1780], flags: [], parent: 0 },
      { id: 4, role: 'TimePicker', text: 'PM 5:30', hint: '', bounds: [740, 1080, 1140, 1780], flags: [], parent: 0 },
      { id: 5, role: 'Text', text: '29', hint: '', bounds: [873, 1206, 1006, 1332], flags: ['clickable'], parent: 4 },
      { id: 6, role: 'Text', text: '28', hint: '', bounds: [340, 1332, 540, 1528], flags: ['selected'], parent: 3 },
      { id: 7, role: 'Text', text: '29', hint: '', bounds: [340, 1528, 540, 1654], flags: ['clickable'], parent: 3 },
    ],
  };

  it("picks a date picker's day by its picker when the time picker shows the same number", async () => {
    const url = await scripted([{ action: { type: 'tap', target: { text: '29', parent: 'DatePicker' } } }]);
    const response = await fetch(`${url}/api/plan`, { method: 'POST', body: JSON.stringify(request({ step: 1, screen: mateCalendar })) });
    expect(await response.json()).toMatchObject({ kind: 'action', action: { type: 'tap', target: 7 } });
  });

  it('prefers the node whose hint is exactly the selector, so save is not the month view\'s add button', async () => {
    const url = await scripted([{ action: { type: 'tap', target: { hint: 'add agenda' } } }]);
    const response = await fetch(`${url}/api/plan`, { method: 'POST', body: JSON.stringify(request({ step: 1, screen: mateCalendar })) });
    expect(await response.json()).toMatchObject({ kind: 'action', action: { type: 'tap', target: 2 } });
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

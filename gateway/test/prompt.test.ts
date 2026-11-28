import { describe, expect, it } from 'vitest';
import type { PlanRequest } from '../../core/src/wire';
import { FakeClock } from '../src/adapters/clock';
import { MemoryCostLedger } from '../src/adapters/costLedger';
import { FakeLlm } from '../src/adapters/fakeLlm';
import { MemoryRecorder } from '../src/adapters/recorder';
import { MemoryReplyCache } from '../src/adapters/replyCache';
import { plan } from '../src/planner/plan';
import { request } from './fixtures';

const REPLY = JSON.stringify({ thought: 'Fill the IBAN.', action: { type: 'type', target: 3, text: 'x' } });

/** The system and user text the model receives for one device step. */
async function promptFor(body: PlanRequest): Promise<{ system: string; user: string }> {
  const llm = new FakeLlm([REPLY]);
  const deps = {
    planner: { kind: 'model' as const, llm, cache: new MemoryReplyCache(), ledger: new MemoryCostLedger(2_000_000) },
    recorder: new MemoryRecorder(new FakeClock()),
  };
  await plan(deps, { kind: 'ok', bytes: Buffer.from(JSON.stringify(body)) });
  const messages = llm.calls[0]?.messages ?? [];
  const text = (role: string): string => messages.filter((m) => m.role === role).map((m) => m.content).join('\n');
  return { system: text('system'), user: text('user') };
}

// The step where the live eval's Blindfold-off run went wrong: the bank form is open, the invoice was read on an
// earlier screen as raw text, and the handles list is empty because nothing is masked.
const OFF_AT_THE_FORM = request({
  blindfold: 'off',
  handles: [],
  history: [
    { step: 1, action: { type: 'open_app', app: 'org.example.chat' }, outcome: 'ok', note: 'Open the chat.' },
    {
      step: 2,
      action: { type: 'open_app', app: 'org.example.bank' },
      outcome: 'ok',
      note: 'The invoice asks for 850.00 EUR to IBAN DE89 3704 0044 0532 0130 00.',
    },
  ],
});

// The step where the live eval's masked rent run went wrong: the task names a person by one handle, and the
// message on screen gives the full name as two handles in a row. The model noted and typed only the first one.
const NAME_AS_TWO_HANDLES = request({
  task: 'send <TEXT_1> the rent',
  step: 3,
  screen: {
    app: 'org.example.chat',
    nodes: [
      { id: 0, role: 'root', text: '', hint: '', bounds: [0, 39, 360, 720], flags: [], parent: -1 },
      {
        id: 8, role: 'Text', hint: '', bounds: [24, 210, 276, 282], flags: [], parent: 0,
        text: 'Hi, the November rent is due. Please transfer <AMOUNT_1> to <TEXT_1> <TEXT_9>, IBAN <IBAN_1>, reference: Rent Nov',
      },
      { id: 18, role: 'TextInput', text: '', hint: 'Message', bounds: [8, 640, 277, 684], flags: ['clickable', 'editable'], parent: 0 },
    ],
  },
  handles: [
    { handle: '<TEXT_1>', type: 'TEXT', originApp: '' },
    { handle: '<AMOUNT_1>', type: 'AMOUNT', originApp: 'org.example.chat' },
    { handle: '<TEXT_9>', type: 'TEXT', originApp: 'org.example.chat' },
    { handle: '<IBAN_1>', type: 'IBAN', originApp: 'org.example.chat' },
  ],
  history: [
    { step: 1, action: { type: 'open_app', app: 'org.example.chat' }, outcome: 'ok', note: 'Open the chat.' },
    { step: 2, action: { type: 'tap', target: 4 }, outcome: 'ok', note: 'Open the conversation.' },
  ],
});

describe('planner prompt', () => {
  it('tells the model that one value can be several handles in a row, so it types a full name and not only its first part', async () => {
    const { system, user } = await promptFor(NAME_AS_TWO_HANDLES);
    expect(user).toContain('to <TEXT_1> <TEXT_9>, IBAN');
    expect(system).toMatch(/several handles in a row/);
    expect(system).toMatch(/whole sequence exactly as it appears/);
    expect(system).toMatch(/notes: name=<TEXT_\d+> <TEXT_\d+>/);
  });

  it('tells the model with Blindfold off that the screen holds real values typed as they appear, so it does not go back for handles', async () => {
    const { system, user } = await promptFor(OFF_AT_THE_FORM);
    expect(user).toMatch(/^BLINDFOLD: off\b.*real values.*no handles/m);
    expect(system).toMatch(/^- BLINDFOLD off: .*real values.*no handles/m);
    expect(system).toMatch(/exactly as it appears on the screen, handle or real value/);
    expect(system).not.toMatch(/never see the real values/);
  });

  it('asks the model to keep every value or handle it will type later in its thought, labelled, so it types the right one', async () => {
    const { system } = await promptFor(request());
    expect(system).toMatch(/every value or handle you will type on a later screen/);
    expect(system).toMatch(/label/);
    expect(system).toMatch(/repeat .*notes.* in each later thought/);
  });
});

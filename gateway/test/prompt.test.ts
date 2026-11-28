import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PlanRequest, WireNode } from '../../core/src/wire';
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

/** A Settings screen cut from a real emulator run (Blindfold on), as the device sent it. */
function settings(name: string): PlanRequest {
  const nodes = JSON.parse(readFileSync(resolve(import.meta.dirname, 'samples', name), 'utf8')) as WireNode[];
  return request({ screen: { app: 'com.ohos.settings', nodes } });
}

/** The prompt's screen lines, keyed by node id. */
function screenLines(user: string): { lines: string[]; at: (id: number) => number } {
  const lines = user.split('\n');
  const at = (id: number): number => lines.findIndex((line) => line.trimStart().startsWith(`#${id} `));
  return { lines, at };
}

const indent = (line: string | undefined): number => (line ?? '').length - (line ?? '').trimStart().length;

// The thread step of the plan-v4 check's failed rent run, as the device sent it: the task names Maria by one handle,
// the landlord's message gives the full name as two. The model wrote "So <TEXT_1> is the landlord's name", typed
// only <TEXT_1>, and took the surname <TEXT_6> for the reference.
const TASK_HANDLE_AT_THE_THREAD = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'samples', 'rent-thread.json'), 'utf8'),
) as PlanRequest;

// Live coverage run, step 17 of "what is 12 times 7?": the display still shows only the typed expression after 16
// steps, and the model replied done with "12 times 7 is 84", a result no screen had shown.
const CALCULATOR_NO_RESULT = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'samples', 'calculator-no-result.json'), 'utf8'),
) as PlanRequest;

// Live coverage run, step 5 of "dial <PHONE_1> but don't call yet": the dialer has only digit buttons and a display
// that is not editable, three taps and types on the display were not_found, and the model's reply looped in its
// thought about how to enter the handle until max_tokens cut it off.
const DIALER_KEYPAD_ONLY = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'samples', 'dialer-keypad-only.json'), 'utf8'),
) as PlanRequest;

// device-b's live judge run, step 9 of "dial the plumber from <TEXT_1>'s message, but don't call yet": on a contact
// page the model tapped the "phone fill" button hoping it would prefill the dialer, and a call started at once. Told
// not to tap that button, the model tapped the number's row (#56) instead, which on the emulator calls too.
const CONTACT_CALL_BUTTON = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'samples', 'contact-call-button.json'), 'utf8'),
) as PlanRequest;

// Live coverage pass 4, step 7 of "write a note: meet ... bring small apples": the note was typed and saved, the
// model reopened a note to check it, and its type into the editor came back not_found. It then sent the same text
// into the same editor 8 more times, all not_found (29 steps).
const NOTEPAD_RETYPE = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'samples', 'notepad-retype-not-found.json'), 'utf8'),
) as PlanRequest;

// Live coverage pass 3, step 4 of "open <TEXT_1> <TEXT_2>'s contact so I can call her": the search found 6 contacts
// with the same name and the model replied ask_user, which pops the agent app over the app the owner is in.
const CONTACTS_DUPLICATES = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'samples', 'contacts-duplicates-ask.json'), 'utf8'),
) as PlanRequest;

// Mate run 3, "make the text bigger": the Settings list scrolled under the see-through title bar, so the tap on
// "Display & brightness" hit the bar and the screen stayed the same; the model tapped the row again. Cut from
// core's agent on vision's recorded Mate read (core/test/fixtures/mate/settings-main-scrolled.json).
const MATE_TAP_UNCHANGED = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'samples', 'mate-settings-tap-unchanged.json'), 'utf8'),
) as PlanRequest;

describe('planner prompt', () => {
  it('tells the model never to tap a control that calls, sends, pays, orders or deletes unless the task asks for it, so "don\'t call yet" never starts a call', async () => {
    const { system, user } = await promptFor(CONTACT_CALL_BUTTON);
    expect(user).toMatch(/^TASK: dial .*but don't call yet$/m);
    expect(user).toMatch(/#57 Button hint="phone fill" \[clickable\]/);
    expect(user).toMatch(/#56 Column "<PHONE_1>" "Mobile - Unknown" \[clickable\]/);
    expect(system).toMatch(/A phone number on a contact page or in a call list calls when tapped too, and so does the row/);
    expect(system).toMatch(/^\{"type":"tap","target":<id>\} {2}never a call, send, pay, buy or delete control \(hint="phone fill" is the call button\) or a phone number on a contact page, unless the task asks for exactly that; pay, buy and delete always stop for the owner$/m);
    expect(system).toMatch(/Paying, buying and deleting stop for the owner as above even when the task asks for them/);
    expect(system).toMatch(/Never tap a control that places a call, sends a message, pays, places an order or deletes/);
    expect(system).toMatch(/a button named or drawn as a phone, call, send, pay, buy or delete/);
    expect(system).toMatch(/hint="phone fill" is a filled phone icon, the call button, not "fill in the number"/);
    expect(system).toMatch(/unless the task asks for exactly that/);
    expect(system).toMatch(/When the task says not to do it, stop right before it/);
  });

  it('offers the model no question to the owner, so a task that lacks something ends with fail and a reason instead of a popup', async () => {
    const { system, user } = await promptFor(CONTACTS_DUPLICATES);
    expect(user).toMatch(/"Found 6 contacts"/);
    expect(system).not.toMatch(/ask_user/);
    expect(system).toMatch(/Never ask the owner/);
    expect(system).toMatch(/ambiguous.*reply fail/);
  });

  it('tells the model a step that came back not_found did not happen and is not sent again, so it does not loop', async () => {
    const { system, user } = await promptFor(NOTEPAD_RETYPE);
    expect(user).toMatch(/^6\. \{"type":"type","target":18,.*\} -> not_found/m);
    expect(system).toMatch(/outcome other than ok \(refused, not_found, invalid, failed\) did not happen/);
    expect(system).toMatch(/never send the same action again/);
  });

  it('tells the model a tap that left the screen as it was is not repeated, so on a covered row it scrolls or searches', async () => {
    const { system, user } = await promptFor(MATE_TAP_UNCHANGED);
    expect(user).toMatch(/^2\. \{"type":"tap","target":1\} -> unchanged/m);
    expect(system).toMatch(/unchanged: the device did it, but the screen stayed the same/);
    expect(system).toMatch(/Never tap it again/);
  });

  it('tells the model a handle cannot be entered key by key, so on a keypad-only screen it replies fail instead of looping', async () => {
    const { system, user } = await promptFor(DIALER_KEYPAD_ONLY);
    expect(user).toMatch(/^TASK: dial <PHONE_1>/m);
    expect(user).toMatch(/#52 Column "1" \[clickable\]/);
    expect(user).not.toMatch(/\[[a-z,]*editable/);
    expect(system).toMatch(/A handle can be entered only with a type action into an editable node/);
    expect(system).toMatch(/never key by key/);
    expect(system).toMatch(/no editable node for it and no other way, reply fail/);
  });

  it('tells the model that done states only what the screen showed, so it never reports a result the app did not show', async () => {
    const { system, user } = await promptFor(CALCULATOR_NO_RESULT);
    expect(user).toContain('"<NUM_11>*<NUM_1>"');
    expect(user).not.toMatch(/"84"/);
    expect(system).toMatch(/summary states only what the screen showed/);
    expect(system).toMatch(/never a result you worked out yourself/);
  });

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

  // The live Settings run tapped row #59 (More connectivity options) meaning Display & brightness (#62): each row
  // has no text of its own, and its label was a separate line far below the rows.
  it('shows a text-less clickable row with the texts inside it on its own line, so the model taps the row it means', async () => {
    const { user } = await promptFor(settings('settings-main.json'));
    expect(user).toMatch(/^ *#62 Row "Display & brightness" \[clickable\] @20,557,340,605$/m);
    expect(user).toMatch(/^ *#53 Row "WLAN" "Off" \[clickable,focused\] @/m);
    expect(user).not.toMatch(/^ *#111 /m);
  });

  it('lists each node right under its own parent, so the indentation never suggests a parent it does not have', async () => {
    const { user } = await promptFor(settings('settings-main.json'));
    const { lines, at } = screenLines(user);
    expect(at(49)).toBeGreaterThan(-1);
    expect(at(69)).toBe(at(49) + 1);
    expect(indent(lines[at(69)])).toBe(indent(lines[at(49)]) + 2);
    expect(at(39)).toBeGreaterThan(at(70));
  });

  it('keeps a row that holds a switch as a tree, so the switch and its state stay visible', async () => {
    const { user } = await promptFor(settings('settings-dark-mode.json'));
    const { lines, at } = screenLines(user);
    expect(lines[at(24)]).toMatch(/#24 Row \[clickable\] @/);
    expect(lines[at(29)]).toMatch(/#29 Text "Enable all day" @/);
    expect(lines[at(30)]).toMatch(/#30 Toggle \[checked\] @/);
    expect(indent(lines[at(30)])).toBe(indent(lines[at(24)]) + 2);
    expect(user).toMatch(/^ *#23 Row "Scheduled" \[clickable,focused\] @/m);
  });

  it('tells the model that a clickable row shows the texts inside it, so it taps the row by its id', async () => {
    const { system } = await promptFor(request());
    expect(system).toMatch(/clickable node with no text of its own.*shows the texts inside it/);
  });

  it('tells the model that the task\'s handle can be only the first part of a name on the screen, so it types the whole name', async () => {
    const { system, user } = await promptFor(TASK_HANDLE_AT_THE_THREAD);
    expect(user).toMatch(/^TASK: send <TEXT_1> the rent$/m);
    expect(user).toContain('to <TEXT_1> <TEXT_6>, IBAN');
    expect(system).toMatch(/if the task says <TEXT_(\d+)> and the screen says "<TEXT_\1> <TEXT_(\d+)>", the name is "<TEXT_\1> <TEXT_\2>"/);
    expect(system).toMatch(/never only the task's handle/);
  });
});

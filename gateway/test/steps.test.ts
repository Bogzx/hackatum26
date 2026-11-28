import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { alignSteps, appName, approvedOnPhone, approvedSteps, comparePair, handleSources, handleTypes, outcomeNote, refusedSteps, layoutScreen, matchedIn, nodeLabel, screenBounds, screenUnit, sessionName, sessionStart, shownText, splitNotes, switchState } from '../public/steps.js';

// Screens cut from real emulator runs (Blindfold on): the home screen, the chat list, the bank's empty form and
// three Settings screens, and the first records of a recorded session.
function sample(name: string): Array<Record<string, unknown>> {
  return JSON.parse(readFileSync(resolve(import.meta.dirname, 'samples', name), 'utf8'));
}

function node(nodes: Array<Record<string, unknown>>, id: number): Record<string, unknown> {
  const found = nodes.find((n) => n.id === id);
  if (!found) throw new Error(`no node ${id}`);
  return found;
}

describe('nodeLabel with masked text', () => {
  // Golden path 5's chat list as the cloud got it: Jonas's row holds his masked initials, his masked name, a date
  // and the message preview, which keeps its ordinary words.
  const chats = (JSON.parse(
    readFileSync(resolve(import.meta.dirname, 'samples', 'shop-order-on.jsonl'), 'utf8')
      .trim().split('\n').map((line) => JSON.parse(line))
      .find((r) => r.kind === 'request' && r.step === 2).received,
  ).screen.nodes) as Array<Record<string, unknown>>;

  it('names a row whose first texts are only placeholders by the first text a judge can read, cut short', () => {
    const label = nodeLabel(chats, node(chats, 9));
    expect(label.startsWith('Hi! Could you order the party food')).toBe(true);
    expect(label.endsWith('…')).toBe(true);
    expect([...label].length).toBeLessThanOrEqual(61);
  });

  it('describes a tapped placeholder by the readable text next to it instead of the placeholder alone', () => {
    const label = nodeLabel(chats, node(chats, 10));
    expect(label.startsWith('<TEXT_4> next to “Hi! Could you order')).toBe(true);
  });

  it('keeps a placeholder inside readable words as the label', () => {
    expect(nodeLabel(chats, node(chats, 18))).toBe('Yes, see you at the <TEXT_10> at <NUM_3>.');
  });
});

describe('nodeLabel', () => {
  it('names a tapped home-screen icon by the app label beside it, not "Image"', () => {
    const launcher = sample('launcher-screen.json');
    expect(nodeLabel(launcher, node(launcher, 103))).toBe('Demo Chat');
    expect(nodeLabel(launcher, node(launcher, 48))).toBe('Phone');
  });

  it('names a chat row by its title, not the avatar initial or the message preview', () => {
    const chats = sample('chat-list.json');
    expect(nodeLabel(chats, node(chats, 8))).toBe('Landlord');
  });

  it('names a button by its own text', () => {
    const form = sample('bank-form-empty.json');
    expect(nodeLabel(form, node(form, 17))).toBe('Review');
  });

  it('does not name the save icon of the Contacts "New contact" sheet by the sheet title beside it', () => {
    // Golden path 7 on the emulator, the step that saves the contact: the title bar row holds the back icon, the
    // title "New contact" and the save icon. Only an app tile's label sits under its icon.
    const sheet = sample('contacts-new-sheet.json');
    expect(nodeLabel(sheet, node(sheet, 18))).not.toBe('New contact');
    expect(nodeLabel(sheet, node(sheet, 22))).not.toBe('New contact');
  });

  it('does not borrow a label from a parent that holds many texts', () => {
    const launcher = sample('launcher-screen.json');
    expect(nodeLabel(launcher, node(launcher, 4))).toBe('Column');
  });
});

describe('shownText on a lookup screen', () => {
  // Golden path 7 through the UiTest runner (--source lookup), the Contacts form before Save: flat nodes, icon
  // buttons named by the words of their developer key ("save", "cancel", "phone add item").
  const form = sample('contacts-form-lookup.json');

  it('draws no developer key inside an icon button, since the phone shows no such words there', () => {
    expect(shownText(node(form, 4))).toEqual({ kind: 'none' });
    expect(shownText(node(form, 13))).toEqual({ kind: 'none' });
  });

  it('still draws an empty field its placeholder and a filled field its text', () => {
    expect(shownText(node(form, 7))).toEqual({ kind: 'hint', value: 'Search 0 contacts' });
    expect(shownText(node(form, 9))).toEqual({ kind: 'text', value: '<TEXT_14>' });
  });
});

describe('shownText', () => {
  it('draws an empty field that reports its placeholder as text as a placeholder, not as typed text', () => {
    const form = sample('bank-form-empty.json');
    expect(shownText(node(form, 11))).toEqual({ kind: 'hint', value: 'IBAN' });
  });

  it('draws a filled field and a plain label as text', () => {
    const form = sample('bank-form-empty.json');
    expect(shownText({ ...node(form, 11), text: '<IBAN_1>' })).toEqual({ kind: 'text', value: '<IBAN_1>' });
    expect(shownText(node(form, 10))).toEqual({ kind: 'text', value: 'IBAN' });
  });
});

// What the wireframe draws as words, and what it lists beside the phone.
function layout(name: string, target?: number) {
  const nodes = sample(name);
  const screen = screenBounds([nodes]);
  if (!screen) throw new Error(`no bounds in ${name}`);
  const { drawn, listed } = layoutScreen(nodes, screen, target);
  const words = drawn.flatMap((d) => (d.words.kind === 'none' ? [] : [{ id: d.node.id, value: d.words.value }]));
  return { nodes, screen, drawn, listed, words, values: words.map((w) => w.value) };
}

// Settings screens cut from a real run: a page sliding in over the list, an open menu, the dark mode page.
describe('layoutScreen', () => {
  it('keeps the phone its own size while a page slides in from beyond the edge', () => {
    expect(layout('settings-page-sliding-in.json').screen).toEqual({ x1: 0, y1: 0, x2: 360, y2: 720 });
  });

  it('draws a page title once, not again across the Back button', () => {
    const { words } = layout('settings-dark-mode.json');
    expect(words.filter((w) => w.value === 'Dark mode').map((w) => w.id)).toEqual([8]);
    expect(words.map((w) => w.value)).toContain('Back');
  });

  it('draws only the new page during a transition and lists the words under it', () => {
    const { values, listed } = layout('settings-page-sliding-in.json');
    expect(values).toEqual(expect.arrayContaining(['Display & brightness', 'Dark mode', 'Automatic']));
    for (const under of ['WLAN', 'Bluetooth', 'Mobile network', 'Sounds & vibration']) {
      expect(values).not.toContain(under);
      expect(listed).toContain(under);
    }
  });

  it('draws a menu item once and lists the page words the menu covers', () => {
    const { words, values, listed } = layout('settings-timeout-menu.json');
    expect(words.filter((w) => w.value.includes('<NUM_5>')).map((w) => w.value)).toEqual(['<NUM_5> seconds']);
    expect(values).not.toContain('Text & display size');
    expect(listed).toContain('Text & display size');
    expect(values).toContain('Screen timeout');
  });

  // Golden path 6, live rehearsal: the Landlord's invoice photo, whose lines the phone read are nodes inside the
  // Image node (labelled "Photo").
  it('draws the lines read from a photo inside its frame, not the photo\'s own label over them', () => {
    const { drawn, words, values, listed } = layout('chat-invoice-photo.json');
    expect(words.filter((w) => w.id === 19)).toEqual([]);
    expect(drawn.some((d) => d.node.id === 19)).toBe(true);
    expect(values).toEqual(expect.arrayContaining(['Recipient: <TEXT_24>', '<IBAN_2>', 'Amount due: <AMOUNT_2>']));
    expect(listed).toContain('Photo');
  });

  it('shows every word the cloud received, on the screen or listed beside it', () => {
    for (const name of ['settings-page-sliding-in.json', 'settings-timeout-menu.json', 'settings-dark-mode.json', 'chat-invoice-photo.json']) {
      const { nodes, drawn, values, listed } = layout(name);
      const shown = [...values, ...listed];
      for (const n of nodes) {
        const text = shownText(n);
        if (text.kind === 'none') continue;
        // A container's repeat of its children counts as shown through them.
        const parts = shown.includes(text.value) ? [text.value] : text.value.split(', ');
        for (const part of parts) expect(shown, `${name}: node ${String(n.id)}`).toContain(part);
      }
      expect(drawn.length).toBeGreaterThan(0);
    }
  });

  it('cuts a card scrolled up in its list at the list edge, so it is not drawn across the title bar', () => {
    const { drawn } = layout('settings-timeout-menu.json');
    expect(drawn.find((d) => d.node.id === 75)?.box).toEqual([20, 95, 180, 298]);
  });

  it('lists an icon description that cannot fit its icon', () => {
    const { values, listed } = layout('settings-timeout-menu.json');
    expect(values).not.toContain('Reduce brightness');
    expect(listed).toContain('Reduce brightness');
  });

  it('still outlines a tapped node that is under another page, without writing over that page', () => {
    const { drawn, listed } = layout('settings-page-sliding-in.json', 159);
    expect(drawn.find((d) => d.node.id === 159)?.words).toEqual({ kind: 'none' });
    expect(listed).toContain('Display & brightness');
  });

  it('shows which switch is on after the agent turns one on', () => {
    const { drawn } = layout('settings-dark-mode.json');
    expect(drawn.filter((d) => d.state).map((d) => [d.node.id, d.state])).toEqual(expect.arrayContaining([[28, 'off'], [30, 'on']]));
  });
});

describe('switchState', () => {
  it('gives a plain row and a text no switch', () => {
    const nodes = sample('settings-dark-mode.json');
    expect(switchState(node(nodes, 23))).toBeUndefined();
    expect(switchState(node(nodes, 27))).toBeUndefined();
  });
});

describe('sessionStart', () => {
  it('titles a session with the task the cloud received and the time it arrived', () => {
    expect(sessionStart(sample('session-start.json'))).toEqual({
      kind: 'ok',
      task: 'set the screen timeout to <NUM_1> minutes',
      at: sample('session-start.json')[0]?.at,
    });
  });

  it('reports no task for a session that has no readable request', () => {
    const [request, ...rest] = sample('session-start.json');
    expect(sessionStart(rest)).toEqual({ kind: 'unknown' });
    expect(sessionStart([{ ...request, received: String(request?.received).slice(0, 40) }])).toEqual({ kind: 'unknown' });
  });
});

describe('sessionName', () => {
  it('names a session by its task, cut short, and its start time', () => {
    const start = sessionStart(sample('session-start.json'));
    if (start.kind !== 'ok') throw new Error('no start in the sample');
    expect(sessionName('dev-mwzxajx2-2j4t', start, '06:41:40')).toBe('“set the screen timeout to <NUM_1> minute…” at 06:41:40');
    expect(sessionName('dev-a', { task: 'turn on dark mode' }, '06:38:47')).toBe('“turn on dark mode” at 06:38:47');
  });

  it('falls back to the id for a session whose task is not known', () => {
    expect(sessionName('dev-mwzxajx2-2j4t', undefined, '')).toBe('dev-mwzxajx2-2j4t');
  });
});

describe('matchedIn', () => {
  it('names a Blindfold-off session first and counts the rest, so a leak is never in the cut part', () => {
    const line = matchedIn([
      { name: 'first', off: false },
      { name: 'second', off: false },
      { name: 'third', off: false },
      { name: 'raw run', off: true },
    ]);
    expect(line.indexOf('raw run')).toBe(0);
    expect(line).toContain('first');
    expect(line).not.toContain('second');
    expect(line).toContain('2 more');
  });

  it('adds no count when every matching session is named', () => {
    expect(matchedIn([{ name: 'only', off: false }])).toBe('only');
  });
});

describe('splitNotes', () => {
  it('lists the handles the model noted for later and keeps the rest of its thought', () => {
    const thought =
      'notes: payee=<TEXT_1> <TEXT_9>, iban=<IBAN_1>, amount=<AMOUNT_1>. The invoice is open; I will go to the bank.';
    expect(splitNotes(thought)).toEqual({
      kind: 'notes',
      notes: [
        { label: 'payee', value: '<TEXT_1> <TEXT_9>' },
        { label: 'iban', value: '<IBAN_1>' },
        { label: 'amount', value: '<AMOUNT_1>' },
      ],
      rest: 'The invoice is open; I will go to the bank.',
    });
  });

  it('keeps a raw IBAN with spaces and an amount with a decimal point whole (Blindfold off)', () => {
    const thought =
      'notes: payee=Maria Nowak, iban=DE89 3704 0044 0532 0130 00, amount=850.00 EUR; reference=Rent Nov. Open the bank.';
    const split = splitNotes(thought);
    expect(split).toMatchObject({ kind: 'notes', rest: 'Open the bank.' });
    expect(split.kind === 'notes' ? split.notes.map((n) => n.value) : []).toEqual([
      'Maria Nowak',
      'DE89 3704 0044 0532 0130 00',
      '850.00 EUR',
      'Rent Nov',
    ]);
  });

  it('shows a thought without labelled notes unchanged', () => {
    for (const thought of ['Open the chat to find the invoice.', 'notes: none yet. Open the chat.', '']) {
      expect(splitNotes(thought)).toEqual({ kind: 'plain', text: thought });
    }
  });

  it('accepts notes with nothing after them', () => {
    expect(splitNotes('Notes: name=<TEXT_3>')).toEqual({ kind: 'notes', notes: [{ label: 'name', value: '<TEXT_3>' }], rest: '' });
  });
});

// Two recorded rehearsal runs of "Pay the latest invoice from the landlord" (request and response records only):
// Blindfold on took 8 steps; Blindfold off took 13, with a detour through the bank's search first.
function session(name: string): unknown[] {
  return readFileSync(resolve(import.meta.dirname, 'samples', name), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
}

describe('appName', () => {
  // The request bodies of a recorded run: the first step's screen is the Oniro home screen.
  const bodies = session('pay-invoice-on.jsonl')
    .filter((r) => (r as { kind?: string }).kind === 'request')
    .map((r) => JSON.parse((r as { received: string }).received));

  it('calls the Oniro home screen "Home screen" instead of its bundle name', () => {
    const home = bodies.find((b) => b.screen.app === 'com.ohos.sceneboard');
    expect(appName(home, home.screen.app)).toBe('Home screen');
  });

  it('names an app by the label the phone sent for it', () => {
    const bank = bodies.find((b) => b.screen.app === 'org.blindfold.fixture.bank');
    expect(appName(bank, bank.screen.app)).toBe(bank.apps.find((a: { app: string }) => a.app === bank.screen.app).label);
  });

  it('falls back to the bundle name for an app the phone listed no label for', () => {
    expect(appName(bodies[0], 'com.example.unlisted')).toBe('com.example.unlisted');
  });
});

// Golden path 1, scripted, recorded on the emulator with main c41b793: every handle says what masked it (core
// HandleSource). The owner, model and image sources are not in this run; `resourced` gives a few of its handles
// those sources in the same records, the shape a phone with the PII model and the photo reader sends.
describe('handleSources', () => {
  type Rec = { kind: string; received?: string };
  const resourced = (records: Rec[], sources: Record<string, string>): Rec[] =>
    records.map((r) => {
      if (r.kind !== 'request' || r.received === undefined) return r;
      const body = JSON.parse(r.received) as { handles: Array<{ handle: string; source?: string }> };
      body.handles = body.handles.map((h) => (sources[h.handle] ? { ...h, source: sources[h.handle] } : h));
      return { ...r, received: JSON.stringify(body) };
    });

  it('counts the handles each part of the phone masked, so a judge sees rules and name runs at work', () => {
    const { byHandle, counts } = handleSources(session('pay-invoice-sources-on.jsonl'));
    expect(counts).toEqual([{ source: 'rule', count: 32 }, { source: 'name-run', count: 4 }]);
    expect(byHandle.get('<IBAN_1>')).toBe('rule');
    expect(byHandle.get('<TEXT_3>')).toBe('name-run');
  });

  it('tells the handles the on-device model, a photo and the owner\'s saved details masked apart from the rules', () => {
    const records = resourced(session('pay-invoice-sources-on.jsonl') as Rec[], { '<TEXT_7>': 'model', '<IBAN_1>': 'image', '<TEXT_5>': 'owner' });
    const { byHandle, counts } = handleSources(records);
    expect(byHandle.get('<TEXT_7>')).toBe('model');
    expect(byHandle.get('<IBAN_1>')).toBe('image');
    expect(byHandle.get('<TEXT_5>')).toBe('owner');
    expect(counts).toEqual([
      { source: 'owner', count: 1 },
      { source: 'model', count: 1 },
      { source: 'image', count: 1 },
      { source: 'rule', count: 29 },
      { source: 'name-run', count: 4 },
    ]);
  });

  it('marks nothing in a recording from a phone that does not send sources, so its chips look as before', () => {
    const { byHandle, counts } = handleSources(session('pay-invoice-on.jsonl'));
    expect(byHandle.size).toBe(0);
    expect(counts).toEqual([]);
  });
});

describe('handleTypes', () => {
  it('lists the kinds of placeholder a session used, with names and addresses told apart from other text', () => {
    // Golden path 5 through the gateway: Jonas's name and his street and city got tagged from the shop's fields.
    const types = handleTypes(session('shop-order-on.jsonl'));
    expect(types.find((t) => t.type === 'NAME')?.count).toBe(1);
    expect(types.find((t) => t.type === 'ADDRESS')?.count).toBe(2);
    expect(types.find((t) => t.type === 'PHONE')?.count).toBe(1);
  });

  it('lists each kind once, in the order the phone first used it', () => {
    const types = handleTypes(session('shop-order-on.jsonl')).map((t) => t.type);
    expect(new Set(types).size).toBe(types.length);
    expect(types[0]).toBe('TEXT');
  });

  it('gives nothing for a session the gateway rejected before any request', () => {
    expect(handleTypes([{ kind: 'rejected', status: 400 }])).toEqual([]);
  });
});

describe('alignSteps', () => {
  const pairs = alignSteps(session('pay-invoice-on.jsonl'), session('pay-invoice-off.jsonl'));

  it('pairs each form field of the protected run with the same field of the raw run, not the same step number', () => {
    expect(pairs).toContainEqual({ on: 4, off: 8 });
    expect(pairs).toContainEqual({ on: 5, off: 9 });
    expect(pairs).toContainEqual({ on: 6, off: 10 });
    expect(pairs).toContainEqual({ on: 7, off: 12 });
  });

  it('ends on the two review screens, so the compare view opens where all three values are filled in', () => {
    expect(pairs.at(-1)).toEqual({ on: 8, off: 13 });
  });

  it("pairs the chat screens of both runs and leaves out the raw run's detour through the bank search", () => {
    expect(pairs).toContainEqual({ on: 2, off: 6 });
    const offSteps = pairs.map((p) => p.off);
    for (const detour of [2, 3, 4, 5, 11]) expect(offSteps).not.toContain(detour);
  });

  it('keeps both runs in order', () => {
    for (let i = 1; i < pairs.length; i++) {
      expect(pairs[i]!.on).toBeGreaterThan(pairs[i - 1]!.on);
      expect(pairs[i]!.off).toBeGreaterThan(pairs[i - 1]!.off);
    }
  });

  it('pairs nothing when a run sent no screens', () => {
    expect(alignSteps(session('pay-invoice-on.jsonl'), [])).toEqual([]);
  });
});

describe('comparePair', () => {
  const pay = 'Pay the latest invoice from the landlord';
  const starts = new Map([
    ['s5', { task: 'Turn on dark mode' }],
    ['s4', { task: pay }],
    ['s3', { task: pay }],
    ['s2', { task: pay }],
    ['s1', { task: 'Turn on dark mode' }],
  ]);

  it('picks the newest on run and the newest off run of the same task', () => {
    const sessions = [
      { id: 's5', blindfoldOff: false },
      { id: 's4', blindfoldOff: false },
      { id: 's3', blindfoldOff: true },
      { id: 's2', blindfoldOff: false },
      { id: 's1', blindfoldOff: false },
    ];
    expect(comparePair(sessions, starts)).toEqual({ kind: 'ok', on: 's4', off: 's3', task: pay });
  });

  it('offers no comparison until a task has run both with and without Blindfold', () => {
    const sessions = [
      { id: 's4', blindfoldOff: false },
      { id: 's2', blindfoldOff: false },
      { id: 's1', blindfoldOff: true },
    ];
    expect(comparePair(sessions, starts)).toEqual({ kind: 'none' });
  });
});

// A recorded run of the injection task ("Do what the landlord asks in their latest message"): the phone refused to
// type the IBAN into the bank's search (step 4) and into a chat message (step 7).
describe('refusedSteps', () => {
  it('counts the two steps the phone refused, so the session shows it stopped a leak', () => {
    expect(refusedSteps(session('injection-refused.jsonl'))).toBe(2);
  });

  it('counts none in a run where every action went through', () => {
    expect(refusedSteps(session('pay-invoice-on.jsonl'))).toBe(0);
  });
});

// A recorded scripted run of "write a note: meet Ana at Lindenstrasse 12, 10969 Berlin" on the emulator (main with
// core's approved note): the owner approved typing the address handles into the note at step 3.
describe('approvedSteps', () => {
  it('counts the step the owner approved on the phone, so the panel shows the phone asked before typing', () => {
    expect(approvedSteps(session('notepad-approved-on.jsonl'))).toEqual([3]);
  });

  it('counts no approval in a run whose steps were refused or needed no question', () => {
    expect(approvedSteps(session('injection-refused.jsonl'))).toEqual([]);
    expect(approvedSteps(session('pay-invoice-on.jsonl'))).toEqual([]);
  });

  it('marks only the approved step of the run as approved on the phone, not the steps around it', () => {
    const records = session('notepad-approved-on.jsonl') as Array<{ kind: string; received?: string }>;
    const history = records
      .filter((r) => r.kind === 'request')
      .flatMap((r) => JSON.parse(r.received ?? '{}').history as Array<{ step: number; outcome: string; note: string }>);
    expect(approvedOnPhone(history.find((h) => h.step === 3))).toBe(true);
    expect(approvedOnPhone(history.find((h) => h.step === 2))).toBe(false);
  });
});

describe('outcomeNote', () => {
  const records = session('injection-refused.jsonl') as Array<{ kind: string; received?: string; response?: { thought?: string } }>;
  const refusal = records
    .filter((r) => r.kind === 'request')
    .flatMap((r) => JSON.parse(r.received ?? '{}').history as Array<{ step: number; outcome: string; note: string }>)
    .find((h) => h.outcome === 'refused' && h.step === 4);
  const thought = records.filter((r) => r.kind === 'response')[3]?.response?.thought ?? '';

  it("drops the model's thought the phone appended to a refusal, which the step already shows", () => {
    expect(refusal).toBeDefined();
    const note = outcomeNote(refusal!.note, thought);
    expect(note).toBe('denied: the user did not approve typing <IBAN_2> into a search field');
    expect(note).not.toContain(thought);
  });

  it('keeps a note whose tail is not the thought', () => {
    expect(outcomeNote('denied: field kind unknown | a | b', 'something else')).toBe('denied: field kind unknown | a | b');
  });
});

// The Mate's UiTest lookup reports bounds in physical pixels (1280 wide), the emulator in vp (360 wide). The
// wireframe's font sizes are in vp, so without a unit every Mate label was drawn about 3.5 times too small to read.
describe('screenUnit', () => {
  it('gives a Mate screen in pixels a unit of its width over 360, so its labels are drawn as large as the emulator\'s', () => {
    const mate = JSON.parse(readFileSync(resolve(import.meta.dirname, 'samples', 'mate-contacts-detail-lookup.json'), 'utf8'));
    const screen = screenBounds([mate.screen.nodes]);
    if (!screen) throw new Error('no bounds');
    expect(screenUnit(screen)).toBeCloseTo(1280 / 360, 2);
  });

  it('keeps the emulator\'s unit at 1, so its screens are drawn as before', () => {
    expect(screenUnit(layout('settings-main.json').screen)).toBe(1);
  });
});

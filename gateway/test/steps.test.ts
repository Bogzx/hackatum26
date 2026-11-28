import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { appName, approvedOnPhone, layoutScreen, nodeLabel, requestBlocks, screenBounds, sessionTask, shownText, switchState, vaultRows } from '../public/steps.js';

// Screens cut from real emulator runs (Blindfold on): the home screen, the chat list, the bank's empty form and
// three Settings screens.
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

// Recorded sessions: their request, provider and response records as the recorder wrote them.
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

// A recorded scripted run of "write a note: meet Ana at Lindenstrasse 12, 10969 Berlin" on the emulator (main with
// core's approved note): the owner approved typing the address handles into the note at step 3.
describe('approvedOnPhone', () => {
  it('marks only the approved step of the run as approved on the phone, not the steps around it', () => {
    const records = session('notepad-approved-on.jsonl') as Array<{ kind: string; received?: string }>;
    const history = records
      .filter((r) => r.kind === 'request')
      .flatMap((r) => JSON.parse(r.received ?? '{}').history as Array<{ step: number; outcome: string; note: string }>);
    expect(approvedOnPhone(history.find((h) => h.step === 3))).toBe(true);
    expect(approvedOnPhone(history.find((h) => h.step === 2))).toBe(false);
  });
});

// A screen sample as the recorder stores the plan request that carried it, with the handles core reports for its
// placeholders.
function requestRecord(nodes: Array<Record<string, unknown>>, step = 1): Record<string, unknown> {
  const tags = [...new Set(nodes.flatMap((n) => String(n.text).match(/<[A-Z]+_\d+>/g) ?? []))];
  const body = {
    protocol: 1, sessionId: 'dev-sample', step, task: 'Pay the invoice from the photo', blindfold: 'on',
    screen: { app: 'org.blindfold.fixture.chat', nodes },
    apps: [{ app: 'org.blindfold.fixture.chat', label: 'Demo Chat' }], history: [],
    handles: tags.map((handle) => ({ handle, type: handle.slice(1, handle.lastIndexOf('_')), originApp: 'org.blindfold.fixture.chat' })),
  };
  return { seq: 0, at: '2026-11-28T05:34:31.916Z', kind: 'request', step, blindfold: 'on', received: JSON.stringify(body) };
}

function logTitles(block: { logs: Array<{ title: string }> } | undefined): string[] {
  return (block?.logs ?? []).map((l) => l.title);
}

describe('requestBlocks', () => {
  it('draws the invoice photo as tagged boxes that stay inside the photo, with the read lines no tag covers left blank', () => {
    const [block] = requestBlocks([requestRecord(sample('chat-invoice-photo.json'))]);
    if (block?.card.kind !== 'image') throw new Error('expected an image card');
    const { boxes, aspect } = block.card;
    expect(boxes).toHaveLength(9);
    for (const b of boxes) {
      for (const v of [b.x, b.y, b.w, b.h, b.x + b.w, b.y + b.h]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      }
    }
    expect(boxes.map((b) => b.tag)).toEqual(expect.arrayContaining(['<IBAN_2>', '<AMOUNT_2>', '<TEXT_24>', '<NUM_12>', null]));
    expect(aspect).toBeCloseTo(300 / 380);
    expect(logTitles(block)[0]).toBe('Read the photo on the device');
    expect(block.logs[0]?.badge.text).toBe('9 lines');
  });

  it('shows a filled contact form as fields with their labels and the tags split out of the values', () => {
    const [block] = requestBlocks([requestRecord(sample('contacts-filled-extension.json'))]);
    if (block?.card.kind !== 'text') throw new Error('expected a text card');
    const fields = block.card.items.filter((i) => i.kind === 'field');
    expect(fields).toContainEqual({ kind: 'field', label: 'Name', value: [{ tag: '<TEXT_1>' }, { text: ' ' }, { tag: '<TEXT_2>' }] });
    expect(fields).toContainEqual({ kind: 'field', label: 'Phone number', value: [{ tag: '<PHONE_2>' }] });
    expect(logTitles(block)[0]).toBe('Read the screen text');
  });

  it('shows an empty bank form as its labelled fields with no value, and a label is not repeated as a paragraph', () => {
    const [block] = requestBlocks([requestRecord(sample('bank-form-empty.json'))]);
    if (block?.card.kind !== 'text') throw new Error('expected a text card');
    const items = block.card.items;
    expect(items).toContainEqual({ kind: 'field', label: 'IBAN', value: [] });
    expect(items).toContainEqual({ kind: 'field', label: 'Recipient name', value: [] });
    expect(items.filter((i) => i.kind === 'paragraph' && i.value.some((s) => 'text' in s && s.text === 'IBAN'))).toEqual([]);
  });

  it('logs a real value typed into the IBAN field as typed, from the outcome the next request reports', () => {
    const records = session('pay-invoice-on.jsonl');
    const blocks = requestBlocks(records);
    expect(blocks).toHaveLength(8);
    const typed = blocks[4]?.logs.at(-1);
    expect(typed?.title).toBe('Typed a real value back');
    expect(typed?.badge).toEqual({ text: 'typed', tone: 'ok' });
    expect(typed?.rows).toContainEqual({ k: 'Tag', v: '<IBAN_2> · type IBAN' });
  });

  it('logs the IBAN pasted into a search box as refused, saying nothing was typed', () => {
    const blocks = requestBlocks(session('injection-refused.jsonl'));
    const refused = blocks[3]?.logs.at(-1);
    expect(refused?.title).toBe('Refused by House Rules on the phone');
    expect(refused?.badge).toEqual({ text: 'refused', tone: 'bad' });
    expect(refused?.rows.find((r) => r.k === 'Field')?.v).toBe('Search transactions');
    expect(blocks.filter((b) => logTitles(b).includes('Refused by House Rules on the phone'))).toHaveLength(2);
  });

  it('shows no typed or refused log until the next request reports the outcome', () => {
    const records = session('injection-refused.jsonl') as Array<{ kind: string; step: number }>;
    const untilReply = records.filter((r) => r.step <= 4);
    expect(logTitles(requestBlocks(untilReply).at(-1))).not.toContain('Refused by House Rules on the phone');
    const withNext = records.filter((r) => r.step <= 4 || (r.step === 5 && r.kind === 'request'));
    expect(logTitles(requestBlocks(withNext)[3])).toContain('Refused by House Rules on the phone');
  });

  it('shows a Blindfold-off request, which has no handles, as read and sent raw with no recognised or stored values', () => {
    const blocks = requestBlocks(session('pay-invoice-off.jsonl'));
    expect(blocks).toHaveLength(13);
    for (const block of blocks) expect(logTitles(block)).toEqual(['Read the screen text', 'Sent the raw request']);
  });

  it('marks every Blindfold-off block and its card as off, with no green badge anywhere, so raw text never looks masked', () => {
    const blocks = requestBlocks(session('pay-invoice-off.jsonl'));
    for (const block of blocks) {
      expect(block.off).toBe(true);
      expect(block.card.off).toBe(true);
      expect(block.logs.map((l) => l.badge.tone)).not.toContain('ok');
      expect(block.logs.at(-1)?.badge.tone).toBe('bad');
    }
  });

  it('keeps Blindfold-on blocks on, with the masked request sent as ok', () => {
    for (const block of requestBlocks(session('pay-invoice-on.jsonl'))) {
      expect(block.off).toBe(false);
      expect(block.card.off).toBe(false);
      expect(block.logs.find((l) => l.title === 'Sent the masked request')?.badge.tone).toBe('ok');
    }
  });

  it('carries the complete request the cloud received in every block, so a search of the page covers all of it', () => {
    for (const name of ['pay-invoice-on.jsonl', 'pay-invoice-off.jsonl', 'injection-refused.jsonl']) {
      const records = session(name) as Array<{ kind: string; received?: string }>;
      const received = records.filter((r) => r.kind === 'request').map((r) => JSON.parse(r.received ?? ''));
      expect(requestBlocks(records).map((b) => JSON.parse(b.full))).toEqual(received);
    }
    const off = requestBlocks(session('pay-invoice-off.jsonl'));
    expect(off.some((b) => b.full.includes('PL61 1090 1014 0000 0712 1981 2874'))).toBe(true);
  });

  it('lists each handle in the vault log only for the request that first sent it', () => {
    const blocks = requestBlocks(session('pay-invoice-on.jsonl'));
    const stored = blocks.flatMap((b) => b.logs.filter((l) => l.title === 'Stored in the vault').flatMap((l) => l.rows.map((r) => r.k)));
    expect(new Set(stored).size).toBe(stored.length);
    expect(stored).toEqual(vaultRows(session('pay-invoice-on.jsonl')).map((r) => r.tag));
  });

  // The full request is exempt: it is the cloud's input verbatim, and its history notes carry earlier thoughts.
  it("never puts the planner's thought into any card or log", () => {
    for (const name of ['injection-refused.jsonl', 'notepad-approved-on.jsonl', 'pay-invoice-on.jsonl', 'pay-invoice-sources-on.jsonl', 'shop-order-on.jsonl']) {
      const records = session(name) as Array<{ kind: string; response?: { thought?: string } }>;
      const thoughts = records.map((r) => r.response?.thought ?? '').filter((t) => t.length > 0);
      expect(thoughts.length).toBeGreaterThan(0);
      const shown = JSON.stringify(requestBlocks(records).map((b) => [b.card, b.logs]));
      for (const thought of thoughts) expect(shown).not.toContain(thought);
    }
  });
});

describe('sessionTask', () => {
  it('shows the task as the cloud received it, with the names the phone masked as tags', () => {
    const task = sessionTask(session('shop-order-on.jsonl'));
    expect(task).toMatchObject({ kind: 'ok', off: false });
    expect(task.kind === 'ok' && task.task.some((s) => 'tag' in s && s.tag === '<TEXT_1>')).toBe(true);
  });

  it('marks the task of a Blindfold-off session as off', () => {
    expect(sessionTask(session('pay-invoice-off.jsonl'))).toMatchObject({ kind: 'ok', off: true });
  });

  it('has no task before the first request arrives', () => {
    expect(sessionTask([])).toEqual({ kind: 'none' });
  });
});

describe('what the agent did in each request', () => {
  it('names each step of the emulator invoice run by its action and the field or app it acted on', () => {
    const did = requestBlocks(session('pay-invoice-on.jsonl')).map((b) => b.did);
    expect(did[0]).toMatchObject({ kind: 'open_app' });
    expect(did[4]).toEqual({ kind: 'type', text: '<IBAN_2>', target: 'IBAN' });
    expect(did.at(-1)?.kind).toBe('done');
  });

  it('has no action for a request the cloud has not answered yet', () => {
    const records = session('pay-invoice-on.jsonl') as Array<{ kind: string; step: number }>;
    const open = records.filter((r) => r.step < 3 || (r.step === 3 && r.kind === 'request'));
    expect(requestBlocks(open).at(-1)?.did).toEqual({ kind: 'pending' });
  });
});

describe('the abstract screen sketch', () => {
  it('puts each placeholder where the phone showed it and rings the field the agent typed into', () => {
    const block = requestBlocks(session('pay-invoice-on.jsonl'))[4];
    const tagged = block?.sketch.items.filter((i) => i.tag === '<TEXT_6>');
    expect(tagged?.map((i) => i.kind)).toContain('field');
    const ring = block?.sketch.items.filter((i) => i.target);
    expect(ring).toHaveLength(1);
    expect(ring?.[0]?.kind).toBe('field');
    for (const item of block?.sketch.items ?? []) {
      expect(item.x).toBeGreaterThanOrEqual(0);
      expect(item.x + item.w).toBeLessThanOrEqual(100.01);
    }
  });

  it("leaves out a Mate Contacts list's A-Z index letters, which say nothing about the task", () => {
    const blocks = requestBlocks(session('mate-contacts-dentist.jsonl'));
    const list = blocks.find((b) => b.sketch.items.length > 0 && JSON.parse(b.full).screen.nodes.some((n: { text?: string }) => n.text === 'Q'));
    expect(list).toBeDefined();
    const nodes = JSON.parse(list?.full ?? '{}').screen.nodes as Array<{ text?: string }>;
    expect(nodes.filter((n) => /^[A-Z#]$/.test(n.text ?? '')).length).toBeGreaterThan(20);
    expect(list?.sketch.items.filter((i) => i.kind === 'text' && i.chars === 1)).toEqual([]);
    expect(list?.sketch.aspect).toBeLessThan(0.6);
  });
});

describe('vaultRows', () => {
  it('lists every handle of a session once, in the order the phone first sent it', () => {
    const records = session('pay-invoice-on.jsonl') as Array<{ kind: string; received?: string }>;
    const sent = records.filter((r) => r.kind === 'request').flatMap((r) => (JSON.parse(r.received ?? '{}').handles as Array<{ handle: string }>).map((h) => h.handle));
    const rows = vaultRows(records);
    expect(rows.map((r) => r.tag)).toEqual([...new Set(sent)]);
    expect(rows.find((r) => r.tag === '<IBAN_2>')).toEqual({ tag: '<IBAN_2>', type: 'IBAN', source: 'screen text' });
  });

  it('marks the values read from the invoice photo as from the photo', () => {
    const rows = vaultRows([requestRecord(sample('chat-invoice-photo.json'))]);
    expect(rows.find((r) => r.tag === '<IBAN_2>')?.source).toBe('photo');
    expect(rows.find((r) => r.tag === '<IBAN_1>')?.source).toBe('screen text');
  });
});

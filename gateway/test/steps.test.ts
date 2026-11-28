import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { appName, approvedOnPhone, layoutScreen, nodeLabel, screenBounds, shownText, switchState } from '../public/steps.js';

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

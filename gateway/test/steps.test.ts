import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { nodeLabel, shownText, splitNotes } from '../public/steps.js';

// Screens cut from real emulator runs (Blindfold on): the home screen, the chat list and the bank's empty form.
function sample(name: string): Array<Record<string, unknown>> {
  return JSON.parse(readFileSync(resolve(import.meta.dirname, 'samples', name), 'utf8'));
}

function node(nodes: Array<Record<string, unknown>>, id: number): Record<string, unknown> {
  const found = nodes.find((n) => n.id === id);
  if (!found) throw new Error(`no node ${id}`);
  return found;
}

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

  it('does not borrow a label from a parent that holds many texts', () => {
    const launcher = sample('launcher-screen.json');
    expect(nodeLabel(launcher, node(launcher, 4))).toBe('Column');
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

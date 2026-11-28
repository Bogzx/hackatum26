// What the user asked for and the controls the agent needs stay readable; values stay masked. Found by the
// coverage run on stock apps (tasks masked to "make the screen <TEXT_1>", keypads masked to <NUM_n>).
import { describe, expect, it } from 'vitest';
import { defaultWords, maskScreen, maskTask, maskText } from '../src/masker';
import { RawNode, RawScreen } from '../src/result';
import { Origin, Vault } from '../src/vault';

const words = defaultWords();
const origin: Origin = { app: 'org.example.chat', node: 3, fieldKind: 'unknown' };
const task = (t: string) => maskTask(t, new Vault(), words);

function keypad(labels: string[]): RawScreen {
  const nodes: RawNode[] = [{ id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 360, 720], flags: [], parent: -1 }];
  labels.forEach((l, i) => nodes.push({ id: i + 1, role: 'Button', text: l, hint: '', bounds: [0, 40 * i, 90, 40 * i + 40], flags: ['clickable'], parent: 0 }));
  return { kind: 'ok', app: 'org.example.calculator', nodes };
}

describe('the goal and the controls stay readable', () => {
  it('the task keeps its goal words, so the planner knows what was asked', () => {
    expect(task('make the screen brighter')).toBe('make the screen brighter');
    expect(task('open the Documents folder on the phone')).toBe('open the Documents folder on the phone');
    expect(task('show my albums and recent searches')).toBe('show my albums and recent searches');
  });

  it('small numbers in the task stay readable, so a sum or a setting can be done', () => {
    expect(task('what is 12 times 7?')).toBe('what is 12 times 7?');
    expect(task('set the brightness to 80')).toBe('set the brightness to 80');
  });

  it('keypad keys stay readable: digits and operator words on buttons are not personal data', () => {
    const labels = ['1', '7', '0', 'minus', 'times', 'divide', 'equals'];
    const out = maskScreen(keypad(labels), new Vault(), words);
    expect(out.nodes.slice(1).map((n) => n.text)).toEqual(labels);
  });
});

describe('values stay masked', () => {
  it('numbers that can be values stay masked: amounts and long numbers in the task, numbers inside a message', () => {
    expect(task('send 850 to the landlord')).not.toContain('850');
    expect(task('what is 1234 times 7?')).not.toContain('1234');
    expect(task('the code is 4.5')).not.toContain('4.5');
    expect(maskText('I live in flat 12 now', new Vault(), words, origin)).not.toContain('12');
    const out = maskScreen(keypad(['12 Main St', '+49 151']), new Vault(), words);
    expect(out.nodes[1].text).not.toContain('12');
    expect(out.nodes[2].text).not.toContain('151');
  });

  it('surnames that look like an inflected word stay masked (the name filter covers the inflections)', () => {
    for (const name of ['Turner', 'Fisher']) {
      expect(maskText('please call ' + name + ' today', new Vault(), words, origin)).not.toContain(name);
    }
  });
});

function screen(nodes: [string, string, string, string[]][]): RawScreen {
  const out: RawNode[] = [{ id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 360, 720], flags: [], parent: -1 }];
  nodes.forEach(([role, text, hint, flags], i) =>
    out.push({ id: i + 1, role, text, hint, bounds: [0, 40 * i, 360, 40 * i + 40], flags, parent: 0 }));
  return { kind: 'ok', app: 'org.example.shop', nodes: out };
}

describe('small numbers on screen', () => {
  it('a quantity, a badge or a count stays readable, so the agent can check what its taps did', () => {
    const out = maskScreen(screen([
      ['Text', '3', '', []],
      ['Text', '3 items · 4.20 EUR', '', []],
      ['Text', '2 × Milk', '', []],
      ['Search', '', 'Search 12 contacts', ['clickable', 'editable']],
      ['Text', 'Ready in 5 minutes', '', []],
    ]), new Vault(), words);
    expect(out.nodes.slice(1).map((n) => n.text + n.hint)).toEqual([
      '3', '3 items · <AMOUNT_1>', '2 × Milk', 'Search 12 contacts', 'Ready in 5 minutes',
    ]);
  });

  it('a small number that can be part of a value stays masked: house numbers, times, ages, typed digits', () => {
    const out = maskScreen(screen([
      ['Text', 'Lindenstraße 12, 80331 München', '', []],
      ['Text', 'see you at the hall at 7.', '', []],
      ['Text', 'I am 34 years old', '', []],
      ['Text', 'flat 12 now', '', []],
      ['TextInput', '7', 'Code', ['clickable', 'editable']],
      ['Text', '27 Orchard Way', '', []],
    ]), new Vault(), words);
    for (const [i, digits] of [[1, '12'], [2, '7'], [3, '34'], [4, '12'], [5, '7'], [6, '27']] as [number, string][]) {
      expect(out.nodes[i].text).not.toContain(digits);
    }
  });
});

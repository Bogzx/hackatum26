// The clock-time split of the leak count: since the floor keeps clock times readable (core, owner 2026-11-28), a
// DATE value's clock time showing is reported apart from a date showing. Totals stay as before.
import { describe, expect, it } from 'vitest';
import { REALDEV_DIR } from '../src/realdev/sets';
import { loadTestSet } from '../src/testset/load';
import { clockFree } from '../src/testset/clock';
import { scoreNodes } from '../src/testset/score';
import type { TestNode } from '../src/testset/types';

const frozen = loadTestSet();
const realdev = loadTestSet(REALDEV_DIR);
const node = (nodes: TestNode[], id: string): TestNode => nodes.find((n) => n.id === id)!;
const nothingHidden = (n: TestNode): boolean[] => new Array<boolean>(n.text.length).fill(false);

describe('leaks of clock times are counted apart from dates', () => {
  it('counts a readable clock time in the total and in the clock-time split', () => {
    const s = scoreNodes([node(frozen.nodes, 'chat-list-a:7')], nothingHidden); // "09:41"
    expect(s.leaked).toBe(1);
    expect(s.clockFree).toEqual({ of: 0, leaked: 0 });
    expect(s.leaks.map((l) => l.clockOnly)).toEqual([true]);
  });

  it('keeps a readable date out of the clock-time split', () => {
    const s = scoreNodes([node(frozen.nodes, 'bank-home-a:22')], nothingHidden); // "12 Mar"
    expect(s.leaked).toBe(1);
    expect(s.clockFree).toEqual({ of: 1, leaked: 1 });
    expect(s.leaks.map((l) => l.clockOnly)).toEqual([false]);
  });

  it('counts a date-time whose date is hidden and whose time shows as a clock-time leak only', () => {
    const n = node(realdev.nodes, 'chat-thread-2:7'); // "18.11. 17:15", one DATE value
    const dateHidden = (m: TestNode): boolean[] => [...m.text].map((_, k) => k < '18.11.'.length);
    const s = scoreNodes([n], dateHidden);
    expect(s.leaked).toBe(1);
    expect(s.clockFree).toEqual({ of: 1, leaked: 0 });
    expect(s.leaks.map((l) => l.clockOnly)).toEqual([true]);
  });

  it('counts a date-time with its date showing outside the split', () => {
    const s = scoreNodes([node(realdev.nodes, 'chat-thread-2:7')], nothingHidden);
    expect(s.clockFree).toEqual({ of: 1, leaked: 1 });
    expect(s.leaks.map((l) => l.clockOnly)).toEqual([false]);
  });
});

// Core's clock rule (what the floor leaves readable) with relabel.py's glue (ml/model/py/relabel.py), so the gate's two
// columns agree with ml-model's scoreboard.
describe('the clock-time cut follows core and relabel.py', () => {
  const cut = (text: string): string[] => clockFree(text, 0, text.length).map(([a, b]) => text.slice(a, b));
  it.each([
    ['13:38', []],
    ['2:30 PM', []],
    ['Today 13:38', []],
    ['19.07.2026 12:01', ['19.07.2026']],
    ['21.11. um 09:40', ['21.11.']],
    ['2021年12月31日 02:08', ['2021年12月31日']],
    ['03 Dec 23:58', ['03 Dec']],
    ['12 Mar', ['12 Mar']],
    ['24:00', ['24:00']],
    ['29:15', ['29:15']],
    ['10:00-12:00', ['12:00']],
    ['12:30:5', ['12:30:5']],
    ['12:30:45:10', ['12:30:45:10']],
  ])('%s keeps %j', (text, kept) => {
    expect(cut(text)).toEqual(kept);
  });
});

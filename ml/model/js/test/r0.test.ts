import { describe, expect, it } from 'vitest';
import { defaultWords } from '../../../../core/src/masker';
import { RawNode, RawScreen } from '../../../../core/src/result';
import { r0Screen } from '../src/r0';

const words = defaultWords();
const names = new Set<string>(['hope', 'art']);

function n(id: number, role: string, text: string, parent: number, flags: string[] = [], bounds: number[] = []): RawNode {
  return { id: id, role: role, text: text, hint: '', bounds: bounds, flags: flags, parent: parent };
}

function masked(nodes: RawNode[], id: number): string[] {
  const screen: RawScreen = { kind: 'ok', app: 'test', nodes: nodes };
  const node = nodes.find((x: RawNode) => x.id === id) as RawNode;
  return (r0Screen(screen, words, names).get(id) ?? []).map((r: number[]) => node.text.substring(r[0], r[1]));
}

describe('R0 context rules', () => {
  it('hides a common word that is part of a partly masked name (rule 1)', () => {
    expect(masked([n(0, 'root', '', -1), n(1, 'Text', 'Call Art Thorne later', 0)], 1)).toEqual(['Art']);
  });

  it('hides every word typed into a name field (rule 2)', () => {
    const nodes = [n(0, 'root', '', -1, [], [0, 0, 360, 720]), n(1, 'Text', 'Recipient', 0, [], [16, 100, 344, 120]),
      n(2, 'TextInput', 'corner market', 0, ['editable'], [16, 124, 344, 164])];
    expect(masked(nodes, 2)).toEqual(['corner', 'market']);
  });

  it('hides a capitalised run after a cue word but not in a button (rule 3)', () => {
    const nodes = [n(0, 'root', '', -1), n(1, 'Text', 'sent to Corner Market today', 0),
      n(2, 'Button', 'Send to Corner Market', 0, ['clickable'])];
    expect(masked(nodes, 1)).toEqual(['Corner', 'Market']);
    expect(masked(nodes, 2)).toEqual([]);
  });

  it('hides a title whose sibling rows hold masked names (rule 4), and not one whose siblings are chrome', () => {
    const rows = [n(0, 'root', '', -1), n(1, 'List', '', 0),
      n(2, 'Row', '', 1), n(3, 'Text', 'Ivy Thorne', 2),
      n(4, 'Row', '', 1), n(5, 'Text', 'Bob Quill', 4),
      n(6, 'Row', '', 1), n(7, 'Text', 'Corner Market', 6)];
    expect(masked(rows, 7)).toEqual(['Corner', 'Market']);
    const chrome = [n(0, 'root', '', -1), n(1, 'List', '', 0),
      n(2, 'Row', '', 1), n(3, 'Text', 'Display', 2),
      n(4, 'Row', '', 1), n(5, 'Text', 'Sound', 4),
      n(6, 'Row', '', 1), n(7, 'Text', 'Corner Market', 6)];
    expect(masked(chrome, 7)).toEqual([]);
  });

  it('hides a listed given name inside a sentence but not at its start (rule 5)', () => {
    const nodes = [n(0, 'root', '', -1), n(1, 'Text', 'ask Hope now', 0), n(2, 'Text', 'Hope you are well', 0)];
    expect(masked(nodes, 1)).toEqual(['Hope']);
    expect(masked(nodes, 2)).toEqual([]);
  });
});

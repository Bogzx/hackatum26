import { describe, expect, it } from 'vitest';
import { defaultWords } from '../../../../core/src/masker';
import { candidateSet } from '../../../../core/src/pii-encode';
import { RawNode, RawScreen } from '../../../../core/src/result';
import { BLANK, encodeBlind } from '../src/e6-encode';
import { goldenScreensV3 } from '../src/golden';

const words = defaultWords();

function node(id: number, text: string, role = 'Text', parent = 0, hint = ''): RawNode {
  return {
    id: id, role: role, text: text, hint: hint, bounds: [0, id * 40, 300, id * 40 + 30],
    flags: role === 'TextInput' ? ['editable'] : [], parent: parent,
  };
}

// The six places the candidate's word can also appear: nowhere else, as the screen title, twice in its own node,
// in a neighbour, in an input's hint (its field label) and in a container's title.
function screen(mode: string, w: string): RawScreen {
  let nodes: RawNode[] = [node(0, '', 'root', -1), node(1, 'Details'), node(2, w)];
  if (mode === 'gist') {
    nodes = [node(0, '', 'root', -1), node(2, w)];
  } else if (mode === 'repeat') {
    nodes[2].text = w + ' ' + w;
  } else if (mode === 'neighbour') {
    nodes.push(node(3, w));
  } else if (mode === 'hint') {
    nodes[2] = node(2, w, 'TextInput', 0, w);
  } else if (mode === 'container') {
    nodes = [node(0, '', 'root', -1), node(1, w, 'Column'), node(2, w, 'Text', 1)];
  }
  return { kind: 'ok', app: 'test.synthetic', nodes: nodes };
}

function blindOf(mode: string, w: string): number[] {
  const set = candidateSet(screen(mode, w), words);
  const i = set.nodes.findIndex((n: number, j: number) => n === 2 && set.candidates[j].start === 0);
  expect(i).toBeGreaterThanOrEqual(0);
  const e = encodeBlind(set.candidates[i], words);
  expect(e.kind).toBe('ok');
  return e.kind === 'ok' ? e.blind : [];
}

describe('E6 word-blind view', () => {
  it('gives the context net the same input when the candidate is swapped for another word of the same shape, wherever else that word appears', () => {
    for (const mode of ['isolated', 'gist', 'repeat', 'neighbour', 'hint', 'container']) {
      for (const [a, b] of [['Save', 'Cancel'], ['Lake', 'Field'], ['save', 'cancel']]) {
        expect(blindOf(mode, a), mode + ' ' + a).toEqual(blindOf(mode, b));
      }
    }
  });

  it('still tells the context net that the word repeats on the screen', () => {
    expect(blindOf('neighbour', 'Save')).not.toEqual(blindOf('isolated', 'Save'));
  });

  it('changes only keys that hold the candidate word, so the rest of the screen reads as core encodes it', () => {
    let n = 0;
    for (const s of goldenScreensV3()) {
      for (const c of candidateSet(s, words).candidates) {
        const e = encodeBlind(c, words);
        expect(e.kind).toBe('ok');
        if (e.kind !== 'ok') {
          continue;
        }
        expect(e.blind[e.cpos]).toBe(BLANK);
        expect(e.blind.filter((x: number, i: number) => x !== e.ids[i]).length).toBeGreaterThanOrEqual(1);
        expect(e.blind.filter((x: number, i: number) => x === e.ids[i]).length).toBeGreaterThan(40);
        n++;
      }
    }
    expect(n).toBeGreaterThan(20);
  });
});

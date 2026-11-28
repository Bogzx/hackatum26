import { describe, expect, it } from 'vitest';
import { defaultWords, visible } from '../../../../core/src/masker';
import { candidateSet } from '../../../../core/src/pii-encode';
import { RawNode, RawScreen } from '../../../../core/src/result';
import { goldenScreensV3 } from '../src/golden';
import { encodeScreen, SCREEN_SEQ, SCREEN_VOCAB } from '../src/screen-encode';

const words = defaultWords();

function node(id: number, text: string, y: number): RawNode {
  return { id: id, role: 'Text', text: text, hint: '', bounds: [0, y, 720, y + 40], flags: [], parent: 0 };
}

// A long synthetic list: more tokens than one window holds.
function longScreen(rows: number): RawScreen {
  const nodes: RawNode[] = [{ id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 720, 1440], flags: [], parent: -1 }];
  nodes.push(node(1, 'Recent calls', 0));
  for (let i = 0; i < rows; i++) {
    nodes.push(node(2 + i, 'Outgoing call to the office, today at noon', 40 + 40 * i));
  }
  return { kind: 'ok', app: 'test', nodes: nodes };
}

describe('pii-screen-v1', () => {
  it('scores every word core would send to the detector at a position holding that word', () => {
    for (const s of goldenScreensV3().concat([longScreen(40)])) {
      const e = encodeScreen(s, words, SCREEN_VOCAB);
      const set = candidateSet(s, words);
      const n = Math.min(e.slots.length, set.candidates.length);
      expect(n).toBe(set.candidates.length);
      for (let i = 0; i < n; i++) {
        const slot = e.slots[i];
        expect(slot.node).toBe(set.nodes[i]);
        expect(slot.start).toBe(set.candidates[i].start);
        expect(e.keys[slot.window][slot.pos]).toBe('w:' + visible(set.candidates[i].text).toLowerCase());
      }
      for (const w of e.windows) {
        expect(w.length).toBe(SCREEN_SEQ);
      }
    }
  });

  it('never puts a word the floor masks into the model input, only its shape', () => {
    const secret = ['ivy', 'thorne', 'frank', 'stone', 'bell', 'kowalskiej', '李雷', '4242', 'de79'];
    for (const s of goldenScreensV3()) {
      const joined = encodeScreen(s, words, SCREEN_VOCAB).keys.map((k: string[]) => k.join(' ')).join(' ').toLowerCase();
      for (const x of secret) {
        expect(joined).not.toContain(x);
      }
    }
  });

  it('splits a screen longer than one window so that no candidate is scored at a window edge', () => {
    const e = encodeScreen(longScreen(40), words, SCREEN_VOCAB);
    expect(e.windows.length).toBeGreaterThan(1);
    const prefix = e.keys[0].indexOf('[SEP]') + 1;
    for (const slot of e.slots) {
      // Windows before the last are full, so their right edge is position SCREEN_SEQ - 1.
      const left = slot.window > 0 ? slot.pos - prefix : SCREEN_SEQ;
      const right = slot.window < e.windows.length - 1 ? SCREEN_SEQ - 1 - slot.pos : SCREEN_SEQ;
      expect(Math.min(left, right)).toBeGreaterThanOrEqual(20);
    }
  });
});

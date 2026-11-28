// pii-screen-v1: a whole screen -> windows of 128 int32 ids for the whole-screen tagger (design D2), plus where
// each candidate sits. One model call per window scores every candidate in it (a label per token), instead of
// one call per candidate (D1). Spec: ml/model/D2.md. Uses core's masked view (tokenize), hash and screen gist,
// so the model sees the screen exactly as the floor masks it. Written in the ArkTS-compatible subset.

import { classifyField, isInputNode } from '../../../../core/src/fieldkind';
import { CommonWords } from '../../../../core/src/masker';
import { hashId, screenGist, tokenize, Tok } from '../../../../core/src/pii-encode';
import { RawNode, RawScreen } from '../../../../core/src/result';

export const SCREEN_ENCODER_NAME = 'pii-screen-v1';
export const SCREEN_SEQ = 128;
export const SCREEN_VOCAB = 8192;

export const PAD = 0;
export const CLS = 1;
export const SEP = 2;
// A node marker whose structure is unknown: the trainer swaps headers for it (structure dropout).
export const NODE_ANY = 3;

const GIST_WORDS = 2;
const GIST_TYPES = 2;
const FLAGS: string[] = ['clickable', 'editable', 'checkable', 'scrollable'];
const FLAG_CODES = 'ceks';

// One candidate: the allow-listed word `start..end` (UTF-16) of node `node`, scored at ids[window][pos].
export interface CandidateSlot {
  node: number;
  start: number;
  end: number;
  window: number;
  pos: number;
}

export interface ScreenEncoding {
  kind: 'ok';
  windows: number[][]; // each exactly SCREEN_SEQ ids
  slots: CandidateSlot[]; // in node order, then text order: the order of core's candidateSet, without its cap
  keys: string[][]; // the keys behind windows (for the golden file and error analysis)
}

// The token of one node's text: word, shape, span type or mark. The candidate word is a plain `w:` token: the
// model's output at that position is its score.
function textKey(t: Tok): string {
  if (t.kind === 'w') {
    return 'w:' + t.value;
  }
  return t.kind + ':' + t.value;
}

// One header per node: role, own flags, a clickable parent, and the kind of field for inputs.
export function headerKey(n: RawNode, parent: RawNode | undefined, raw: RawScreen): string {
  let f = '';
  for (let i = 0; i < FLAGS.length; i++) {
    if (n.flags.indexOf(FLAGS[i]) >= 0) {
      f += FLAG_CODES.charAt(i);
    }
  }
  const pc = parent !== undefined && parent.flags.indexOf('clickable') >= 0 ? '|p' : '';
  const k = isInputNode(n) ? '|k:' + classifyField(n, raw) : '';
  return 'h:' + n.role.toLowerCase() + '|' + f + pc + k;
}

interface BodyTok {
  key: string;
  slot: number; // index into slots, -1 when the token is not a candidate
}

function gistKeys(raw: RawScreen, words: CommonWords): string[] {
  const out: string[] = ['[CLS]'];
  const g = screenGist(raw);
  let n = 0;
  for (const t of tokenize(g.title, words)) {
    if (t.kind === 'w' && n < GIST_WORDS) {
      out.push('g:' + t.value);
      n++;
    }
  }
  for (let i = 0; i < g.types.length && i < GIST_TYPES; i++) {
    out.push('gy:' + g.types[i]);
  }
  out.push('[SEP]');
  return out;
}

export function idOf(k: string, vocab: number): number {
  if (k === '[PAD]') {
    return PAD;
  }
  if (k === '[CLS]') {
    return CLS;
  }
  if (k === '[SEP]') {
    return SEP;
  }
  return hashId(k, vocab);
}

export function encodeScreen(raw: RawScreen, words: CommonWords, vocab: number): ScreenEncoding {
  const byId = new Map<number, RawNode>();
  for (const n of raw.nodes) {
    byId.set(n.id, n);
  }
  const body: BodyTok[] = [];
  const slots: CandidateSlot[] = [];
  for (const n of raw.nodes) {
    if (n.text.trim().length === 0 || n.flags.indexOf('password') >= 0) {
      continue;
    }
    body.push({ key: headerKey(n, byId.get(n.parent), raw), slot: -1 });
    for (const t of tokenize(n.text, words)) {
      let slot = -1;
      if (t.kind === 'w') {
        slot = slots.length;
        slots.push({ node: n.id, start: t.start, end: t.end, window: -1, pos: -1 });
      }
      body.push({ key: textKey(t), slot: slot });
    }
  }
  const prefix = gistKeys(raw, words);
  const room = SCREEN_SEQ - prefix.length;
  // Windows of `room` body tokens, half overlapping when the screen is longer than one window. A candidate is
  // scored in the window where it is farthest from an edge, so it always sees context on both sides.
  const starts: number[] = [0];
  const stride = Math.floor(room / 2);
  while (starts[starts.length - 1] + room < body.length) {
    starts.push(starts[starts.length - 1] + stride);
  }
  const windows: number[][] = [];
  const keys: string[][] = [];
  const best: number[] = slots.map((): number => -1);
  for (let w = 0; w < starts.length; w++) {
    const ks: string[] = prefix.slice();
    const from = starts[w];
    const to = Math.min(body.length, from + room);
    for (let i = from; i < to; i++) {
      const b = body[i];
      if (b.slot >= 0) {
        const left = from === 0 ? SCREEN_SEQ : i - from;
        const right = to === body.length ? SCREEN_SEQ : to - 1 - i;
        const margin = Math.min(left, right);
        if (margin > best[b.slot]) {
          best[b.slot] = margin;
          slots[b.slot].window = w;
          slots[b.slot].pos = ks.length;
        }
      }
      ks.push(b.key);
    }
    while (ks.length < SCREEN_SEQ) {
      ks.push('[PAD]');
    }
    keys.push(ks);
    windows.push(ks.map((k: string): number => idOf(k, vocab)));
  }
  return { kind: 'ok', windows: windows, slots: slots, keys: keys };
}

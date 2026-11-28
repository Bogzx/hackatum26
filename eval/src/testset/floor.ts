// The floor: today's rule + word-list masker (core's maskScreen) run on a test-set screen, turned into the
// characters of each node's text it hides. The masked text is the raw text with some pieces replaced by handles,
// so each handle is placed back over the piece whose vault value it stands for.
import { defaultWords, maskScreen } from '../../../core/src/masker';
import type { RawScreen } from '../../../core/src/result';
import { handleEndAt } from '../../../core/src/validate';
import { Vault } from '../../../core/src/vault';

export type Aligned = { kind: 'ok'; hidden: boolean[] } | { kind: 'misaligned'; at: number };

// Per node id: which UTF-16 positions of its text the floor hides.
export function floorHidden(raw: RawScreen): Map<number, Aligned> {
  const vault = new Vault();
  const masked = maskScreen(raw, vault, defaultWords());
  const out = new Map<number, Aligned>();
  for (let i = 0; i < raw.nodes.length; i++) {
    const value = (handle: string): string => {
      const hit = vault.lookup(handle);
      return hit.kind === 'ok' ? hit.entry.value : '';
    };
    out.set(raw.nodes[i].id, alignMasked(raw.nodes[i].text, masked.nodes[i].text, value));
  }
  return out;
}

interface Piece {
  handle: string; // '' for literal text
  text: string;
}

function pieces(masked: string): Piece[] {
  const out: Piece[] = [];
  let lit = '';
  let i = 0;
  while (i < masked.length) {
    const end = handleEndAt(masked, i);
    if (end > i) {
      if (lit.length > 0) out.push({ handle: '', text: lit });
      lit = '';
      out.push({ handle: masked.slice(i, end), text: '' });
      i = end;
    } else {
      lit += masked.charAt(i);
      i++;
    }
  }
  if (lit.length > 0) out.push({ handle: '', text: lit });
  return out;
}

// Spellings of one value compare equal ignoring case and separators, as the vault's keys do.
function norm(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}+]/gu, '');
}

// Which characters of `raw` the masked text hides. Literal text must match the raw text exactly; a handle covers
// the shortest piece that spells its vault value and is followed by the next literal.
export function alignMasked(raw: string, masked: string, value: (handle: string) => string): Aligned {
  const hidden: boolean[] = new Array<boolean>(raw.length).fill(false);
  const ps = pieces(masked);
  let pos = 0;
  for (let p = 0; p < ps.length; p++) {
    const piece = ps[p];
    if (piece.handle === '') {
      if (raw.slice(pos, pos + piece.text.length) !== piece.text) return { kind: 'misaligned', at: pos };
      pos += piece.text.length;
      continue;
    }
    const next = p + 1 < ps.length && ps[p + 1].handle === '' ? ps[p + 1].text : '';
    const last = p + 1 === ps.length;
    const want = norm(value(piece.handle));
    let end = -1;
    for (let k = pos + 1; k <= raw.length; k++) {
      const fits = last ? k === raw.length : raw.startsWith(next, k);
      if (fits && norm(raw.slice(pos, k)) === want) {
        end = k;
        break;
      }
    }
    if (end < 0) return { kind: 'misaligned', at: pos };
    for (let k = pos; k < end; k++) hidden[k] = true;
    pos = end;
  }
  if (pos !== raw.length) return { kind: 'misaligned', at: pos };
  return { kind: 'ok', hidden };
}

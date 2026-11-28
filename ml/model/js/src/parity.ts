// Train/serve parity of an ids file: it must hold exactly the ids the phone sends for these screens (core's
// candidateSet minus control labels, core's encodeCandidate, in order), and the ML reference encoder (encode.ts,
// pinned by the golden vectors) must give the same ids for every one of those candidates.
import { CommonWords } from '../../../../core/src/masker';
import { candidateSet, controlLabels, encodeCandidate } from '../../../../core/src/pii-encode';
import { RawScreen } from '../../../../core/src/result';
import { encodeCandidate as referenceEncode, PiiCandidateV2, SEQ_LEN } from './encode';

export type Parity =
  | { kind: 'ok'; candidates: number }
  | { kind: 'phone_differs'; candidates: number; idsCandidates: number; firstAt: number }
  | { kind: 'reference_differs'; candidates: number; differing: number };

export function checkParity(screens: RawScreen[], ids: Int32Array, words: CommonWords, vocab: number): Parity {
  const want: number[] = [];
  let candidates = 0;
  let differing = 0;
  for (const raw of screens) {
    const set = candidateSet(raw, words);
    const labels = controlLabels(raw);
    for (let i = 0; i < set.candidates.length; i++) {
      if (labels.has(set.nodes[i])) {
        continue;
      }
      const e = encodeCandidate(set.candidates[i], words, vocab);
      if (e.kind !== 'ok') {
        continue;
      }
      candidates++;
      for (const id of e.ids) {
        want.push(id);
      }
      const r = referenceEncode(set.candidates[i] as PiiCandidateV2, words, vocab);
      if (r.kind !== 'ok' || r.ids.some((id: number, k: number) => id !== e.ids[k])) {
        differing++;
      }
    }
  }
  let firstAt = -1;
  for (let k = 0; k < Math.max(want.length, ids.length) && firstAt < 0; k++) {
    if (want[k] !== ids[k]) {
      firstAt = Math.floor(k / SEQ_LEN);
    }
  }
  if (firstAt >= 0) {
    return { kind: 'phone_differs', candidates: candidates, idsCandidates: ids.length / SEQ_LEN, firstAt: firstAt };
  }
  if (differing > 0) {
    return { kind: 'reference_differs', candidates: candidates, differing: differing };
  }
  return { kind: 'ok', candidates: candidates };
}

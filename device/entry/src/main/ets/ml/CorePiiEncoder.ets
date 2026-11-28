import { CommonWords, encodeCandidate, EncodeResult, ENCODER_NAME, PiiCandidate, SEQ_LEN } from 'blindfold_core';
import { CandidateEncoder } from './PiiModel';

// Core's pii-encode (core/src/pii-encode.ts, its ENCODER_NAME) over the agent's common-word list.
export class CorePiiEncoder implements CandidateEncoder {
  readonly name: string = ENCODER_NAME;
  readonly seqLen: number = SEQ_LEN;
  private words: CommonWords;

  constructor(words: CommonWords) {
    this.words = words;
  }

  encode(candidate: PiiCandidate, vocab: number): EncodeResult {
    return encodeCandidate(candidate, this.words, vocab);
  }
}

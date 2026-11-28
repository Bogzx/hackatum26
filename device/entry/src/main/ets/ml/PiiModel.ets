import { PiiCandidate } from 'blindfold_core';

// The contract between the phone and a PII model file (.agents report "Model interface proposal v1"): one input
// of int32 [1, seqLen] token ids, one output of float32 [1, 2] = softmax(not personal, personal).

// Turns one candidate into token ids (core's pii-encode). `name` must equal the manifest's `encoder`, so a model
// trained on other ids is refused instead of scoring garbage.
export interface CandidateEncoder {
  readonly name: string;
  readonly seqLen: number;
  encode(candidate: PiiCandidate, vocab: number): CandidateIds;
}

export interface CandidateIdsOk {
  kind: 'ok';
  ids: number[]; // exactly seqLen, PAD = 0
}

// The candidate's `start` is not a word of its node text: core's bug, scored as "not personal".
export interface CandidateNoWord {
  kind: 'no_word';
  message: string;
}

export type CandidateIds = CandidateIdsOk | CandidateNoWord;

// pii.json next to pii.ms.
export interface PiiManifest {
  encoder: string;
  seqLen: number;
  vocab: number;
  threshold: number; // personal = score >= threshold
  version: string;
}

export interface ManifestOk {
  kind: 'ok';
  manifest: PiiManifest;
}

export interface ManifestInvalid {
  kind: 'invalid';
  message: string;
}

export type ManifestResult = ManifestOk | ManifestInvalid;

export function parsePiiManifest(text: string): ManifestResult {
  let raw: Record<string, Object> | null = null;
  try {
    raw = JSON.parse(text) as Record<string, Object> | null;
  } catch (e) {
    return { kind: 'invalid', message: 'pii.json is not JSON' };
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { kind: 'invalid', message: 'pii.json is not an object' };
  }
  const encoder = raw['encoder'];
  const seqLen = raw['seqLen'];
  const vocab = raw['vocab'];
  const threshold = raw['threshold'];
  const version = raw['version'];
  if (typeof encoder !== 'string' || encoder === '') {
    return { kind: 'invalid', message: 'pii.json: encoder must be a name' };
  }
  if (typeof seqLen !== 'number' || !Number.isInteger(seqLen) || seqLen <= 0) {
    return { kind: 'invalid', message: 'pii.json: seqLen must be a positive integer' };
  }
  if (typeof vocab !== 'number' || !Number.isInteger(vocab) || vocab <= 4) {
    return { kind: 'invalid', message: 'pii.json: vocab must be an integer above the 4 reserved ids' };
  }
  if (typeof threshold !== 'number' || !(threshold >= 0 && threshold <= 1)) {
    return { kind: 'invalid', message: 'pii.json: threshold must be in [0, 1]' };
  }
  if (typeof version !== 'string') {
    return { kind: 'invalid', message: 'pii.json: version must be a string' };
  }
  const m: PiiManifest = {
    encoder: encoder as string,
    seqLen: seqLen as number,
    vocab: vocab as number,
    threshold: threshold as number,
    version: version as string,
  };
  return { kind: 'ok', manifest: m };
}

export interface ModelFileFound {
  kind: 'ok';
  bytes: ArrayBuffer;
}

export interface ModelFileMissing {
  kind: 'missing';
  message: string;
}

export type ModelFileResult = ModelFileFound | ModelFileMissing;

// Where the model and its manifest are read from (the HAP's rawfile folder on the phone).
export interface ModelFiles {
  read(name: string): Promise<ModelFileResult>;
}

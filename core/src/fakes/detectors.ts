// Fakes for the detector ports: PII detector, image text reader, owner secrets.

import { ImageNode, ImageText, OwnerSecrets, PiiCandidate, PiiDetector } from '../ports';
import {
  DetectorFailed,
  DetectorUnavailable,
  ImageTextDenied,
  ImageTextLine,
  ImageTextRead,
  ImageTextResult,
  OwnerSecret,
  OwnerSecretsLoaded,
  OwnerSecretsResult,
  PiiDetected,
  PiiResult,
  PiiVerdict,
} from '../result';

// Calls 'personal' every candidate whose text is in `personal` (score 1), the rest not (score 0).
// fail(kind) makes every later call return that failure.
export class FakePiiDetector implements PiiDetector {
  readonly seen: PiiCandidate[][] = [];
  private personal: Set<string>;
  private failure: string = '';

  constructor(personal: string[]) {
    this.personal = new Set<string>(personal);
  }

  fail(kind: 'unavailable' | 'failed'): void {
    this.failure = kind;
  }

  async detect(candidates: PiiCandidate[]): Promise<PiiResult> {
    this.seen.push(candidates.slice());
    if (this.failure === 'unavailable') {
      const r: DetectorUnavailable = { kind: 'unavailable', message: 'fake detector unavailable' };
      return r;
    }
    if (this.failure === 'failed') {
      const r: DetectorFailed = { kind: 'failed', message: 'fake detector failed' };
      return r;
    }
    const verdicts: PiiVerdict[] = [];
    for (const c of candidates) {
      const hit = this.personal.has(c.text);
      const v: PiiVerdict = { id: c.id, personal: hit, score: hit ? 1 : 0 };
      verdicts.push(v);
    }
    const r: PiiDetected = { kind: 'ok', verdicts: verdicts };
    return r;
  }
}

// Returns the lines set for an image node id; a node without lines is 'unavailable'. fail(kind) fails every call.
export class FakeImageText implements ImageText {
  readonly asked: ImageNode[] = [];
  private lines: Map<number, ImageTextLine[]>;
  private refusal: string = '';

  constructor(lines: Map<number, ImageTextLine[]>) {
    this.lines = lines;
  }

  fail(kind: 'denied' | 'failed'): void {
    this.refusal = kind;
  }

  async read(node: ImageNode): Promise<ImageTextResult> {
    this.asked.push(node);
    if (this.refusal === 'denied') {
      const r: ImageTextDenied = { kind: 'denied', message: 'fake capture denied' };
      return r;
    }
    if (this.refusal === 'failed') {
      const r: DetectorFailed = { kind: 'failed', message: 'fake reader failed' };
      return r;
    }
    const found = this.lines.get(node.id);
    if (found === undefined) {
      const r: DetectorUnavailable = { kind: 'unavailable', message: 'no text for image ' + node.id };
      return r;
    }
    const r: ImageTextRead = { kind: 'ok', lines: found.slice() };
    return r;
  }
}

export class FakeOwnerSecrets implements OwnerSecrets {
  private secrets: OwnerSecret[];
  private failure: boolean = false;

  constructor(secrets: OwnerSecret[]) {
    this.secrets = secrets;
  }

  fail(): void {
    this.failure = true;
  }

  async load(): Promise<OwnerSecretsResult> {
    if (this.failure) {
      const r: DetectorFailed = { kind: 'failed', message: 'fake secrets failed' };
      return r;
    }
    const r: OwnerSecretsLoaded = { kind: 'ok', secrets: this.secrets.slice() };
    return r;
  }
}

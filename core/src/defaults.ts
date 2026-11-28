// The adapters a runtime wires while it has no real one: they change nothing. NoPiiDetector finds nothing
// personal (the rules alone decide), NoImageText reads no image, NoOwnerSecrets has no saved values.

import { ImageNode, ImageText, OwnerSecrets, PiiCandidate, PiiDetector } from './ports';
import {
  DetectorUnavailable,
  ImageTextResult,
  OwnerSecretsLoaded,
  OwnerSecretsResult,
  PiiDetected,
  PiiResult,
  PiiVerdict,
} from './result';

export class NoPiiDetector implements PiiDetector {
  async detect(candidates: PiiCandidate[]): Promise<PiiResult> {
    const verdicts: PiiVerdict[] = [];
    for (const c of candidates) {
      const v: PiiVerdict = { id: c.id, personal: false, score: 0 };
      verdicts.push(v);
    }
    const r: PiiDetected = { kind: 'ok', verdicts: verdicts };
    return r;
  }
}

export class NoImageText implements ImageText {
  async read(node: ImageNode): Promise<ImageTextResult> {
    const r: DetectorUnavailable = { kind: 'unavailable', message: 'no text reader for image ' + node.id };
    return r;
  }
}

export class NoOwnerSecrets implements OwnerSecrets {
  async load(): Promise<OwnerSecretsResult> {
    const r: OwnerSecretsLoaded = { kind: 'ok', secrets: [] };
    return r;
  }
}

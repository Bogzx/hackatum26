import { mindSporeLite } from '@kit.MindSporeLiteKit';
import { util } from '@kit.ArkTS';
import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  DetectorFailed,
  MAX_CANDIDATES,
  DetectorUnavailable,
  PiiCandidate,
  PiiDetected,
  PiiDetector,
  PiiResult,
  PiiVerdict,
} from 'blindfold_core';
import { CandidateEncoder, ModelFiles, parsePiiManifest, PiiManifest } from './PiiModel';

const DOMAIN = 0xB1F0;
const TAG = 'BFML';
export const MODEL_FILE = 'pii.ms';
export const MANIFEST_FILE = 'pii.json';
const THREADS = 2;

interface Loaded {
  kind: 'ok';
  model: mindSporeLite.Model;
  input: mindSporeLite.MSTensor;
  ids: Int32Array; // the one input buffer, overwritten for every candidate
  manifest: PiiManifest;
}

type LoadResult = Loaded | DetectorUnavailable;

function unavailable(message: string): DetectorUnavailable {
  return { kind: 'unavailable', message: message };
}

// Scores free-text candidates with a MindSpore Lite model inside the accessibility extension. The model is loaded
// on the first detect() and kept; a missing or mismatched model makes every call 'unavailable' (rules only).
// One input buffer is reused, so calls must not overlap (the agent loop makes one at a time).
export class MsLitePiiDetector implements PiiDetector {
  private files: ModelFiles;
  private encoder: CandidateEncoder;
  private maxCandidates: number;
  private loading: Promise<LoadResult> | undefined = undefined;

  // Past maxCandidates (core's per-screen cap) a candidate gets "not personal": the rules' decision stays.
  constructor(files: ModelFiles, encoder: CandidateEncoder, maxCandidates: number = MAX_CANDIDATES) {
    this.files = files;
    this.encoder = encoder;
    this.maxCandidates = maxCandidates;
  }

  async detect(candidates: PiiCandidate[]): Promise<PiiResult> {
    if (this.loading === undefined) {
      this.loading = this.load().then((r: LoadResult) => {
        if (r.kind !== 'ok') {
          hilog.warn(DOMAIN, TAG, 'pii model unavailable, rules only: %{public}s', (r as DetectorUnavailable).message);
        }
        return r;
      });
    }
    const loaded = await this.loading;
    if (loaded.kind !== 'ok') {
      return loaded;
    }
    return this.score(loaded as Loaded, candidates);
  }

  private async score(m: Loaded, candidates: PiiCandidate[]): Promise<PiiResult> {
    const start = Date.now();
    const verdicts: PiiVerdict[] = [];
    let noWord = 0;
    let personal = 0;
    let encodeMs = 0;
    try {
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (i >= this.maxCandidates) {
          verdicts.push({ id: c.id, personal: false, score: 0 });
          continue;
        }
        const t = Date.now();
        const enc = this.encoder.encode(c, m.manifest.vocab);
        encodeMs += Date.now() - t;
        if (enc.kind !== 'ok' || enc.ids.length !== m.ids.length) {
          noWord++;
          verdicts.push({ id: c.id, personal: false, score: 0 });
          continue;
        }
        m.ids.set(enc.ids);
        const score = await this.predict(m);
        const isPersonal = score >= m.manifest.threshold;
        personal += isPersonal ? 1 : 0;
        verdicts.push({ id: c.id, personal: isPersonal, score: score });
      }
    } catch (e) {
      const r: DetectorFailed = { kind: 'failed', message: `model run failed: ${JSON.stringify(e)}` };
      return r;
    }
    hilog.info(DOMAIN, TAG,
      'scored %{public}d of %{public}d candidates (%{public}d not encodable), %{public}d personal, ' +
      'in %{public}d ms (encode %{public}d ms)',
      Math.min(candidates.length, this.maxCandidates) - noWord, candidates.length, noWord, personal,
      Date.now() - start, encodeMs);
    const r: PiiDetected = { kind: 'ok', verdicts: verdicts };
    return r;
  }

  private async predict(m: Loaded): Promise<number> {
    m.input.setData(m.ids.buffer);
    const outs = await m.model.predict([m.input]);
    const p = new Float32Array(outs[0].getData());
    return p[1];
  }

  private async load(): Promise<LoadResult> {
    const mf = await this.files.read(MANIFEST_FILE);
    if (mf.kind !== 'ok') {
      return unavailable(mf.message);
    }
    const parsed = parsePiiManifest(new util.TextDecoder('utf-8').decodeToString(new Uint8Array(mf.bytes)));
    if (parsed.kind !== 'ok') {
      return unavailable(parsed.message);
    }
    const manifest = parsed.manifest;
    if (manifest.encoder !== this.encoder.name || manifest.seqLen !== this.encoder.seqLen) {
      return unavailable(`model expects encoder ${manifest.encoder}/${manifest.seqLen}, phone has ` +
        `${this.encoder.name}/${this.encoder.seqLen}`);
    }
    const file = await this.files.read(MODEL_FILE);
    if (file.kind !== 'ok') {
      return unavailable(file.message);
    }
    const t0 = Date.now();
    let model: mindSporeLite.Model;
    try {
      const ctx: mindSporeLite.Context = { target: ['cpu'], cpu: { threadNum: THREADS } };
      model = await mindSporeLite.loadModelFromBuffer(file.bytes, ctx);
    } catch (e) {
      return unavailable(`model did not load: ${JSON.stringify(e)}`);
    }
    const inputs = model.getInputs();
    if (inputs.length !== 1 || inputs[0].dtype !== mindSporeLite.DataType.NUMBER_TYPE_INT32 ||
      inputs[0].shape.length !== 2 || inputs[0].shape[0] !== 1 || inputs[0].shape[1] !== manifest.seqLen) {
      return unavailable(`model input is not int32 [1,${manifest.seqLen}]`);
    }
    const m: Loaded = {
      kind: 'ok', model: model, input: inputs[0], ids: new Int32Array(manifest.seqLen), manifest: manifest,
    };
    // A first run on padding checks the output shape and warms the runtime up.
    try {
      m.input.setData(m.ids.buffer);
      const outs = await model.predict([m.input]);
      if (outs.length !== 1 || outs[0].dtype !== mindSporeLite.DataType.NUMBER_TYPE_FLOAT32 ||
        outs[0].elementNum !== 2) {
        return unavailable('model output is not float32 [1,2]');
      }
    } catch (e) {
      return unavailable(`model did not run: ${JSON.stringify(e)}`);
    }
    hilog.info(DOMAIN, TAG, 'pii model %{public}s loaded in %{public}d ms', manifest.version, Date.now() - t0);
    return m;
  }
}

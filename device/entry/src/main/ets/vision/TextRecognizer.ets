import { common } from '@kit.AbilityKit';
import { mindSporeLite } from '@kit.MindSporeLiteKit';
import { util } from '@kit.ArkTS';
import { ctcDecode, Decoded } from './Ctc';
import { TextBox } from './DbBoxes';
import { errorText, LoadedModel, loadRawModel, ModelFailure, modelFailure } from './Models';
import { Norm, Rgba, sampleInto } from './Rgba';

// PP-OCRv6 tiny text recognizer (CTC) through MindSpore Lite: one text line per call. The model file is
// rawfile/vision/ppocr_rec.ms with its dictionary ppocr_rec_dict.txt (NOTICE next to them); its input is fixed at
// NHWC [1, 48, 640, 3] float32. A line is scaled to height 48 with its aspect kept (squeezed if wider than 640)
// and padded at the right.
export const REC_MODEL = 'vision/ppocr_rec.ms';
export const REC_DICT = 'vision/ppocr_rec_dict.txt';
const IN_H = 48;
const IN_W = 640;
const NORM = new Norm([0.5, 0.5, 0.5], [0.5, 0.5, 0.5]);

// Below this line confidence the recognizer is guessing (PaddleOCR's drop_score): stock Contacts' empty call log
// picture reads as "3" at 0.12, printed lines read at 0.97-0.99. High confidence still proves nothing (a wrong read
// can score 0.997), so this only drops reads, it never vouches for one.
const MIN_CONFIDENCE = 0.5;

export interface Recognized {
  kind: 'ok';
  line: Decoded;
  ms: number;
}

// The box was read, but too unsure to count as text (an icon or a drawing the detector took for a line).
export interface Unreadable {
  kind: 'unreadable';
  confidence: number;
  ms: number;
}

export type RecognizeResult = Recognized | Unreadable | ModelFailure;

export class TextRecognizer {
  private ctx: common.Context;
  private model: mindSporeLite.Model | undefined = undefined;
  private inputs: mindSporeLite.MSTensor[] = [];
  private dict: string[] = [];
  private input: Float32Array = new Float32Array(IN_H * IN_W * 3);
  private loadError: ModelFailure | undefined = undefined;

  constructor(ctx: common.Context) {
    this.ctx = ctx;
  }

  private async load(): Promise<ModelFailure | undefined> {
    if (this.model !== undefined || this.loadError !== undefined) {
      return this.loadError;
    }
    try {
      const bytes = await this.ctx.resourceManager.getRawFileContent(REC_DICT);
      this.dict = util.TextDecoder.create('utf-8').decodeToString(bytes).split('\n');
    } catch (e) {
      this.loadError = modelFailure('unavailable', `no ${REC_DICT}: ${errorText(e as Object)}`);
      return this.loadError;
    }
    const r = await loadRawModel(this.ctx, REC_MODEL, [1, IN_H, IN_W, 3]);
    if (r.kind !== 'ok') {
      this.loadError = r as ModelFailure;
      return this.loadError;
    }
    this.model = (r as LoadedModel).model;
    this.inputs = (r as LoadedModel).inputs;
    return undefined;
  }

  // The text in `box` of `img` (box in img pixels).
  async read(img: Rgba, box: TextBox): Promise<RecognizeResult> {
    const notLoaded = await this.load();
    if (notLoaded !== undefined) {
      return notLoaded;
    }
    const model = this.model as mindSporeLite.Model;
    try {
      const t0 = Date.now();
      const bw = box.x2 - box.x1;
      const bh = box.y2 - box.y1;
      if (bw <= 0 || bh <= 0) {
        return modelFailure('failed', 'empty line box');
      }
      const dw = Math.max(1, Math.min(IN_W, Math.ceil(IN_H * bw / bh)));
      const input = this.input;
      input.fill(0);
      sampleInto(img, box.x1, box.y1, bw, bh, input, IN_W, dw, IN_H, NORM);
      this.inputs[0].setData(input.buffer);
      const out = await model.predict(this.inputs);
      const shape = out[0].shape;
      const probs = new Float32Array(out[0].getData());
      const classes = shape[shape.length - 1];
      const steps = probs.length / classes;
      if (classes !== this.dict.length + 2 || steps !== Math.floor(steps)) {
        return modelFailure('failed', `recognizer output [${shape.join(',')}] does not fit a dictionary of ` +
          `${this.dict.length}`);
      }
      const line = ctcDecode(probs, steps, classes, this.dict);
      if (line.confidence < MIN_CONFIDENCE) {
        const u: Unreadable = { kind: 'unreadable', confidence: line.confidence, ms: Date.now() - t0 };
        return u;
      }
      const r: Recognized = { kind: 'ok', line: line, ms: Date.now() - t0 };
      return r;
    } catch (e) {
      return modelFailure('failed', `recognize: ${errorText(e as Object)}`);
    }
  }
}

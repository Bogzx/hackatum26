import { common } from '@kit.AbilityKit';
import { mindSporeLite } from '@kit.MindSporeLiteKit';
import { errorText, LoadedModel, loadRawModel, ModelFailure, modelFailure } from './Models';
import { dbBoxes, TextBox } from './DbBoxes';
import { Norm, Rgba, sampleInto } from './Rgba';

// PP-OCRv4 mobile text detector (DB) through MindSpore Lite, inside the accessibility extension. The model file is
// rawfile/vision/ppocr_det.ms (NOTICE next to it); its input is fixed at NHWC [1, 736, 352, 3] float32. An image is
// scaled to fit that frame without changing its aspect ratio and padded at the right and bottom.
export const DET_MODEL = 'vision/ppocr_det.ms';
const IN_H = 736;
const IN_W = 352;
// PP-OCR det normalisation (ImageNet), in B, G, R channel order.
const NORM = new Norm([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]);

export interface Detected {
  kind: 'ok';
  boxes: TextBox[]; // in pixels of the image given to detect()
  prepMs: number;
  inferMs: number;
  postMs: number;
}

// unavailable: no model file, or a model with another input shape. failed: the runtime or the pixels failed.
export type DetectFailure = ModelFailure;

export type DetectResult = Detected | DetectFailure;

export class TextDetector {
  private ctx: common.Context;
  private model: mindSporeLite.Model | undefined = undefined;
  private inputs: mindSporeLite.MSTensor[] = [];
  // One input buffer for every call: a fresh 3 MB array per run is garbage the extension's heap has to absorb.
  private input: Float32Array = new Float32Array(IN_H * IN_W * 3);
  private loadError: DetectFailure | undefined = undefined;

  constructor(ctx: common.Context) {
    this.ctx = ctx;
  }

  private async load(): Promise<DetectFailure | undefined> {
    if (this.model === undefined && this.loadError === undefined) {
      const r = await loadRawModel(this.ctx, DET_MODEL, [1, IN_H, IN_W, 3]);
      if (r.kind === 'ok') {
        this.model = (r as LoadedModel).model;
        this.inputs = (r as LoadedModel).inputs;
      } else {
        this.loadError = r as ModelFailure;
      }
    }
    return this.loadError;
  }

  // Text boxes in `img`, in its pixels.
  async detect(img: Rgba): Promise<DetectResult> {
    const notLoaded = await this.load();
    if (notLoaded !== undefined) {
      return notLoaded;
    }
    const model = this.model as mindSporeLite.Model;
    try {
      const t0 = Date.now();
      const w0 = img.width;
      const h0 = img.height;
      const s = Math.min(IN_W / w0, IN_H / h0);
      const w = Math.max(1, Math.min(IN_W, Math.round(w0 * s)));
      const h = Math.max(1, Math.min(IN_H, Math.round(h0 * s)));
      const input = this.input;
      input.fill(0);
      sampleInto(img, 0, 0, w0, h0, input, IN_W, w, h, NORM);
      this.inputs[0].setData(input.buffer);
      const t1 = Date.now();
      const out = await model.predict(this.inputs);
      const prob = new Float32Array(out[0].getData());
      const t2 = Date.now();
      if (prob.length !== IN_H * IN_W) {
        return modelFailure('failed', `detector output has ${prob.length} values, expected ${IN_H * IN_W}`);
      }
      const boxes: TextBox[] = [];
      for (const b of dbBoxes(prob, IN_W, IN_H)) {
        if (b.x1 >= w || b.y1 >= h) {
          continue; // padding
        }
        boxes.push({
          x1: Math.max(0, Math.floor(b.x1 / s)),
          y1: Math.max(0, Math.floor(b.y1 / s)),
          x2: Math.min(w0, Math.ceil(Math.min(b.x2, w) / s)),
          y2: Math.min(h0, Math.ceil(Math.min(b.y2, h) / s)),
          score: b.score,
        });
      }
      const r: Detected = { kind: 'ok', boxes: boxes, prepMs: t1 - t0, inferMs: t2 - t1, postMs: Date.now() - t2 };
      return r;
    } catch (e) {
      return modelFailure('failed', `detect: ${errorText(e as Object)}`);
    }
  }
}

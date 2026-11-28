import { common } from '@kit.AbilityKit';
import { image } from '@kit.ImageKit';
import { mindSporeLite } from '@kit.MindSporeLiteKit';
import { dbBoxes, TextBox } from './DbBoxes';

// PP-OCRv4 mobile text detector (DB) through MindSpore Lite, inside the accessibility extension. The model file is
// rawfile/vision/ppocr_det.ms (NOTICE next to it); its input is fixed at NHWC [1, 736, 352, 3] float32. An image is
// scaled to fit that frame without changing its aspect ratio and padded at the right and bottom.
export const DET_MODEL = 'vision/ppocr_det.ms';
const IN_H = 736;
const IN_W = 352;
// PP-OCR det normalisation, applied in the B, G, R channel order the model was trained with.
const MEAN: number[] = [0.485, 0.456, 0.406];
const STD: number[] = [0.229, 0.224, 0.225];

export interface Detected {
  kind: 'ok';
  boxes: TextBox[]; // in pixels of the image given to detect()
  prepMs: number;
  inferMs: number;
  postMs: number;
}

// unavailable: no model file, or a model with another input shape. failed: the runtime or the pixels failed.
export interface DetectFailure {
  kind: 'unavailable' | 'failed';
  message: string;
}

export type DetectResult = Detected | DetectFailure;

function failure(kind: 'unavailable' | 'failed', message: string): DetectFailure {
  const f: DetectFailure = { kind: kind, message: message };
  return f;
}

function errorText(e: Object): string {
  const err = e as Error;
  return err.message !== undefined ? err.message : JSON.stringify(e);
}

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
    if (this.model !== undefined || this.loadError !== undefined) {
      return this.loadError;
    }
    let bytes: Uint8Array;
    try {
      bytes = await this.ctx.resourceManager.getRawFileContent(DET_MODEL);
    } catch (e) {
      this.loadError = failure('unavailable', `no ${DET_MODEL}: ${errorText(e as Object)}`);
      return this.loadError;
    }
    try {
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      const context: mindSporeLite.Context = { target: ['cpu'], cpu: { threadNum: 2 } };
      const model = await mindSporeLite.loadModelFromBuffer(buf, context);
      const inputs = model.getInputs();
      const shape = inputs.length === 1 ? inputs[0].shape.join(',') : '';
      if (shape !== `1,${IN_H},${IN_W},3` || inputs[0].dtype !== mindSporeLite.DataType.NUMBER_TYPE_FLOAT32) {
        this.loadError = failure('unavailable', `detector input is [${shape}], expected [1,${IN_H},${IN_W},3]`);
        return this.loadError;
      }
      this.model = model;
      this.inputs = inputs;
      return undefined;
    } catch (e) {
      this.loadError = failure('failed', `load: ${errorText(e as Object)}`);
      return this.loadError;
    }
  }

  // Text boxes in `pixels` (RGBA or BGRA). Scales `pixels` in place.
  async detect(pixels: image.PixelMap): Promise<DetectResult> {
    const notLoaded = await this.load();
    if (notLoaded !== undefined) {
      return notLoaded;
    }
    const model = this.model as mindSporeLite.Model;
    try {
      const t0 = Date.now();
      const info = await pixels.getImageInfo();
      const w0 = info.size.width;
      const h0 = info.size.height;
      const s = Math.min(IN_W / w0, IN_H / h0);
      await pixels.scale(s, s);
      const scaled = await pixels.getImageInfo();
      const w = Math.min(IN_W, scaled.size.width);
      const h = Math.min(IN_H, scaled.size.height);
      const stride = pixels.getBytesNumberPerRow();
      const rgba = new Uint8Array(stride * scaled.size.height);
      await pixels.readPixelsToBuffer(rgba.buffer);
      // B, G, R byte offsets within a pixel.
      const bgra = scaled.pixelFormat === image.PixelMapFormat.BGRA_8888;
      const ob = bgra ? 0 : 2;
      const og = 1;
      const or = bgra ? 2 : 0;
      const input = this.input;
      input.fill(0);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const p = y * stride + x * 4;
          const q = (y * IN_W + x) * 3;
          input[q] = (rgba[p + ob] / 255 - MEAN[0]) / STD[0];
          input[q + 1] = (rgba[p + og] / 255 - MEAN[1]) / STD[1];
          input[q + 2] = (rgba[p + or] / 255 - MEAN[2]) / STD[2];
        }
      }
      this.inputs[0].setData(input.buffer);
      const t1 = Date.now();
      const out = await model.predict(this.inputs);
      const prob = new Float32Array(out[0].getData());
      const t2 = Date.now();
      if (prob.length !== IN_H * IN_W) {
        return failure('failed', `detector output has ${prob.length} values, expected ${IN_H * IN_W}`);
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
      return failure('failed', `detect: ${errorText(e as Object)}`);
    }
  }
}

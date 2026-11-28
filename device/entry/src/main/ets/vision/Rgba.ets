import { image } from '@kit.ImageKit';

// The pixels of one crop, read once from its PixelMap, so the detector and the recognizer both sample the
// original resolution. Never leaves the phone.
export class Rgba {
  data: Uint8Array;
  width: number;
  height: number;
  stride: number; // bytes per row
  bgra: boolean; // byte order B, G, R, A instead of R, G, B, A

  constructor(data: Uint8Array, width: number, height: number, stride: number, bgra: boolean) {
    this.data = data;
    this.width = width;
    this.height = height;
    this.stride = stride;
    this.bgra = bgra;
  }
}

export async function readRgba(pixels: image.PixelMap): Promise<Rgba> {
  const info = await pixels.getImageInfo();
  const stride = pixels.getBytesNumberPerRow();
  const data = new Uint8Array(stride * info.size.height);
  await pixels.readPixelsToBuffer(data.buffer);
  return new Rgba(data, info.size.width, info.size.height, stride,
    info.pixelFormat === image.PixelMapFormat.BGRA_8888);
}

// Normalisation of one model input: value = (byte / 255 - mean[c]) / std[c], channels in B, G, R order (the order
// PP-OCR models were trained with).
export class Norm {
  mean: number[];
  std: number[];

  constructor(mean: number[], std: number[]) {
    this.mean = mean;
    this.std = std;
  }
}

// Bilinear resample of the source rectangle (sx, sy, sw, sh) into the top-left dw x dh corner of an NHWC float
// tensor that is dstW pixels wide (3 channels). The rest of the tensor is left as it is (the caller zeroes it).
export function sampleInto(img: Rgba, sx: number, sy: number, sw: number, sh: number, dst: Float32Array,
  dstW: number, dw: number, dh: number, norm: Norm): void {
  const ob = img.bgra ? 0 : 2;
  const or = img.bgra ? 2 : 0;
  const d = img.data;
  const fx = sw / dw;
  const fy = sh / dh;
  const offsets: number[] = [ob, 1, or];
  for (let y = 0; y < dh; y++) {
    const srcY = Math.min(img.height - 1, Math.max(0, sy + (y + 0.5) * fy - 0.5));
    const y0 = Math.floor(srcY);
    const y1 = Math.min(img.height - 1, y0 + 1);
    const wy = srcY - y0;
    for (let x = 0; x < dw; x++) {
      const srcX = Math.min(img.width - 1, Math.max(0, sx + (x + 0.5) * fx - 0.5));
      const x0 = Math.floor(srcX);
      const x1 = Math.min(img.width - 1, x0 + 1);
      const wx = srcX - x0;
      const p00 = y0 * img.stride + x0 * 4;
      const p01 = y0 * img.stride + x1 * 4;
      const p10 = y1 * img.stride + x0 * 4;
      const p11 = y1 * img.stride + x1 * 4;
      const q = (y * dstW + x) * 3;
      for (let c = 0; c < 3; c++) {
        const o = offsets[c];
        const top = d[p00 + o] * (1 - wx) + d[p01 + o] * wx;
        const bottom = d[p10 + o] * (1 - wx) + d[p11 + o] * wx;
        const v = top * (1 - wy) + bottom * wy;
        dst[q + c] = (v / 255 - norm.mean[c]) / norm.std[c];
      }
    }
  }
}

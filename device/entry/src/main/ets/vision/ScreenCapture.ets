import { screenshot } from '@kit.ArkUI';
import { image } from '@kit.ImageKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { cropRegion, CropRegion } from './Crop';

// Pixels of one node on the screen: a screen capture (screenshot has no region option) cropped to the node's
// bounds. The pixels stay on the phone; they are only ever read by the on-device OCR.

export interface NodePixels {
  kind: 'ok';
  pixels: image.PixelMap;
  region: CropRegion;
  imageW: number; // the full capture's size
  imageH: number;
  captureMs: number;
  cropMs: number;
}

// denied: CUSTOM_SCREEN_CAPTURE is not granted (201). empty: the node has no visible pixels. failed: anything else.
export interface CaptureFailure {
  kind: 'denied' | 'empty' | 'failed';
  message: string;
}

export type CaptureResult = NodePixels | CaptureFailure;

function failure(kind: 'denied' | 'empty' | 'failed', message: string): CaptureFailure {
  const f: CaptureFailure = { kind: kind, message: message };
  return f;
}

// bounds: the node's [left, top, right, bottom]; screen: the root node's bounds.
export async function captureNode(bounds: number[], screen: number[]): Promise<CaptureResult> {
  const t0 = Date.now();
  let shot: image.PixelMap;
  try {
    shot = await screenshot.capture();
  } catch (e) {
    const err = e as BusinessError;
    return failure(err.code === 201 ? 'denied' : 'failed', `capture: ${err.code} ${err.message}`);
  }
  const t1 = Date.now();
  try {
    const info = await shot.getImageInfo();
    const region = cropRegion(bounds, screen, info.size.width, info.size.height);
    if (region.kind !== 'ok') {
      await shot.release();
      return failure('empty', 'the node has no pixels on the screen');
    }
    const r = region as CropRegion;
    await shot.crop({ x: r.x, y: r.y, size: { width: r.width, height: r.height } });
    const done: NodePixels = {
      kind: 'ok', pixels: shot, region: r, imageW: info.size.width, imageH: info.size.height,
      captureMs: t1 - t0, cropMs: Date.now() - t1,
    };
    return done;
  } catch (e) {
    await shot.release();
    const err = e as BusinessError;
    return failure('failed', `crop: ${err.code} ${err.message}`);
  }
}

// PNG bytes of a crop, for manual checks and golden files only: never sent off the phone.
export async function toPng(pixels: image.PixelMap): Promise<ArrayBuffer> {
  const packer = image.createImagePacker();
  try {
    return await packer.packToData(pixels, { format: 'image/png', quality: 100 });
  } finally {
    await packer.release();
  }
}

import { common } from '@kit.AbilityKit';
import { display } from '@kit.ArkUI';
import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  DetectorFailed,
  DetectorUnavailable,
  ImageNode,
  ImageText,
  ImageTextDenied,
  ImageTextLine,
  ImageTextRead,
  ImageTextResult,
} from 'blindfold_core';
import { visiblePart, windowsOf, WindowList } from './Covered';
import { captureNode, NodePixels } from './ScreenCapture';
import { CachedRead, pixelKey, ReadCache } from './ReadCache';
import { readRgba, Rgba } from './Rgba';
import { Detected, DetectFailure, TextDetector } from './TextDetector';
import { Recognized, TextRecognizer } from './TextRecognizer';

// Lines read per image; the rest come back located but not read.
const MAX_READ_LINES = 24;

interface FreshRead {
  kind: 'ok';
  read: CachedRead;
}

// core's ImageText on the phone: capture the screen, crop to the image node, find its text lines with the on-device
// detector and read each with the recognizer. A line the recognizer cannot read (no model, an error, an unsure
// read, past MAX_READ_LINES) comes back with text '' (located, not read): it is never dropped. The text is an
// untrusted read: it can be wrong with high confidence, so it is not a basis for typing a value by itself. A crop
// with the same pixels as one read before is not read again (ReadCache). Pixels never leave this class.
export class OcrImageText implements ImageText {
  private detector: TextDetector;
  private recognizer: TextRecognizer;
  private cache: ReadCache = new ReadCache();
  private windows: WindowList;

  // `windows`: what lies over the app (the extension's window list by default).
  constructor(ctx: common.Context, windows?: WindowList) {
    this.detector = new TextDetector(ctx);
    this.recognizer = new TextRecognizer(ctx);
    this.windows = windows ?? windowsOf(ctx);
  }

  async read(node: ImageNode): Promise<ImageTextResult> {
    // Only the part of the image no other window covers is captured: elsewhere the capture holds that window's
    // pixels (Covered).
    const visible = visiblePart(node.bounds, await this.windows.list());
    if (visible.length !== 4) {
      const r: DetectorUnavailable = { kind: 'unavailable', message: 'covered by another window' };
      return r;
    }
    // Accessibility bounds and the capture are both in physical pixels of the default display.
    const d = display.getDefaultDisplaySync();
    const screen = [0, 0, d.width, d.height];
    const got = await captureNode(visible, screen);
    if (got.kind === 'denied') {
      const r: ImageTextDenied = { kind: 'denied', message: got.message };
      return r;
    }
    if (got.kind !== 'ok') {
      const r: DetectorFailed = { kind: 'failed', message: got.kind + ': ' + got.message };
      return r;
    }
    const px = got as NodePixels;
    let img: Rgba;
    try {
      img = await readRgba(px.pixels);
    } catch (e) {
      const r: DetectorFailed = { kind: 'failed', message: 'pixels: ' + JSON.stringify(e) };
      return r;
    } finally {
      await px.pixels.release();
    }
    const t0 = Date.now();
    const key = pixelKey(img);
    const keyMs = Date.now() - t0;
    let seen = this.cache.get(key);
    if (seen === undefined) {
      const fresh = await this.readNew(img, node.id);
      if (fresh.kind === 'unavailable') {
        const r: DetectorUnavailable = { kind: 'unavailable', message: (fresh as DetectFailure).message };
        return r;
      }
      if (fresh.kind !== 'ok') {
        const r: DetectorFailed = { kind: 'failed', message: (fresh as DetectFailure).message };
        return r;
      }
      seen = (fresh as FreshRead).read;
      this.cache.put(key, seen);
    } else {
      hilog.info(0xB1F0, 'BFVISION', 'read node=%{public}d crop=%{public}dx%{public}d lines=%{public}d cached ' +
        'capture=%{public}d key=%{public}d ms', node.id, px.region.width, px.region.height, seen.boxes.length,
        px.captureMs, keyMs);
    }
    const known = seen as CachedRead;
    // Crop pixels -> screen coordinates.
    const fx = px.imageW / (screen[2] - screen[0]);
    const fy = px.imageH / (screen[3] - screen[1]);
    const lines: ImageTextLine[] = known.boxes.map((b, i) => {
      const line: ImageTextLine = {
        text: known.texts[i],
        bounds: [
          Math.round((px.region.x + b.x1) / fx), Math.round((px.region.y + b.y1) / fy),
          Math.round((px.region.x + b.x2) / fx), Math.round((px.region.y + b.y2) / fy),
        ],
      };
      return line;
    });
    const r: ImageTextRead = { kind: 'ok', lines: lines };
    return r;
  }

  // Detects and reads the lines of a crop not seen before.
  private async readNew(img: Rgba, nodeId: number): Promise<FreshRead | DetectFailure> {
    const det0 = await this.detector.detect(img);
    if (det0.kind !== 'ok') {
      return det0 as DetectFailure;
    }
    const det = det0 as Detected;
    const t0 = Date.now();
    const texts: string[] = [];
    let read = 0;
    for (let i = 0; i < det.boxes.length; i++) {
      let text = '';
      if (i < MAX_READ_LINES) {
        const rec = await this.recognizer.read(img, det.boxes[i]);
        if (rec.kind === 'ok') {
          text = (rec as Recognized).line.text.trim();
          read++;
        }
      }
      texts.push(text);
    }
    // Counts and timings only: never text or pixels.
    hilog.info(0xB1F0, 'BFVISION', 'read node=%{public}d crop=%{public}dx%{public}d lines=%{public}d ' +
      'read=%{public}d prep=%{public}d infer=%{public}d post=%{public}d rec=%{public}d ms', nodeId, img.width,
      img.height, det.boxes.length, read, det.prepMs, det.inferMs, det.postMs, Date.now() - t0);
    const r: FreshRead = { kind: 'ok', read: new CachedRead(det.boxes, texts) };
    return r;
  }
}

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
import { captureNode, NodePixels } from './ScreenCapture';
import { readRgba, Rgba } from './Rgba';
import { Detected, DetectFailure, TextDetector } from './TextDetector';
import { Recognized, TextRecognizer } from './TextRecognizer';

// Lines read per image; the rest come back located but not read.
const MAX_READ_LINES = 24;

// core's ImageText on the phone: capture the screen, crop to the image node, find its text lines with the on-device
// detector and read each with the recognizer. A line the recognizer cannot read (no model, an error, past
// MAX_READ_LINES) comes back with text '' (located, not read): it is never dropped. The text is an untrusted read:
// it can be wrong with high confidence, so it is not a basis for typing a value by itself. Pixels never leave
// this class.
export class OcrImageText implements ImageText {
  private detector: TextDetector;
  private recognizer: TextRecognizer;

  constructor(ctx: common.Context) {
    this.detector = new TextDetector(ctx);
    this.recognizer = new TextRecognizer(ctx);
  }

  async read(node: ImageNode): Promise<ImageTextResult> {
    // Accessibility bounds and the capture are both in physical pixels of the default display.
    const d = display.getDefaultDisplaySync();
    const screen = [0, 0, d.width, d.height];
    const got = await captureNode(node.bounds, screen);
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
    const det0 = await this.detector.detect(img);
    const found: Detected | DetectFailure = det0.kind === 'ok' ? det0 as Detected : det0 as DetectFailure;
    if (found.kind === 'unavailable') {
      const r: DetectorUnavailable = { kind: 'unavailable', message: (found as DetectFailure).message };
      return r;
    }
    if (found.kind !== 'ok') {
      const r: DetectorFailed = { kind: 'failed', message: (found as DetectFailure).message };
      return r;
    }
    const det = found as Detected;
    // Crop pixels -> screen coordinates.
    const fx = px.imageW / (screen[2] - screen[0]);
    const fy = px.imageH / (screen[3] - screen[1]);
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
    const recMs = Date.now() - t0;
    const lines: ImageTextLine[] = det.boxes.map((b, i) => {
      const line: ImageTextLine = {
        text: texts[i],
        bounds: [
          Math.round((px.region.x + b.x1) / fx), Math.round((px.region.y + b.y1) / fy),
          Math.round((px.region.x + b.x2) / fx), Math.round((px.region.y + b.y2) / fy),
        ],
      };
      return line;
    });
    // Counts and timings only: never text or pixels.
    hilog.info(0xB1F0, 'BFVISION', 'read node=%{public}d crop=%{public}dx%{public}d lines=%{public}d ' +
      'read=%{public}d capture=%{public}d prep=%{public}d infer=%{public}d post=%{public}d rec=%{public}d ms',
      node.id, px.region.width, px.region.height, lines.length, read, px.captureMs, det.prepMs, det.inferMs,
      det.postMs, recMs);
    const r: ImageTextRead = { kind: 'ok', lines: lines };
    return r;
  }
}

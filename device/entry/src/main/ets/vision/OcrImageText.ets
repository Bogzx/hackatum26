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
import { Detected, DetectFailure, TextDetector } from './TextDetector';

// core's ImageText on the phone: capture the screen, crop to the image node, find its text lines with the on-device
// detector. Detector only for now: every line comes back with text '' (located, not read), so the masker can send
// one placeholder per line and nothing else. Pixels never leave this class.
export class OcrImageText implements ImageText {
  private detector: TextDetector;

  constructor(ctx: common.Context) {
    this.detector = new TextDetector(ctx);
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
    let found: Detected | DetectFailure;
    try {
      const det = await this.detector.detect(px.pixels);
      found = det.kind === 'ok' ? det as Detected : det as DetectFailure;
    } finally {
      await px.pixels.release();
    }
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
    const lines: ImageTextLine[] = det.boxes.map((b) => {
      const line: ImageTextLine = {
        text: '',
        bounds: [
          Math.round((px.region.x + b.x1) / fx), Math.round((px.region.y + b.y1) / fy),
          Math.round((px.region.x + b.x2) / fx), Math.round((px.region.y + b.y2) / fy),
        ],
      };
      return line;
    });
    // Counts and timings only: never text or pixels.
    hilog.info(0xB1F0, 'BFVISION', 'read node=%{public}d crop=%{public}dx%{public}d lines=%{public}d ' +
      'capture=%{public}d prep=%{public}d infer=%{public}d post=%{public}d ms', node.id, px.region.width,
      px.region.height, lines.length, px.captureMs, det.prepMs, det.inferMs, det.postMs);
    const r: ImageTextRead = { kind: 'ok', lines: lines };
    return r;
  }
}

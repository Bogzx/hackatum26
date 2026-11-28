import { common } from '@kit.AbilityKit';
import { image } from '@kit.ImageKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { DetectorFailed, DetectorUnavailable, ImageTextLine, ImageTextRead, ImageTextResult } from 'blindfold_core';
import { TextBox } from '../vision/DbBoxes';
import { PhotoProgress } from './ScanBoxes';
import { readRgba, Rgba } from '../vision/Rgba';
import { Detected, DetectFailure, TextDetector } from '../vision/TextDetector';
import { Recognized, TextRecognizer } from '../vision/TextRecognizer';

// The detector's input frame (TextDetector: NHWC [1, 736, 352, 3]): a portrait frame, so a landscape photo shrinks
// to 352 px wide and its small print gets too small to find. The photo is cut into overlapping upright tiles that
// fill the frame; a line cut by a tile edge is found in both tiles and joined again.
const FRAME_W = 352;
const FRAME_H = 736;
const MAX_TILES = 4;
const OVERLAP = 0.2; // of a tile's width
// A camera photo is scaled down to this longest side before reading (memory: 4 bytes per pixel).
const MAX_SIDE = 1600;
const MAX_LINES = 48;
const FRAME_MS = 40;

// The text lines of a photo file the owner picked, with boxes in the photo's pixels, read on the phone with the
// same detector and recognizer as pictures on the screen. The pixels and the text never leave this class's caller.
export class PhotoText {
  private detector: TextDetector;
  private recognizer: TextRecognizer;

  constructor(ctx: common.Context) {
    this.detector = new TextDetector(ctx);
    this.recognizer = new TextRecognizer(ctx);
  }

  async read(source: image.ImageSource, progress?: PhotoProgress): Promise<ImageTextResult> {
    let img: Rgba;
    try {
      img = await decode(source);
    } catch (e) {
      const r: DetectorFailed = { kind: 'failed', message: 'decode: ' + JSON.stringify(e) };
      return r;
    }
    if (progress !== undefined) {
      progress.size(img.width, img.height);
      await frame();
    }
    const t0 = Date.now();
    const boxes: TextBox[] = [];
    for (const t of tiles(img.width, img.height)) {
      const det = await this.detector.detect(view(img, t));
      if (det.kind === 'unavailable') {
        const r: DetectorUnavailable = { kind: 'unavailable', message: (det as DetectFailure).message };
        return r;
      }
      if (det.kind !== 'ok') {
        const r: DetectorFailed = { kind: 'failed', message: (det as DetectFailure).message };
        return r;
      }
      for (const b of (det as Detected).boxes) {
        boxes.push({ x1: b.x1 + t.x, y1: b.y1, x2: b.x2 + t.x, y2: b.y2, score: b.score });
      }
    }
    const t1 = Date.now();
    const lines: ImageTextLine[] = [];
    for (const b of readingOrder(joined(boxes)).slice(0, MAX_LINES)) {
      const rec = await this.recognizer.read(img, b);
      if (rec.kind === 'ok') {
        const line: ImageTextLine = { text: (rec as Recognized).line.text.trim(), bounds: [b.x1, b.y1, b.x2, b.y2] };
        lines.push(line);
        if (progress !== undefined) {
          progress.line(line);
          await frame();
        }
      }
    }
    // Counts and timings only: never text or pixels.
    hilog.info(0xB1F0, 'BFPHOTO', 'photo %{public}dx%{public}d tiles=%{public}d boxes=%{public}d lines=%{public}d ' +
      'det=%{public}d rec=%{public}d ms', img.width, img.height, tiles(img.width, img.height).length, boxes.length,
      lines.length, t1 - t0, Date.now() - t1);
    const r: ImageTextRead = { kind: 'ok', lines: lines };
    return r;
  }
}

// Lets the screen draw what was just reported (a box fades in over 0.2 s) before the next line is read.
function frame(): Promise<void> {
  return new Promise<void>((resolve: () => void) => {
    setTimeout(resolve, FRAME_MS);
  });
}

async function decode(source: image.ImageSource): Promise<Rgba> {
  const info = await source.getImageInfo();
  const w = info.size.width;
  const h = info.size.height;
  const s = Math.min(1, MAX_SIDE / Math.max(w, h));
  const opts: image.DecodingOptions = {
    desiredPixelFormat: image.PixelMapFormat.RGBA_8888,
    desiredSize: { width: Math.round(w * s), height: Math.round(h * s) },
  };
  const pixels = await source.createPixelMap(opts);
  try {
    return await readRgba(pixels);
  } finally {
    await pixels.release();
  }
}

class Tile {
  x: number;
  w: number;

  constructor(x: number, w: number) {
    this.x = x;
    this.w = w;
  }
}

// Upright tiles across the full height, as many as it takes for a tile to fill the frame (at most MAX_TILES).
export function tiles(width: number, height: number): Tile[] {
  const fit = height * FRAME_W / FRAME_H;
  const n = Math.max(1, Math.min(MAX_TILES, Math.ceil(width / fit - 0.25)));
  if (n === 1) {
    return [new Tile(0, width)];
  }
  const w = Math.min(width, Math.ceil(width / (n - (n - 1) * OVERLAP)));
  const step = (width - w) / (n - 1);
  const out: Tile[] = [];
  for (let i = 0; i < n; i++) {
    out.push(new Tile(Math.round(i * step), w));
  }
  return out;
}

// The tile's pixels without a copy: same rows, shifted start.
function view(img: Rgba, t: Tile): Rgba {
  return new Rgba(img.data.subarray(t.x * 4), Math.min(t.w, img.width - t.x), img.height, img.stride, img.bgra);
}

// Boxes found twice in overlapping tiles, or cut by a tile edge, become one: two boxes on one row whose spans
// overlap are one line.
export function joined(boxes: TextBox[]): TextBox[] {
  let out: TextBox[] = boxes.slice();
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < out.length && !changed; i++) {
      for (let j = i + 1; j < out.length && !changed; j++) {
        if (sameLine(out[i], out[j])) {
          const a = out[i];
          const b = out[j];
          const u: TextBox = { x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2),
            y2: Math.max(a.y2, b.y2), score: Math.max(a.score, b.score) };
          out = out.filter((_b: TextBox, k: number) => k !== i && k !== j);
          out.push(u);
          changed = true;
        }
      }
    }
  }
  return out;
}

function sameLine(a: TextBox, b: TextBox): boolean {
  const shared = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
  const rows = shared > Math.min(a.y2 - a.y1, b.y2 - b.y1) * 0.6;
  return rows && a.x1 < b.x2 && b.x1 < a.x2;
}

function readingOrder(boxes: TextBox[]): TextBox[] {
  return boxes.slice().sort((a: TextBox, b: TextBox): number => a.y1 !== b.y1 ? a.y1 - b.y1 : a.x1 - b.x1);
}

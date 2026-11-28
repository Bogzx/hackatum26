import { common } from '@kit.AbilityKit';
import { fileIo } from '@kit.CoreFileKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { ImageNode, ImageTextLine, ImageTextRead, RawNode, RawScreen, ScreenReader } from 'blindfold_core';
import { windowsOf, WindowBox } from './Covered';
import { OcrImageText } from './OcrImageText';
import { captureNode, NodePixels, toPng } from './ScreenCapture';

// Debug command `capture` (manual checks only): reads the screen, captures the largest image node (or the whole
// screen when there is none), crops it and saves the crop as a PNG in the agent's files folder, so a person can
// look at what the on-device OCR would get, then runs the ImageText reader on the same node. Replies with timings,
// sizes and line boxes, never pixels or screen text; the read lines go to a .txt beside the PNG.

class CaptureReport {
  kind: string = '';
  message: string = '';
  node: number = -1;
  bounds: number[] = [];
  imageW: number = 0;
  imageH: number = 0;
  cropW: number = 0;
  cropH: number = 0;
  captureMs: number = 0;
  cropMs: number = 0;
  encodeMs: number = 0;
  png: string = '';
  read: string = ''; // the ImageText result kind for the same node
  lines: number[][] = []; // line boxes in screen coordinates (detector only: no text)
  readMs: number = 0;
  text: string = ''; // file with the read lines, beside the PNG
  windows: WindowBox[] = []; // the windows the extension lists (layer, bounds, active), for the covered check
}

// One reader for every debug call, as the agent keeps one per session: each new one loads both models again.
let ocr: OcrImageText | undefined = undefined;

function writeFile(path: string, data: ArrayBuffer | string): void {
  const f = fileIo.openSync(path, fileIo.OpenMode.CREATE | fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.TRUNC);
  try {
    fileIo.writeSync(f.fd, data);
  } finally {
    fileIo.closeSync(f);
  }
}

function largestImage(screen: RawScreen): RawNode | undefined {
  let best: RawNode | undefined = undefined;
  let bestArea = 0;
  for (const n of screen.nodes) {
    const b = n.bounds;
    const area = b.length === 4 ? Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]) : 0;
    if (n.role === 'Image' && area > bestArea) {
      best = n;
      bestArea = area;
    }
  }
  return best;
}

// The report holds sizes and timings only, so it may go to hilog (the e2e and timing scripts read it there).
function done(report: CaptureReport): string {
  const json = JSON.stringify(report);
  hilog.info(0xB1F0, 'BFVISION', 'capture %{public}s', json);
  return json;
}

export async function captureDebug(ctx: common.Context, reader: ScreenReader): Promise<string> {
  const report = new CaptureReport();
  const observed = await reader.observe();
  if (observed.kind !== 'ok') {
    report.kind = 'no_screen';
    return done(report);
  }
  const screen = observed as RawScreen;
  const root = screen.nodes.length > 0 ? screen.nodes[0].bounds : [];
  const node = largestImage(screen);
  report.node = node !== undefined ? node.id : 0;
  report.bounds = node !== undefined ? node.bounds : root;
  report.windows = await windowsOf(ctx).list();
  const got = await captureNode(report.bounds, root);
  if (got.kind !== 'ok') {
    report.kind = got.kind;
    report.message = got.message;
    return done(report);
  }
  const px = got as NodePixels;
  try {
    const t0 = Date.now();
    const png = await toPng(px.pixels);
    report.encodeMs = Date.now() - t0;
    report.png = `${ctx.filesDir}/capture-${Date.now()}.png`;
    writeFile(report.png, png);
  } finally {
    await px.pixels.release();
  }
  report.kind = 'ok';
  report.imageW = px.imageW;
  report.imageH = px.imageH;
  report.cropW = px.region.width;
  report.cropH = px.region.height;
  report.captureMs = px.captureMs;
  report.cropMs = px.cropMs;
  const t1 = Date.now();
  const node2: ImageNode = { id: report.node, bounds: report.bounds };
  if (ocr === undefined) {
    ocr = new OcrImageText(ctx);
  }
  const read = await ocr.read(node2);
  report.readMs = Date.now() - t1;
  report.read = read.kind;
  if (read.kind === 'ok') {
    const lines = (read as ImageTextRead).lines;
    report.lines = lines.map((l: ImageTextLine) => l.bounds);
    // The read text goes only into a file beside the PNG on the phone (same content as the picture), never hilog.
    report.text = report.png.replace(/\.png$/, '.txt');
    writeFile(report.text, lines.map((l: ImageTextLine) => l.text).join('\n'));
  }
  return done(report);
}

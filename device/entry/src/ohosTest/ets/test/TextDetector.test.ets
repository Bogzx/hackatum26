import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { common } from '@kit.AbilityKit';
import { image } from '@kit.ImageKit';
import { TextBox } from '../../../main/ets/vision/DbBoxes';
import { readRgba } from '../../../main/ets/vision/Rgba';
import { Detected, TextDetector } from '../../../main/ets/vision/TextDetector';

// Synthetic demo data, drawn like a photo of an invoice: three text lines on white, baselines at LINES_Y.
const W = 320;
const H = 240;
export const LINES: string[] = ['INVOICE (synthetic demo)', 'IBAN DE89 3704 0044 0532 0130 00', 'Amount 840.00 EUR'];
const LINES_Y: number[] = [50, 120, 190];

export function picture(lines: string[]): image.PixelMap {
  const canvas = new OffscreenCanvas(W, H);
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#202020';
  g.font = '18px sans-serif';
  lines.forEach((t: string, i: number) => g.fillText(t, 12, LINES_Y[i]));
  return g.getPixelMap(0, 0, W, H);
}

function describeBoxes(boxes: TextBox[]): string {
  return boxes.map((b: TextBox) => `[${b.x1},${b.y1},${b.x2},${b.y2}]`).join(' ');
}

export default function textDetectorTest() {
  describe('TextDetector', () => {
    let entry: common.Context;

    beforeAll(() => {
      entry = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry');
    })

    // The cloud learns how many text lines a photo holds: each printed line of the invoice is one box, in reading
    // order, and the box covers the line (so its placeholder stands where the text is).
    it('each_text_line_of_an_invoice_photo_is_one_box_in_reading_order', 0, async () => {
      const r = await new TextDetector(entry).detect(await readRgba(picture(LINES)));
      expect(r.kind).assertEqual('ok');
      const boxes = (r as Detected).boxes;
      // Each box must hold its line's glyphs: from the cap height above the baseline down to the baseline.
      const cover = boxes.map((b: TextBox, i: number) =>
        i < LINES_Y.length && b.x1 <= 12 && b.y1 <= LINES_Y[i] - 14 && b.y2 >= LINES_Y[i] ? 'ok' : describeBoxes([b]));
      expect(cover.join(' ')).assertEqual('ok ok ok');
    })

    // A photo without text gives no lines rather than a made-up one.
    it('a_picture_without_text_has_no_boxes', 0, async () => {
      const r = await new TextDetector(entry).detect(await readRgba(picture([])));
      expect(r.kind).assertEqual('ok');
      expect((r as Detected).boxes.length).assertEqual(0);
    })
  })
}

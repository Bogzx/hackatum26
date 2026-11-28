import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { common } from '@kit.AbilityKit';
import { image } from '@kit.ImageKit';
import { util } from '@kit.ArkTS';
import { ImageTextResult } from 'blindfold_core';
import { visiblePart, WindowBox, WindowList } from '../../../main/ets/vision/Covered';
import { OcrImageText } from '../../../main/ets/vision/OcrImageText';
import { readRgba } from '../../../main/ets/vision/Rgba';
import { Detected, TextDetector } from '../../../main/ets/vision/TextDetector';
import { Recognized, TextRecognizer } from '../../../main/ets/vision/TextRecognizer';

// Recorded on the emulator (instance 5, 360x720) on stock Contacts' new-contact form with the soft keyboard up:
// - vision/windows-new-contact-keyboard.json: the windows the accessibility extension listed (debug `capture`):
//   keyboard layer 104 [0,411,360,720], launcher 1, status bar 2202 [0,0,360,39], the app 102 (active).
// - [120,407,240,527]: the picture golden 7's recording had under that form (the contact list's illustration).
// - vision/new-contact-under-keyboard.png: the screen at those bounds (a screenshot crop): the keyboard's keys.
const UNDER_KEYBOARD: number[] = [120, 407, 240, 527];

class Recorded {
  windows: WindowBox[] = [];
}

class FixedWindows implements WindowList {
  private windows: WindowBox[];

  constructor(windows: WindowBox[]) {
    this.windows = windows;
  }

  async list(): Promise<WindowBox[]> {
    return this.windows;
  }
}

async function raw(name: string): Promise<Uint8Array> {
  const ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
  return ctx.resourceManager.getRawFileContent(name);
}

async function recordedWindows(): Promise<WindowBox[]> {
  const text = new util.TextDecoder('utf-8').decodeToString(await raw('vision/windows-new-contact-keyboard.json'));
  return (JSON.parse(text) as Recorded).windows;
}

export default function ocrCoveredTest() {
  describe('OcrCovered', () => {
    let entry: common.Context;

    beforeAll(() => {
      entry = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry');
    })

    // Under the keyboard the capture holds the keys, which read as digits; the planner must not get them as text
    // in the contact list's picture (golden 7 sent "1 2 3 4 5" and "r t y u" four times).
    it('a_picture_under_the_soft_keyboard_is_not_read', 0, async () => {
      const u8 = await raw('vision/new-contact-under-keyboard.png');
      const keys = await readRgba(await image.createImageSource(
        u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)).createPixelMap());
      const det = await new TextDetector(entry).detect(keys);
      const rec = new TextRecognizer(entry);
      let digits = 0;
      for (const b of (det as Detected).boxes) {
        const r = await rec.read(keys, b);
        digits += r.kind === 'ok' && /[0-9]/.test((r as Recognized).line.text) ? 1 : 0;
      }
      expect(digits > 0).assertTrue();
      const reader = new OcrImageText(entry, new FixedWindows(await recordedWindows()));
      const got: ImageTextResult = await reader.read({ id: 1, bounds: UNDER_KEYBOARD });
      expect(got.kind).assertEqual('unavailable');
    })

    // A full-screen photo is read below the status bar, not skipped for it, and without the clock in it.
    it('a_photo_under_the_status_bar_is_read_below_it', 0, async () => {
      const windows = await recordedWindows();
      expect(JSON.stringify(visiblePart([0, 0, 360, 400], windows))).assertEqual(JSON.stringify([0, 39, 360, 400]));
    })
  })
}

import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { common } from '@kit.AbilityKit';
import { image } from '@kit.ImageKit';
import { ctcDecode } from '../../../main/ets/vision/Ctc';
import { readRgba } from '../../../main/ets/vision/Rgba';
import { Detected, TextDetector } from '../../../main/ets/vision/TextDetector';
import { Recognized, TextRecognizer } from '../../../main/ets/vision/TextRecognizer';
import { LINES, picture } from './TextDetector.test';

// A PNG from the test module's rawfile, as the pixels the reader gets.
async function png(name: string): Promise<image.PixelMap> {
  const ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
  const u8 = await ctx.resourceManager.getRawFileContent(name);
  const buf = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
  return image.createImageSource(buf).createPixelMap();
}

// Spacing is not part of a value (an IBAN is the same with or without its group spaces).
function squash(s: string): string {
  return s.replace(/\s+/g, '');
}

// One-hot probabilities over 4 classes (blank, 'A', 'B', space) for the given class per step.
function steps(classes: number[]): Float32Array {
  const p = new Float32Array(classes.length * 4);
  classes.forEach((c: number, t: number) => {
    p[t * 4 + c] = 1;
  });
  return p;
}

export default function textRecognizerTest() {
  describe('TextRecognizer', () => {
    let entry: common.Context;

    beforeAll(() => {
      entry = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry');
    })

    // A doubled character survives (a blank between the two), a held character is one character, and the class
    // after the dictionary is a space: otherwise "AA BB" would come out as "A B" and an IBAN would lose digits.
    it('ctc_keeps_doubled_characters_and_spaces', 0, () => {
      const d = ctcDecode(steps([1, 1, 0, 1, 3, 2, 0, 2, 2, 0]), 10, 4, ['A', 'B']);
      expect(d.text).assertEqual('AA BB');
    })

    // Stock Contacts' "Call log is empty" picture (a phone book with a magnifier, 120x120 as captured on the
    // emulator): the detector boxes it, and the recognizer, unsure (confidence 0.12), would read it as "3". An unsure
    // read is no read, so the planner is not shown a number that is not on the screen.
    it('an_app_illustration_is_not_read_as_a_number', 0, async () => {
      const img = await readRgba(await png('vision/contacts-call-log-empty.png'));
      const det = await new TextDetector(entry).detect(img);
      expect(det.kind).assertEqual('ok');
      const rec = new TextRecognizer(entry);
      const kinds: string[] = [];
      for (const b of (det as Detected).boxes) {
        const r = await rec.read(img, b);
        kinds.push(r.kind === 'ok' ? `ok '${(r as Recognized).line.text}'` : r.kind);
      }
      expect(kinds.filter((k: string) => k.startsWith('ok')).join(' ')).assertEqual('');
    })

    // The demo task reads the landlord's IBAN from a photo: every character of every line of the synthetic invoice
    // is read exactly, on the phone, from the detector's boxes.
    it('every_line_of_an_invoice_photo_is_read_exactly', 0, async () => {
      const img = await readRgba(picture(LINES));
      const det = await new TextDetector(entry).detect(img);
      expect(det.kind).assertEqual('ok');
      const rec = new TextRecognizer(entry);
      const texts: string[] = [];
      for (const b of (det as Detected).boxes) {
        const r = await rec.read(img, b);
        texts.push(r.kind === 'ok' ? squash((r as Recognized).line.text) : r.kind);
      }
      expect(texts.join(' | ')).assertEqual(LINES.map((l: string) => squash(l)).join(' | '));
    })
  })
}

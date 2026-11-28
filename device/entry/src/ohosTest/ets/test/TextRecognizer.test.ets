import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { common } from '@kit.AbilityKit';
import { ctcDecode } from '../../../main/ets/vision/Ctc';
import { readRgba } from '../../../main/ets/vision/Rgba';
import { Detected, TextDetector } from '../../../main/ets/vision/TextDetector';
import { Recognized, TextRecognizer } from '../../../main/ets/vision/TextRecognizer';
import { LINES, picture } from './TextDetector.test';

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

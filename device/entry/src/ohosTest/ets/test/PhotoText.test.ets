import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { common } from '@kit.AbilityKit';
import { image } from '@kit.ImageKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { ImageTextLine, ImageTextRead, PhotoField, photoFields, PhotoFieldsRead } from 'blindfold_core';
import { PhotoText } from '../../../main/ets/vault/PhotoText';

// "Add from photo" on the phone: the synthetic specimen cards (fixtures/checkin/specimens, copied to
// rawfile/photo) read by the phone's own detector and recognizer, then turned into fields by core.
async function photo(name: string): Promise<image.ImageSource> {
  const ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
  const u8 = await ctx.resourceManager.getRawFileContent('photo/' + name);
  return image.createImageSource(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer);
}

function valueOf(fields: PhotoField[], label: string): string {
  const f = fields.find((x: PhotoField) => x.label.split(' ').join('').toLowerCase() ===
    label.split(' ').join('').toLowerCase());
  return f === undefined ? '(none)' : f.value;
}

export default function photoTextTest() {
  describe('PhotoText', () => {
    let entry: common.Context;

    beforeAll(() => {
      entry = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry');
    })

    it('the_specimen_id_photo_gives_the_fields_a_check_in_form_asks_for', 0, async () => {
      const read = await new PhotoText(entry).read(await photo('specimen-id.png'));
      expect(read.kind).assertEqual('ok');
      const lines = (read as ImageTextRead).lines;
      // Synthetic specimen: the lines go to the log so the core golden file can be cut from the phone's read.
      hilog.info(0xB1F0, 'BFPHOTOTEST', 'specimen-id %{public}s', JSON.stringify(lines));
      const r = photoFields(lines);
      expect(r.kind).assertEqual('ok');
      const fields = (r as PhotoFieldsRead).fields;
      expect(valueOf(fields, 'Surname')).assertEqual('VOSSBERG');
      expect(valueOf(fields, 'Given names')).assertEqual('LIANA MAREN');
      expect(valueOf(fields, 'Date of birth')).assertEqual('12.03.1994');
      expect(valueOf(fields, 'Nationality')).assertEqual('UTOPIAN');
      expect(valueOf(fields, 'Document number')).assertEqual('L7X4K2P9R');
      expect(valueOf(fields, 'Address')).assertEqual('Kastanienweg 14, 80331 Musterstadt');
      expect((r as PhotoFieldsRead).mrz).assertEqual('valid');
    })

    // A line far wider than it is tall: the card's long address (20 times its height) lost its last letter when
    // squeezed into the recognizer's input, and the machine-readable zone's '<' fillers read as '^'.
    it('a_line_wider_than_the_recognizer_input_is_read_to_its_last_letter', 0, async () => {
      const read = await new PhotoText(entry).read(await photo('specimen-id-long-line.png'));
      expect(read.kind).assertEqual('ok');
      const lines = (read as ImageTextRead).lines;
      hilog.info(0xB1F0, 'BFPHOTOTEST', 'specimen-id-long-line %{public}s', JSON.stringify(lines));
      const r = photoFields(lines);
      expect(r.kind).assertEqual('ok');
      expect(valueOf((r as PhotoFieldsRead).fields, 'Address'))
        .assertEqual('Boulevard Saint-Michel 45, 75005 Exempleville');
      expect(lines.some((l: ImageTextLine) => l.text === 'LEFEVRE<<NOEL<<<<<<<<<<<<<<<<<')).assertTrue();
    })

    it('a_different_document_goes_through_the_same_reader', 0, async () => {
      const read = await new PhotoText(entry).read(await photo('specimen-insurance.png'));
      expect(read.kind).assertEqual('ok');
      const lines = (read as ImageTextRead).lines;
      hilog.info(0xB1F0, 'BFPHOTOTEST', 'specimen-insurance %{public}s', JSON.stringify(lines));
      const r = photoFields(lines);
      expect(r.kind).assertEqual('ok');
      const fields = (r as PhotoFieldsRead).fields;
      expect(valueOf(fields, 'Member ID')).assertEqual('K883-417-2209');
      expect(valueOf(fields, 'Policy number')).assertEqual('HP-5520-0931');
      expect(valueOf(fields, 'Email')).assertEqual('claims@demo-health.example');
      expect(valueOf(fields, 'Emergency line')).assertEqual('+49 30 23125 847');
    })
  })
}

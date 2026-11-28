import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { common } from '@kit.AbilityKit';
import { image } from '@kit.ImageKit';
import { ImageTextResult } from 'blindfold_core';
import { FakeOwnerSecrets } from '../../../main/ets/vault/FakeOwnerSecrets';
import { PhotoDraft, PhotoImportModel, StoreDetailSaver } from '../../../main/ets/vault/PhotoImportModel';
import { PhotoPick, PhotoPicked, PhotoSource } from '../../../main/ets/vault/PhotoSource';
import { PhotoText } from '../../../main/ets/vault/PhotoText';

// Bad photos of the synthetic specimen card (rotated, tilted, blurred, low resolution, a chat screenshot; copied
// from the ID-break run to rawfile/photo): what the phone reads from them must not arrive ticked, because one tap on
// Save would store it.
const CARD_VALUES: string[] = ['VOSSBERG', 'LIANA MAREN', '12.03.1994', 'UTOPIAN', '30.08.2031', 'L7X4K2P9R',
  'Kastanienweg 14, 80331 Musterstadt'];

class FileSource implements PhotoSource {
  private ctx: common.Context;
  private file: string;

  constructor(ctx: common.Context, file: string) {
    this.ctx = ctx;
    this.file = file;
  }

  async pick(): Promise<PhotoPick> {
    const p: PhotoPicked = { kind: 'ok', uri: 'rawfile://' + this.file };
    return p;
  }

  async read(uri: string): Promise<ImageTextResult> {
    const own = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
    const u8 = await own.resourceManager.getRawFileContent('photo/' + this.file);
    const source = image.createImageSource(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer);
    return await new PhotoText(this.ctx).read(source);
  }
}

async function imported(ctx: common.Context, file: string): Promise<PhotoImportModel> {
  const m = new PhotoImportModel();
  m.connect(new FileSource(ctx, file), new StoreDetailSaver(new FakeOwnerSecrets()));
  await m.start();
  return m;
}

function wrongTicked(m: PhotoImportModel): string[] {
  return m.drafts.filter((d: PhotoDraft) => d.keep && CARD_VALUES.indexOf(d.value) < 0)
    .map((d: PhotoDraft) => d.label + '=' + d.value);
}

export default function photoJunkTest() {
  describe('PhotoJunk', () => {
    let ctx: common.Context;

    beforeAll(() => {
      ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry');
    })

    it('a_bad_photo_of_the_card_never_arrives_with_a_wrong_field_ticked', 0, async () => {
      for (const file of ['idbreak-rot180.png', 'idbreak-angled.png', 'idbreak-lowres.png', 'idbreak-blurred.png']) {
        const m = await imported(ctx, file);
        expect(file + ':' + wrongTicked(m).join('|')).assertEqual(file + ':');
        // The label of a ticked field is also a label of the card, not a value line used as a label.
        expect(file + ':' + m.drafts.filter((d: PhotoDraft) => d.keep && CARD_VALUES.indexOf(d.label) >= 0)
          .map((d: PhotoDraft) => d.label).join('|')).assertEqual(file + ':');
      }
    })

    it('a_chat_screenshot_gets_no_ticked_field_and_a_retake_hint', 0, async () => {
      const m = await imported(ctx, 'idbreak-chat-shot.png');
      expect(m.drafts.filter((d: PhotoDraft) => d.keep).length).assertEqual(0);
      expect(m.retake).assertTrue();
    })

    it('a_photo_with_no_labels_says_to_take_a_straight_sharp_photo', 0, async () => {
      const m = await imported(ctx, 'idbreak-rot90.png');
      expect(m.phase === 'nothing' ? m.retake : m.drafts.filter((d: PhotoDraft) => d.keep).length === 0).assertTrue();
    })

    it('the_clean_specimen_card_arrives_with_every_field_ticked_and_no_retake_hint', 0, async () => {
      const m = await imported(ctx, 'specimen-id.png');
      expect(m.drafts.length > 0 && m.drafts.every((d: PhotoDraft) => d.keep)).assertTrue();
      expect(m.retake).assertFalse();
    })
  })
}

import { describe, it, expect } from '@ohos/hypium';
import { DetectorFailed, ImageTextLine, ImageTextRead, ImageTextResult, OwnerSecret } from 'blindfold_core';
import { FakeOwnerSecrets } from '../../../main/ets/vault/FakeOwnerSecrets';
import { PhotoDraft, PhotoImportModel, StoreDetailSaver } from '../../../main/ets/vault/PhotoImportModel';
import { PhotoPick, PhotoPickCancelled, PhotoPicked, PhotoSource } from '../../../main/ets/vault/PhotoSource';
import { SecretList } from '../../../main/ets/vault/OwnerSecrets';

// Lines of the synthetic specimen ID card as the phone's OCR read them (PhotoText on the emulator).
function line(text: string, b: number[]): ImageTextLine {
  const l: ImageTextLine = { text: text, bounds: b };
  return l;
}

const SPECIMEN: ImageTextLine[] = [
  line('SPECIMEN', [697, 18, 854, 53]),
  line('Surname', [268, 95, 350, 118]),
  line('VOSSBERG', [268, 121, 414, 150]),
  line('Date of birth', [269, 231, 380, 255]),
  line('12.03.1994', [268, 255, 417, 288]),
  line('Document number', [268, 297, 433, 322]),
  line('L7X4K2P9R', [268, 323, 426, 352]),
];

class ScriptedSource implements PhotoSource {
  private picked: PhotoPick;
  private result: ImageTextResult;

  constructor(picked: PhotoPick, result: ImageTextResult) {
    this.picked = picked;
    this.result = result;
  }

  async pick(): Promise<PhotoPick> {
    return this.picked;
  }

  async read(uri: string): Promise<ImageTextResult> {
    return this.result;
  }
}

function picked(): PhotoPick {
  const p: PhotoPicked = { kind: 'ok', uri: 'file://media/Photo/1' };
  return p;
}

function lines(l: ImageTextLine[]): ImageTextResult {
  const r: ImageTextRead = { kind: 'ok', lines: l };
  return r;
}

async function model(source: PhotoSource, store: FakeOwnerSecrets): Promise<PhotoImportModel> {
  const m = new PhotoImportModel();
  m.connect(source, new StoreDetailSaver(store));
  await m.start();
  return m;
}

async function saved(store: FakeOwnerSecrets): Promise<string> {
  const r = await store.list();
  return (r as SecretList).secrets.map((s: OwnerSecret) => `${s.kind}(${s.label ?? ''})=${s.value}`).join('|');
}

function keyOf(m: PhotoImportModel, label: string): string {
  const d = m.drafts.find((x: PhotoDraft) => x.label === label);
  return d === undefined ? '' : d.key;
}

export default function photoImportTest() {
  describe('PhotoImport', () => {
    // Each screen connects the picker with its own context when it starts; the one connected last is used.
    it('the_picker_connected_last_is_the_one_an_import_uses', 0, async () => {
      const store = new FakeOwnerSecrets();
      const cancelled: PhotoPickCancelled = { kind: 'cancelled' };
      const m = new PhotoImportModel();
      m.connect(new ScriptedSource(cancelled, lines(SPECIMEN)), new StoreDetailSaver(store));
      m.connect(new ScriptedSource(picked(), lines(SPECIMEN)), new StoreDetailSaver(store));
      await m.start();
      expect(m.phase).assertEqual('review');
    });

    it('a_photo_with_labels_opens_the_review_and_nothing_is_saved_before_save', 0, async () => {
      const store = new FakeOwnerSecrets();
      const m = await model(new ScriptedSource(picked(), lines(SPECIMEN)), store);
      expect(m.phase).assertEqual('review');
      expect(m.drafts.map((d: PhotoDraft) => d.label + '=' + d.value).join('|'))
        .assertEqual('Surname=VOSSBERG|Date of birth=12.03.1994|Document number=L7X4K2P9R');
      expect(m.unused).assertEqual(1);
      expect(await saved(store)).assertEqual('');
    })

    it('save_keeps_the_owners_edits_renames_and_drops', 0, async () => {
      const store = new FakeOwnerSecrets();
      const m = await model(new ScriptedSource(picked(), lines(SPECIMEN)), store);
      m.setLabel(keyOf(m, 'Document number'), 'Passport number');
      m.setValue(keyOf(m, 'Surname'), 'Vossberg');
      m.toggle(keyOf(m, 'Date of birth'));
      expect(m.keptCount()).assertEqual(2);
      await m.save();
      expect(m.phase).assertEqual('saved');
      expect(m.saved).assertEqual(2);
      expect(await saved(store)).assertEqual('detail(Surname)=Vossberg|detail(Passport number)=L7X4K2P9R');
    })

    it('a_field_whose_label_was_cleared_is_not_saved_without_a_name', 0, async () => {
      const store = new FakeOwnerSecrets();
      const m = await model(new ScriptedSource(picked(), lines(SPECIMEN)), store);
      m.setLabel(keyOf(m, 'Surname'), ' ');
      await m.save();
      expect(await saved(store)).assertEqual('detail(Date of birth)=12.03.1994|detail(Document number)=L7X4K2P9R');
    })

    it('cancelling_the_picker_closes_the_import_without_an_error', 0, async () => {
      const c: PhotoPickCancelled = { kind: 'cancelled' };
      const m = await model(new ScriptedSource(c, lines(SPECIMEN)), new FakeOwnerSecrets());
      expect(m.phase).assertEqual('closed');
    })

    it('a_photo_that_cannot_be_read_says_so_and_one_without_fields_says_nothing_was_found', 0, async () => {
      const f: DetectorFailed = { kind: 'failed', message: 'decode' };
      const broken = await model(new ScriptedSource(picked(), f), new FakeOwnerSecrets());
      expect(broken.phase).assertEqual('failed');
      expect(broken.failure).assertEqual('unreadable');
      const plain = await model(new ScriptedSource(picked(), lines([line('Happy birthday!', [0, 0, 200, 30])])),
        new FakeOwnerSecrets());
      expect(plain.phase).assertEqual('nothing');
    })

    it('closing_drops_the_read_values', 0, async () => {
      const m = await model(new ScriptedSource(picked(), lines(SPECIMEN)), new FakeOwnerSecrets());
      m.close();
      expect(m.phase).assertEqual('closed');
      expect(m.drafts.length).assertEqual(0);
    })
  })
}

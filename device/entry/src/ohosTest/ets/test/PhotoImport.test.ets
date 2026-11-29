import { describe, it, expect } from '@ohos/hypium';
import { DetectorFailed, ImageTextLine, ImageTextRead, ImageTextResult, OwnerSecret } from 'blindfold_core';
import { FakeOwnerSecrets } from '../../../main/ets/vault/FakeOwnerSecrets';
import { PhotoDraft, PhotoImportModel, StoreDetailSaver } from '../../../main/ets/vault/PhotoImportModel';
import { PhotoPick, PhotoPickCancelled, PhotoPicked, PhotoSource } from '../../../main/ets/vault/PhotoSource';
import { chipSpot, fadedBoxes, fadesBack, PhotoProgress, ScanBox } from '../../../main/ets/vault/ScanBoxes';
import { MAX_SECRET_CHARS, SecretList } from '../../../main/ets/vault/OwnerSecrets';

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

// A card whose surname the OCR read as OSTERGAARD while the machine-readable lines spell OESTERGAARD (core fixture
// photo-vision-13): the zone disputes the name.
const DISPUTED: ImageTextLine[] = [
  line('SPECIMEN', [697, 18, 854, 53]),
  line('UTOPIA IDENTITY CARD', [29, 22, 390, 48]),
  line('Surname', [268, 95, 349, 118]),
  line('OSTERGAARD', [269, 121, 455, 152]),
  line('Given names', [268, 162, 383, 187]),
  line('MADS', [269, 190, 354, 219]),
  line('NO PHOTO', [57, 219, 165, 240]),
  line('Nationality', [617, 229, 718, 256]),
  line('Date of birth', [269, 231, 380, 254]),
  line('UTOPIAN', [620, 255, 754, 289]),
  line('21.11.1989', [269, 257, 416, 287]),
  line('Date of expiry', [618, 297, 744, 325]),
  line('Document number', [268, 298, 433, 322]),
  line('15Z87V9VY', [268, 324, 422, 354]),
  line('15.05.2031', [620, 325, 767, 357]),
  line('Address', [25, 372, 101, 396]),
  line('Nørregade 7, 1165 Eksempelby', [27, 399, 459, 432]),
  line('Synthetic specimen for a software demo. Not areal document.', [27, 439, 505, 463]),
  line('I<UT015Z87V9VY5<<<<<<<<<<', [32, 496, 527, 524]),
  line('8911218M3105157UT0<<<<<<<<<<<', [30, 541, 618, 571]),
  line('OESTERGAARD<<MADS<<<<<<<<<<<<<', [30, 588, 631, 617]),
];

// A card whose surname the OCR read as STRAUB; the zone says STRAUSS, so the field shows STRAUß (core fixture
// photo-vision-21, the phone's real read).
const CORRECTED: ImageTextLine[] = [
  line('SPECIMEN', [697, 18, 854, 53]),
  line('UTOPIA IDENTITY CARD', [29, 21, 391, 50]),
  line('Surname', [268, 95, 350, 118]),
  line('STRAUB', [267, 120, 380, 152]),
  line('Given names', [269, 163, 383, 186]),
  line('GRETA', [268, 189, 363, 220]),
  line('NO PHOTO', [57, 219, 165, 240]),
  line('Nationality', [617, 229, 718, 256]),
  line('Date of birth', [269, 231, 380, 254]),
  line('UTOPIAN', [620, 255, 754, 289]),
  line('21.06.1985', [269, 257, 415, 287]),
  line('Document number', [268, 297, 434, 322]),
  line('Date of expiry', [618, 297, 744, 325]),
  line('ZYPM4R05G', [268, 325, 435, 354]),
  line('23.05.2029', [619, 326, 767, 355]),
  line('Address', [25, 372, 101, 396]),
  line('Fährstraße 66, 28195 Musterstadt', [27, 396, 503, 430]),
  line('Synthetic specimen for a software demo. Not a real document.', [26, 439, 506, 464]),
  line('I<UTOZYPM4R05G6<<<<<<<<<<', [32, 496, 527, 524]),
  line('8506210F2905235UT0<<<<<<<', [31, 541, 530, 571]),
  line('STRAUSS<<GRETA<<<<<<<<<<<<<<<<', [31, 588, 631, 616]),
];

class ScriptedSource implements PhotoSource {
  private picked: PhotoPick;
  private result: ImageTextResult;

  constructor(picked: PhotoPick, result: ImageTextResult) {
    this.picked = picked;
    this.result = result;
  }

  setResult(result: ImageTextResult): void {
    this.result = result;
  }

  async pick(): Promise<PhotoPick> {
    return this.picked;
  }

  async read(uri: string, progress?: PhotoProgress): Promise<ImageTextResult> {
    if (progress !== undefined) {
      progress.size(1050, 660);
      for (const l of (this.result as ImageTextRead).lines ?? []) {
        progress.line(l);
      }
    }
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
    // House Rules opened after Agent Assistant reconnected the shared picker to its own ability, so "Add from
    // photo" on the other screen opened nothing. The screen in front passes its own picker.
    it('the_screen_in_front_opens_the_picker_even_after_another_screen_connected_its_own', 0, async () => {
      const store = new FakeOwnerSecrets();
      const dead: PhotoPickCancelled = { kind: 'cancelled' };
      const m = new PhotoImportModel();
      m.connect(new ScriptedSource(dead, lines(SPECIMEN)), new StoreDetailSaver(store));
      await m.start(new ScriptedSource(picked(), lines(SPECIMEN)));
      expect(m.phase).assertEqual('review');
    });

    // Choose another photo calls start() with no picker: it must reuse the one the import started with, not the
    // connected one of another screen.
    it('choose_another_photo_reuses_the_picker_the_import_started_with', 0, async () => {
      const store = new FakeOwnerSecrets();
      const dead: PhotoPickCancelled = { kind: 'cancelled' };
      const front = new ScriptedSource(picked(), lines([line('a landscape', [10, 10, 200, 40])]));
      const m = new PhotoImportModel();
      m.connect(new ScriptedSource(dead, lines(SPECIMEN)), new StoreDetailSaver(store));
      await m.start(front);
      expect(m.phase).assertEqual('nothing');
      front.setResult(lines(SPECIMEN));
      await m.start();
      expect(m.phase).assertEqual('review');
    });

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

    // The scan screen draws a box per line while reading and a labelled box over each kept field's value.
    it('every_line_read_becomes_a_box_on_the_photo_and_each_field_knows_where_its_value_is', 0, async () => {
      const m = await model(new ScriptedSource(picked(), lines(SPECIMEN)), new FakeOwnerSecrets());
      expect(m.seen.length).assertEqual(SPECIMEN.length);
      expect(m.photoRatio).assertEqual(1050 / 660);
      const surname = m.drafts.find((x: PhotoDraft) => x.label === 'Surname');
      const box = (surname as PhotoDraft).box as ScanBox;
      expect(Math.round(box.x * 1050)).assertEqual(268);
      expect(Math.round(box.y * 660)).assertEqual(121);
      expect(Math.round((box.x + box.w) * 1050)).assertEqual(414);
      expect(Math.round((box.y + box.h) * 660)).assertEqual(150);
    })

    it('a_two_line_value_gets_one_box_around_both_lines_and_an_edit_keeps_it', 0, async () => {
      const addr = [
        line('Address', [268, 360, 360, 384]),
        line('Hauptstrasse 12a', [268, 388, 440, 414]),
        line('80331 Muenchen', [268, 416, 430, 442]),
      ];
      const m = await model(new ScriptedSource(picked(), lines(addr)), new FakeOwnerSecrets());
      const d = m.drafts[0];
      expect(d.value).assertEqual('Hauptstrasse 12a, 80331 Muenchen');
      const box = d.box as ScanBox;
      expect(Math.round(box.y * 660)).assertEqual(388);
      expect(Math.round((box.y + box.h) * 660)).assertEqual(442);
      m.setValue(d.key, 'Elsewhere 1');
      m.setLabel(d.key, 'Home');
      expect((m.drafts[0].box as ScanBox).h).assertEqual(box.h);
    })

    // A chip sits on the printed label it replaces, never on another value; lines no field uses fade back.
    it('each_field_knows_its_printed_label_and_only_the_unused_lines_fade_back', 0, async () => {
      const m = await model(new ScriptedSource(picked(), lines(SPECIMEN)), new FakeOwnerSecrets());
      const surname = m.drafts.find((x: PhotoDraft) => x.label === 'Surname') as PhotoDraft;
      const label = surname.labelBox as ScanBox;
      expect(Math.round(label.y * 660)).assertEqual(95);
      expect(Math.round(label.x * 1050)).assertEqual(268);
      const birth = m.drafts.find((x: PhotoDraft) => x.label === 'Date of birth') as PhotoDraft;
      expect(Math.round((birth.labelBox as ScanBox).y * 660)).assertEqual(231);
      const kept: ScanBox[] = [];
      for (const d of m.drafts) {
        kept.push(d.box as ScanBox);
        kept.push(d.labelBox as ScanBox);
      }
      const faded = fadedBoxes(m.seen, kept);
      expect(faded.length).assertEqual(1); // SPECIMEN, the title
      expect(Math.round(faded[0].x * 1050)).assertEqual(697);
    })

    it('a_notice_on_the_card_stays_readable_while_title_and_machine_lines_fade', 0, async () => {
      expect(fadesBack('Synthetic specimen for a software demo. Not a real document.')).assertFalse();
      expect(fadesBack('UTOPIA IDENTITY CARD')).assertFalse(); // three words: kept
      expect(fadesBack('SPECIMEN')).assertTrue();
      expect(fadesBack('I<UTOL7X4K2P9R0<<<<<<<<<<<<<<<')).assertTrue();
      expect(fadesBack('NO PHOTO')).assertTrue();
    })

    it('a_label_chip_goes_beside_its_value_and_never_over_another_line', 0, async () => {
      const value = new ScanBox(0.25, 0.30, 0.15, 0.05);
      const label = new ScanBox(0.25, 0.25, 0.10, 0.04);
      const free = chipSpot(value, label, [value, label], 0.2, 0.07);
      expect(free.x > value.x + value.w).assertTrue();
      // Another line right of the value: the chip goes left of it, or over the label when that does not fit.
      const blocker = new ScanBox(0.45, 0.30, 0.2, 0.05);
      const next = chipSpot(value, label, [value, label, blocker], 0.2, 0.07);
      expect(next.x + next.w <= 0.45 || next.x < value.x).assertTrue();
      const edge = new ScanBox(0.05, 0.30, 0.15, 0.05);
      const over = chipSpot(edge, label, [edge, label, new ScanBox(0.21, 0.30, 0.3, 0.05)], 0.2, 0.07);
      expect(over.x).assertEqual(label.x);
    })

    // The reading screen lists each line as it is read, in the order of the boxes drawn on the photo.
    it('the_lines_listed_while_reading_are_the_lines_boxed_on_the_photo_in_the_same_order', 0, async () => {
      const m = await model(new ScriptedSource(picked(), lines(SPECIMEN)), new FakeOwnerSecrets());
      expect(m.texts.join('|')).assertEqual(SPECIMEN.map((l: ImageTextLine) => l.text).join('|'));
      expect(m.texts.length).assertEqual(m.seen.length);
      m.close();
      expect(m.texts.length).assertEqual(0);
    })

    it('a_name_the_zone_disputes_arrives_unticked_and_ticking_it_is_the_owners_choice', 0, async () => {
      const m = await model(new ScriptedSource(picked(), lines(DISPUTED)), new FakeOwnerSecrets());
      const surname = m.drafts.find((d: PhotoDraft) => d.label === 'Surname') as PhotoDraft;
      expect(surname.disputed).assertTrue();
      expect(surname.keep).assertFalse();
      const given = m.drafts.find((d: PhotoDraft) => d.label === 'Given names') as PhotoDraft;
      expect(given.keep).assertTrue(); // the zone confirms MADS
      expect(m.drafts.filter((d: PhotoDraft) => d.disputed).length).assertEqual(1);
      m.toggle(surname.key);
      expect((m.drafts.find((d: PhotoDraft) => d.label === 'Surname') as PhotoDraft).keep).assertTrue();
      m.setValue(surname.key, 'ØSTERGAARD'); // the owner corrected it: no longer in dispute
      expect((m.drafts.find((d: PhotoDraft) => d.label === 'Surname') as PhotoDraft).disputed).assertFalse();
    })

    it('a_name_the_zone_corrected_still_gets_its_box_and_label_chip_on_the_line_it_was_read_from', 0, async () => {
      const m = await model(new ScriptedSource(picked(), lines(CORRECTED)), new FakeOwnerSecrets());
      const surname = m.drafts.find((d: PhotoDraft) => d.label === 'Surname') as PhotoDraft;
      expect(surname.value).assertEqual('STRAUß');
      const box = surname.box as ScanBox;
      expect(box === undefined).assertFalse();
      expect(Math.round(box.x * 1050)).assertEqual(267); // the line "STRAUB" under the label
      expect(Math.round(box.y * 660)).assertEqual(120);
      expect(surname.labelBox === undefined).assertFalse();
      for (const d of m.drafts) {
        expect(d.box === undefined).assertFalse(); // every field of the card has a box
      }
    })

    it('closing_drops_the_photo_and_its_boxes', 0, async () => {
      const m = await model(new ScriptedSource(picked(), lines(SPECIMEN)), new FakeOwnerSecrets());
      expect(m.photoUri.length > 0).assertTrue();
      m.close();
      expect(m.photoUri).assertEqual('');
      expect(m.seen.length).assertEqual(0);
    })

    // One person's details at a time: the next judge's card must not leave the last judge's values beside theirs.
    it('importing_a_second_card_replaces_the_first_cards_details_with_the_same_labels', 0, async () => {
      const store = new FakeOwnerSecrets();
      const cardB = [
        line('Surname', [268, 95, 350, 118]),
        line('MUELLER', [268, 121, 414, 150]),
        line('Date of birth', [269, 231, 380, 255]),
        line('01.02.1980', [268, 255, 417, 288]),
        line('Document number', [268, 297, 433, 322]),
        line('Z9Y8X7W6V', [268, 323, 426, 352]),
      ];
      const a = await model(new ScriptedSource(picked(), lines(SPECIMEN)), store);
      await a.save();
      expect(await saved(store)).assertEqual(
        'detail(Surname)=VOSSBERG|detail(Date of birth)=12.03.1994|detail(Document number)=L7X4K2P9R');
      const b = await model(new ScriptedSource(picked(), lines(cardB)), store);
      expect(b.drafts.every((d: PhotoDraft) => b.replaces(d))).assertTrue();
      await b.save();
      expect(await saved(store)).assertEqual(
        'detail(Surname)=MUELLER|detail(Date of birth)=01.02.1980|detail(Document number)=Z9Y8X7W6V');
    })

    it('a_refused_value_in_the_second_card_keeps_the_first_cards_value_under_that_label', 0, async () => {
      const store = new FakeOwnerSecrets();
      const a = await model(new ScriptedSource(picked(), lines(SPECIMEN)), store);
      await a.save();
      const tooLong = 'X'.repeat(MAX_SECRET_CHARS + 1);
      const cardB = [
        line('Surname', [268, 95, 350, 118]),
        line('MUELLER', [268, 121, 414, 150]),
        line('Date of birth', [269, 231, 380, 255]),
        line(tooLong, [268, 255, 417, 288]),
      ];
      const b = await model(new ScriptedSource(picked(), lines(cardB)), store);
      expect(b.drafts.length).assertEqual(2);
      await b.save();
      expect(b.failure).assertEqual('not_saved');
      const kept = await saved(store);
      expect(kept.indexOf('detail(Date of birth)=12.03.1994') >= 0).assertTrue(); // A's value is still there
      expect(kept.indexOf('detail(Surname)=MUELLER') >= 0).assertTrue(); // the saved field before it was replaced
    })

    it('importing_the_same_card_again_says_nothing_is_replaced_and_keeps_one_copy', 0, async () => {
      const store = new FakeOwnerSecrets();
      const a = await model(new ScriptedSource(picked(), lines(SPECIMEN)), store);
      await a.save();
      const again = await model(new ScriptedSource(picked(), lines(SPECIMEN)), store);
      expect(again.drafts.some((d: PhotoDraft) => again.replaces(d))).assertFalse();
      await again.save();
      expect((await saved(store)).split('|').length).assertEqual(3);
    })

    it('closing_drops_the_read_values', 0, async () => {
      const m = await model(new ScriptedSource(picked(), lines(SPECIMEN)), new FakeOwnerSecrets());
      m.close();
      expect(m.phase).assertEqual('closed');
      expect(m.drafts.length).assertEqual(0);
    })
  })
}

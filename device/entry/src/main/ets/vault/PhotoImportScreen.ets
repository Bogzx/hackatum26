import { Theme } from '../ui/view/Theme';
import { MAX_LABEL_CHARS, MAX_SECRET_CHARS, SecretFailure } from './OwnerSecrets';
import { photoImport, PhotoDraft, PhotoImportModel } from './PhotoImportModel';
import { chipSpot, fadedBoxes, ScanBox } from './ScanBoxes';

// A label chip's height in vp: 14 is the most that leaves the value under a chip that sits over a crowded row readable.
const CHIP_H: number = 14;

class Copy {
  static readonly title: string = 'Add from photo';
  static readonly back: string = '‹ Back';
  static readonly picking: string = 'Choose a photo of a card or a document.';
  static readonly reading: string = 'Reading the photo on this phone';
  static readonly readingLines: string = 'lines read';
  static readonly neverSent: string = 'The photo is never sent.';
  static readonly reviewHint: string =
    'Fix or rename each field; only the ones you keep are saved, encrypted.';
  static readonly keep: string = 'Keep';
  static readonly label: string = 'Label';
  static readonly value: string = 'Value';
  static readonly checked: string = 'Matches the machine-readable lines';
  static readonly nothing: string = 'No labelled fields found in this photo.';
  static readonly disputed: string = 'Does not match the machine-readable lines.';
  static readonly replaces: string = 'Replaces the value saved under this label.';
  static readonly retake: string = 'Use a straight, sharp photo of the whole card.';
  static readonly unsure: string = 'Fields the phone is not sure about are not ticked.';
  static readonly unreadable: string = 'This photo could not be read.';
  static readonly another: string = 'Choose another photo';
  static readonly saving: string = 'Saving';
  static readonly done: string = 'Done';
  static readonly savedHint: string = 'The agent sees only a placeholder for each, and the phone types it only into ' +
    'a field with the same label; anywhere else it asks you first.';
}

function pct(fraction: number): string {
  return `${(fraction * 100).toFixed(2)}%`;
}

function secondsText(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

function unusedText(n: number): string {
  return n === 1 ? '1 line of the photo was not used.' : `${n} lines of the photo were not used.`;
}

function storeText(reason: SecretFailure): string {
  switch (reason) {
    case 'locked':
      return 'Not saved. Unlock the phone, then try again.';
    case 'unavailable':
      return 'Not saved. Secure storage is not available.';
    case 'too_long':
      return 'Not saved. A label or value is too long.';
    default:
      return 'Not saved. Secure storage failed.';
  }
}

// "Add from photo": the system picker, the on-device read, then a review where the owner keeps, fixes, renames or
// drops each field before anything is saved. The values are shown here because this is the owner's own screen;
// the agent never sees it unmasked.
@ComponentV2
export struct PhotoImportScreen {
  @Local model: PhotoImportModel = photoImport;
  @Local sweep: number = 0;
  private readScroller: ListScroller = new ListScroller();

  // Keeps the newest line of the reading list in view.
  @Monitor('model.texts')
  onTexts(): void {
    if (this.model.texts.length > 0) {
      this.readScroller.scrollToIndex(this.model.texts.length - 1, true);
    }
  }
  @Local photoW: number = 336; // the photo's width on screen in vp, to size chips as fractions of it

  private ratio(): number {
    return this.model.photoRatio > 0 ? this.model.photoRatio : 1.6;
  }

  private spot(d: PhotoDraft): ScanBox {
    const chipW = ((d.label.length > 0 ? d.label.length : 5) * 6.8 + 10) / this.photoW;
    const chipH = CHIP_H / (this.photoW / this.ratio());
    return chipSpot(d.box as ScanBox, d.labelBox, this.model.seen, chipW, chipH);
  }

  private faded(): ScanBox[] {
    const kept: ScanBox[] = [];
    for (const d of this.model.drafts) {
      if (d.keep && d.box !== undefined) {
        kept.push(d.box);
        if (d.labelBox !== undefined) {
          kept.push(d.labelBox);
        }
      }
    }
    return fadedBoxes(this.model.seen, kept);
  }

  @Builder
  Top() {
    Row({ space: 4 }) {
      Button(Copy.back)
        .id('photo_back')
        .fontSize(14)
        .height(40)
        .padding({ left: 0, right: 8 })
        .fontColor(Theme.accent)
        .backgroundColor(Color.Transparent)
        .onClick(() => this.model.close())
      Text(Copy.title).id('photo_title').fontSize(20).fontWeight(FontWeight.Bold).fontColor(Theme.text)
    }
    .width('100%')
    .padding({ left: 16, right: 16, top: 10, bottom: 4 })
    .backgroundColor(Theme.surface)
  }

  // A box on the photo: while reading, a 2 px accent outline with a light tint (brighter for the line being read now);
  // for a kept value (tint 0), a 1.5 px outline only, so the text under it stays readable.
  @Builder
  Box(b: ScanBox, tint: number, fadeMs: number) {
    Stack() {
      if (tint > 0) {
        Row().width('100%').height('100%').backgroundColor(Theme.accent).opacity(tint)
      }
    }
    .position({ x: pct(b.x), y: pct(b.y) })
    .width(pct(b.w))
    .height(pct(b.h))
    .border({ width: tint > 0 ? 2 : 1.5, color: Theme.accent, radius: 2 })
    .transition(TransitionEffect.OPACITY.animation({ duration: fadeMs }))
  }

  // The picked photo. While reading: a box over every line read so far (the newest brighter) and a sweep line. When
  // done: the lines no kept field uses fade back, each kept value has an outline box (no tint), and its label sits as a chip
  // beside its value. What moves: boxes and chips fade in (0.2 s), and while reading a 3 px line sweeps from the
  // top of the photo to the bottom every 1.6 s. Both stop when the read is done; every box is on screen without the
  // motion. The SDK has no call for the system's reduce-motion setting, so nothing here turns off with it.
  @Builder
  Photo(done: boolean) {
    Column() {
      Stack({ alignContent: Alignment.TopStart }) {
        Image(this.model.photoUri)
          .id('photo_image')
          .width('100%')
          .height('100%')
          .objectFit(ImageFit.Contain)
          .accessibilityText('The photo you picked')
        if (!done) {
          ForEach(this.model.seen.slice(0, -1), (b: ScanBox, i: number) => {
            this.Box(b, 0.2, 220)
          }, (_b: ScanBox, i: number) => `seen${i}`)
          if (this.model.seen.length > 0) {
            this.Box(this.model.seen[this.model.seen.length - 1], 0.5, 120)
          }
          Row()
            .width('100%')
            .height(3)
            .backgroundColor(Theme.accent)
            .opacity(0.8)
            .position({ x: 0, y: pct(this.sweep) })
        } else {
          ForEach(this.faded(), (b: ScanBox, i: number) => {
            Row()
              .position({ x: pct(b.x), y: pct(b.y) })
              .width(pct(b.w))
              .height(pct(b.h))
              .backgroundColor(Color.White)
              .opacity(0.75)
              .transition(TransitionEffect.OPACITY.animation({ duration: 400 }))
          }, (_b: ScanBox, i: number) => `faded${i}`)
          ForEach(this.model.drafts, (d: PhotoDraft) => {
            if (d.box !== undefined && d.keep) {
              this.Box(d.box, 0, 260)
              this.Chip(d)
            }
          }, (d: PhotoDraft) => `${d.key}:${d.keep}:${d.label}`)
        }
      }
      .width(done ? `${Math.min(100, this.ratio() * 68)}%` : `${Math.min(100, this.ratio() * 125)}%`)
      .aspectRatio(this.ratio())
      .onAreaChange((_old: Area, area: Area) => {
        this.photoW = Number(area.width);
      })
      .onAppear(() => {
        if (!done) {
          this.sweep = 0;
          animateTo({ duration: 1600, curve: Curve.Linear, iterations: -1 }, () => {
            this.sweep = 1;
          });
        }
      })
      .onDisAppear(() => {
        // The repeating animation ends with the reading Stack: a zero-length one resets the line.
        animateTo({ duration: 0 }, () => {
          this.sweep = 0;
        });
      })
    }
    .width('100%')
    .flexShrink(0)
    .alignItems(HorizontalAlign.Center)
    .padding(done ? { left: 4, right: 4, top: 8, bottom: 4 } : { left: 0, right: 0, top: 4, bottom: 4 })
  }

  // The field's label as a chip CHIP_H vp tall: beside its value where nothing else is printed, else over its printed label.
  @Builder
  Chip(d: PhotoDraft) {
    Text(d.label.length > 0 ? d.label : Copy.label)
      .fontSize(11)
      .fontWeight(FontWeight.Medium)
      .fontColor(Theme.onAccent)
      .backgroundColor(Theme.accent)
      .borderRadius(4)
      .padding({ left: 4, right: 4 })
      .height(CHIP_H)
      .maxLines(1)
      .textAlign(TextAlign.Center)
      .position({ x: pct(this.spot(d).x), y: pct(this.spot(d).y) })
      .transition(TransitionEffect.OPACITY.animation({ duration: 260, delay: 120 }))
  }

  @Builder
  Reading() {
    Column({ space: 8 }) {
      this.Photo(false)
      Row({ space: 8 }) {
        LoadingProgress().id('photo_loading').width(20).height(20).color(Theme.accent)
        Text(`${Copy.reading} · ${this.model.seen.length} ${Copy.readingLines}`)
          .id('photo_status')
          .fontSize(14)
          .fontColor(Theme.text)
      }
      Text(Copy.neverSent).id('photo_never_sent').fontSize(13).fontColor(Theme.muted)
      // What the phone has read so far, as text, newest at the bottom, in the order of the boxes on the photo.
      List({ scroller: this.readScroller, space: 3 }) {
        ForEach(this.model.texts, (t: string, i: number) => {
          ListItem() {
            Text(t)
              .fontFamily('monospace')
              .fontSize(13)
              .fontColor(i === this.model.texts.length - 1 ? Theme.text : Theme.muted)
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
              .width('100%')
              .transition(TransitionEffect.OPACITY.animation({ duration: 200 }))
          }
        }, (_t: string, i: number) => `read${i}`)
      }
      .id('photo_read_list')
      .scrollBar(BarState.Off)
      .enableScrollInteraction(false)
      .layoutWeight(1)
      .width('92%')
      .padding({ left: 12, right: 12, top: 8, bottom: 8 })
      .backgroundColor(Theme.surface)
      .borderRadius(Theme.radius)
    }
    .width('100%')
    .layoutWeight(1)
    .padding({ top: 4, bottom: 12 })
  }

  @Builder
  Waiting(text: string, hint: string) {
    Column({ space: 12 }) {
      LoadingProgress().id('photo_loading').width(36).height(36).color(Theme.accent)
      Text(text).id('photo_status').fontSize(16).fontColor(Theme.text).textAlign(TextAlign.Center)
      if (hint.length > 0) {
        Text(hint).fontSize(13).fontColor(Theme.muted).textAlign(TextAlign.Center)
      }
    }
    .width('100%')
    .layoutWeight(1)
    .justifyContent(FlexAlign.Center)
    .padding(24)
  }

  @Builder
  Message(text: string, hint: string) {
    Column({ space: 12 }) {
      Text(text).id('photo_status').fontSize(16).fontColor(Theme.text).textAlign(TextAlign.Center)
      if (hint.length > 0) {
        Text(hint).fontSize(13).fontColor(Theme.muted).textAlign(TextAlign.Center)
      }
      Button(Copy.another)
        .id('photo_retry')
        .fontSize(15)
        .height(44)
        .fontColor(Theme.onAccent)
        .backgroundColor(Theme.accent)
        .onClick(() => {
          this.model.start();
        })
    }
    .width('100%')
    .layoutWeight(1)
    .justifyContent(FlexAlign.Center)
    .padding(24)
  }

  @Builder
  Field(d: PhotoDraft, index: number) {
    Column({ space: 6 }) {
      Row({ space: 8 }) {
        TextInput({ text: d.label, placeholder: Copy.label })
          .id(`photo_label_${index}`)
          .accessibilityText(`${Copy.label} ${index + 1}`)
          .fontSize(13)
          .fontWeight(FontWeight.Medium)
          .fontColor(d.keep ? Theme.text : Theme.muted)
          .placeholderColor(Theme.muted)
          .backgroundColor(Theme.background)
          .borderRadius(8)
          .height(34)
          .layoutWeight(1)
          .maxLength(MAX_LABEL_CHARS)
          .onChange((text: string) => this.model.setLabel(d.key, text))
        Toggle({ type: ToggleType.Checkbox, isOn: d.keep })
          .id(`photo_keep_${index}`)
          .accessibilityText(`${Copy.keep} ${d.label}`)
          .selectedColor(Theme.accent)
          .width(24)
          .height(24)
          .onChange((on: boolean) => {
            if (on !== d.keep) {
              this.model.toggle(d.key);
            }
          })
      }
      .width('100%')
      TextInput({ text: d.value, placeholder: Copy.value })
        .id(`photo_value_${index}`)
        .accessibilityText(d.label.length > 0 ? d.label : Copy.value)
        .fontSize(16)
        .fontColor(d.keep ? Theme.text : Theme.muted)
        .backgroundColor(Theme.background)
        .borderRadius(8)
        .height(42)
        .maxLength(MAX_SECRET_CHARS)
        .onChange((text: string) => this.model.setValue(d.key, text))
      if (d.disputed) {
        Text(Copy.disputed).id(`photo_disputed_${index}`).fontSize(12).fontColor(Theme.warning)
      }
      if (this.model.replaces(d)) {
        Text(Copy.replaces).id(`photo_replaces_${index}`).fontSize(12).fontColor(Theme.warning)
      }
      if (d.checked) {
        Text(`✓ ${Copy.checked}`).id(`photo_checked_${index}`).fontSize(12).fontColor(Theme.accent)
      }
    }
    .alignItems(HorizontalAlign.Start)
    .width('100%')
    .padding(12)
    .backgroundColor(Theme.surface)
    .borderRadius(Theme.radius)
    .opacity(d.keep ? 1 : 0.6)
  }

  @Builder
  Review() {
    this.Photo(true)
    Text(`Read on this phone in ${secondsText(this.model.readMs)}. ${Copy.neverSent}`)
      .id('photo_privacy')
      .fontSize(13)
      .fontColor(Theme.text)
      .width('100%')
      .padding({ left: 16, right: 16, top: 2, bottom: 2 })
    if (this.model.retake) {
      Text(Copy.retake).id('photo_retake').fontSize(13).fontColor(Theme.danger).width('100%')
        .padding({ left: 16, right: 16, top: 2, bottom: 2 })
    }
    if (!this.model.retake && this.model.drafts.some((d: PhotoDraft) => !d.keep)) {
      Text(Copy.unsure).id('photo_unsure').fontSize(13).fontColor(Theme.muted).width('100%')
        .padding({ left: 16, right: 16, top: 2, bottom: 2 })
    }
    Text(Copy.reviewHint)
      .id('photo_hint')
      .fontSize(13)
      .fontColor(Theme.muted)
      .width('100%')
      .padding({ left: 16, right: 16, top: 2, bottom: 8 })
      .backgroundColor(Theme.surface)
    List({ space: 8 }) {
      ForEach(this.model.drafts, (d: PhotoDraft, index: number) => {
        ListItem() {
          this.Field(d, index)
        }
      }, (d: PhotoDraft) => `${d.key}:${d.keep}:${d.checked}`)
    }
    .id('photo_list')
    .width('100%')
    .layoutWeight(1)
    .padding({ left: 12, right: 12, top: 8, bottom: 8 })
    Column({ space: 8 }) {
      if (this.model.failure === 'not_saved') {
        Text(storeText(this.model.storeReason)).id('photo_notice').fontSize(13).fontColor(Theme.danger)
      } else if (this.model.unused > 0) {
        Text(unusedText(this.model.unused)).id('photo_unused').fontSize(12).fontColor(Theme.muted)
      }
      Button(this.model.phase === 'saving' ? Copy.saving : `Save ${this.model.keptCount()} of ${this.model.drafts.length}`)
        .id('photo_save')
        .fontSize(16)
        .height(44)
        .width('100%')
        .fontColor(this.model.canSave() ? Theme.onAccent : Theme.muted)
        .backgroundColor(this.model.canSave() ? Theme.accent : Theme.disabled)
        .enabled(this.model.canSave())
        .onClick(() => {
          this.model.save();
        })
    }
    .width('100%')
    .padding(16)
    .backgroundColor(Theme.surface)
  }

  @Builder
  Saved() {
    Column({ space: 12 }) {
      Text(this.model.saved === 1 ? 'Saved 1 detail' : `Saved ${this.model.saved} details`)
        .id('photo_saved')
        .fontSize(20)
        .fontWeight(FontWeight.Bold)
        .fontColor(Theme.text)
      Text(Copy.savedHint).fontSize(14).fontColor(Theme.muted).textAlign(TextAlign.Center)
      Button(Copy.done)
        .id('photo_done')
        .fontSize(16)
        .height(44)
        .width('100%')
        .fontColor(Theme.onAccent)
        .backgroundColor(Theme.accent)
        .onClick(() => this.model.close())
    }
    .width('100%')
    .layoutWeight(1)
    .justifyContent(FlexAlign.Center)
    .padding(24)
  }

  build() {
    Column() {
      this.Top()
      if (this.model.phase === 'picking') {
        this.Waiting(Copy.picking, '')
      } else if (this.model.phase === 'reading') {
        this.Reading()
      } else if (this.model.phase === 'review' || this.model.phase === 'saving') {
        this.Review()
      } else if (this.model.phase === 'nothing') {
        this.Message(Copy.nothing, Copy.retake)
      } else if (this.model.phase === 'failed') {
        this.Message(Copy.unreadable, '')
      } else if (this.model.phase === 'saved') {
        this.Saved()
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Theme.background)
  }
}

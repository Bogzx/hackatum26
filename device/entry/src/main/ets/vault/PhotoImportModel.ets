import { ImageTextLine, ImageTextRead, PhotoField, photoFields, PhotoFieldsRead } from 'blindfold_core';
import { PhotoPick, PhotoSource } from './PhotoSource';
import { knownLabel } from './KnownLabels';
import { fadesBack, labelBoxOf, PhotoProgress, ScanBox, scanBoxOf, valueBoxOf } from './ScanBoxes';
import { MAX_LABEL_CHARS, MAX_SECRET_CHARS, OwnerSecret, OwnerSecretStore, SecretFailed, SecretFailure, SecretList, SecretSaveResult } from './OwnerSecrets';

// closed: not shown. picking: the system picker is open. reading: OCR runs. review: the owner checks the fields.
// nothing: the photo had no label and value. failed: the photo could not be read (`reason`). saving, saved.
export type ImportPhase = 'closed' | 'picking' | 'reading' | 'review' | 'nothing' | 'failed' | 'saving' | 'saved';

// unreadable: the picker or the OCR failed. not_saved: the store refused a value (`storeReason`).
export type ImportFailure = 'unreadable' | 'not_saved';

// Saves one kept field as an owner detail: the value, named by its label.
export interface PhotoDetailSaver {
  // Saves the value under the label and removes the other values saved under that label (one value per label: the
  // card of the next person replaces the card of the last).
  saveDetail(label: string, value: string): Promise<SecretSaveResult>;
  // The details saved so far, to tell the owner which ones a save will replace.
  saved(): Promise<SavedDetail[]>;
}

export class SavedDetail {
  readonly label: string;
  readonly value: string;

  constructor(label: string, value: string) {
    this.label = label;
    this.value = value;
  }
}

function sameLabel(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

// One field read from the photo, as the owner is editing it. `checked`: a machine-readable zone confirmed it.
export class PhotoDraft {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly keep: boolean;
  readonly checked: boolean;
  readonly box: ScanBox | undefined; // where the value is on the photo, when a line of the photo matched
  readonly labelBox: ScanBox | undefined; // where its label is printed, when a line of the photo matched
  readonly disputed: boolean; // the machine-readable lines spell this name otherwise: the owner looks at it first

  constructor(key: string, label: string, value: string, keep: boolean, checked: boolean,
    box: ScanBox | undefined = undefined, labelBox: ScanBox | undefined = undefined,
    disputed: boolean = false) {
    this.key = key;
    this.label = label;
    this.value = value;
    this.keep = keep;
    this.checked = checked;
    this.box = box;
    this.labelBox = labelBox;
    this.disputed = disputed;
  }

  saveable(): boolean {
    return this.keep && this.label.trim().length > 0 && this.value.trim().length > 0;
  }
}

class ScanProgress implements PhotoProgress {
  private onSize: (w: number, h: number) => void;
  private onLine: (l: ImageTextLine) => void;

  constructor(onSize: (w: number, h: number) => void, onLine: (l: ImageTextLine) => void) {
    this.onSize = onSize;
    this.onLine = onLine;
  }

  size(width: number, height: number): void {
    this.onSize(width, height);
  }

  line(line: ImageTextLine): void {
    this.onLine(line);
  }
}

// The state behind "Add from photo": pick a photo, read it on the phone, let the owner keep, edit, rename or drop
// each field, then save the kept ones as owner details. Nothing is saved before the owner taps Save.
@ObservedV2
export class PhotoImportModel {
  @Trace phase: ImportPhase = 'closed';
  @Trace drafts: PhotoDraft[] = [];
  @Trace unused: number = 0; // lines of the photo that are neither a label nor a value
  @Trace failure: ImportFailure = 'unreadable';
  @Trace storeReason: SecretFailure = 'failed';
  @Trace saved: number = 0;
  @Trace photoUri: string = ''; // the picked photo, shown above the fields while this screen is open
  @Trace seen: ScanBox[] = []; // the lines read so far, as boxes on the photo
  @Trace texts: string[] = []; // the same lines' text, in the same order, for the list shown while reading
  @Trace photoRatio: number = 0; // width / height of the photo as read; 0 until the read has started
  @Trace readMs: number = 0;
  @Trace retake: boolean = false; // nothing was confirmed: the owner is told to take a straight, sharp photo
  private source: PhotoSource | undefined = undefined;
  private current: PhotoSource | undefined = undefined; // the picker the open import started with
  private saver: PhotoDetailSaver | undefined = undefined;
  private visit: number = 0; // answers that arrive after the screen was closed are dropped
  private made: number = 0;
  private already: SavedDetail[] = []; // the details saved when the photo was read

  // Called by the composition. `source` is the default picker; a screen passes its own to `start`.
  connect(source: PhotoSource, saver: PhotoDetailSaver): void {
    this.source = source;
    this.saver = saver;
  }

  isOpen(): boolean {
    return this.phase !== 'closed';
  }

  // `from`: the picker of the screen in front (it opens from that screen's ability). Without it, the picker this
  // import started with (Choose another photo), else the connected one.
  async start(from: PhotoSource | undefined = undefined): Promise<void> {
    const source = from ?? this.current ?? this.source;
    this.current = source;
    if (source === undefined) {
      return;
    }
    this.visit += 1;
    const visit = this.visit;
    this.drafts = [];
    this.seen = [];
    this.texts = [];
    this.photoUri = '';
    this.photoRatio = 0;
    this.readMs = 0;
    this.retake = false;
    this.saved = 0;
    this.failure = 'unreadable';
    this.phase = 'picking';
    const picked: PhotoPick = await source.pick();
    if (visit !== this.visit) {
      return;
    }
    if (picked.kind === 'cancelled') {
      this.close();
      return;
    }
    if (picked.kind !== 'ok') {
      this.fail('unreadable');
      return;
    }
    this.photoUri = picked.uri;
    this.phase = 'reading';
    let width = 0;
    let height = 0;
    const progress = new ScanProgress((w: number, h: number): void => {
      if (visit === this.visit && w > 0 && h > 0) {
        width = w;
        height = h;
        this.photoRatio = w / h;
      }
    }, (l: ImageTextLine): void => {
      const box = scanBoxOf(l.bounds, width, height, fadesBack(l.text));
      if (visit === this.visit && box !== undefined) {
        this.seen = this.seen.concat([box]);
        this.texts = this.texts.concat([l.text.trim()]);
      }
    });
    const began = Date.now();
    const read = await source.read(picked.uri, progress);
    if (visit !== this.visit) {
      return;
    }
    this.readMs = Date.now() - began;
    if (read.kind !== 'ok') {
      this.fail('unreadable');
      return;
    }
    const lines = (read as ImageTextRead).lines;
    const fields = photoFields(lines);
    this.unused = fields.leftover.length;
    if (fields.kind !== 'ok') {
      this.retake = true;
      this.phase = 'nothing';
      return;
    }
    this.drafts = (fields as PhotoFieldsRead).fields.map((f: PhotoField) => {
      this.made += 1;
      const value = valueBoxOf(f, lines, width, height);
      return new PhotoDraft(`photo${this.made}`, f.label, f.value, knownLabel(f.label) && !f.disputed, f.checked, value,
        labelBoxOf(f, lines, width, height, value), f.disputed);
    });
    this.already = this.saver === undefined ? [] : await this.saver.saved();
    if (visit !== this.visit) {
      return;
    }
    this.retake = !this.drafts.some((d: PhotoDraft) => d.keep);
    this.phase = 'review';
  }

  setLabel(key: string, label: string): void {
    this.drafts = this.drafts.map((d: PhotoDraft) => d.key === key ?
      new PhotoDraft(d.key, label.slice(0, MAX_LABEL_CHARS), d.value, d.keep, d.checked, d.box, d.labelBox, d.disputed) : d);
  }

  // An edited value is no longer what the zone confirmed.
  setValue(key: string, value: string): void {
    this.drafts = this.drafts.map((d: PhotoDraft) => d.key === key && d.value !== value ?
      new PhotoDraft(d.key, d.label, value.slice(0, MAX_SECRET_CHARS), d.keep, false, d.box, d.labelBox, false) : d);
  }

  toggle(key: string): void {
    this.drafts = this.drafts.map((d: PhotoDraft) => d.key === key ?
      new PhotoDraft(d.key, d.label, d.value, !d.keep, d.checked, d.box, d.labelBox, d.disputed) : d);
  }

  // Saving this field replaces a saved detail with the same label and another value.
  replaces(d: PhotoDraft): boolean {
    return d.saveable() && this.already.some((x: SavedDetail) => sameLabel(x.label, d.label) && x.value !== d.value.trim());
  }

  keptCount(): number {
    return this.drafts.filter((d: PhotoDraft) => d.saveable()).length;
  }

  canSave(): boolean {
    return this.phase === 'review' && this.keptCount() > 0;
  }

  // Saves every kept field; stops at the first value the store refuses and says why. Fields saved before it stay
  // saved (saving the same detail again changes nothing), so Save can simply be tapped again.
  async save(): Promise<void> {
    const saver = this.saver;
    if (saver === undefined || !this.canSave()) {
      return;
    }
    const visit = this.visit;
    this.phase = 'saving';
    let count = 0;
    for (const d of this.drafts.filter((x: PhotoDraft) => x.saveable())) {
      const r = await saver.saveDetail(d.label.trim(), d.value.trim());
      if (visit !== this.visit) {
        return;
      }
      if (r.kind === 'failed') {
        this.storeReason = (r as SecretFailed).reason;
        this.saved = count;
        this.failure = 'not_saved';
        this.phase = 'review';
        return;
      }
      count += 1;
    }
    this.saved = count;
    this.phase = 'saved';
  }

  // Closing drops the read values from the screen's state.
  close(): void {
    this.visit += 1;
    this.phase = 'closed';
    this.drafts = [];
    this.seen = [];
    this.texts = [];
    this.photoUri = '';
    this.unused = 0;
  }

  private fail(failure: ImportFailure): void {
    this.failure = failure;
    this.phase = 'failed';
  }
}

// The owner's secret store as the saver: each field becomes a detail named by its label.
export class StoreDetailSaver implements PhotoDetailSaver {
  private store: OwnerSecretStore;

  constructor(store: OwnerSecretStore) {
    this.store = store;
  }

  async saveDetail(label: string, value: string): Promise<SecretSaveResult> {
    const v = value.trim();
    const r = await this.store.save('detail', v, label);
    if (r.kind !== 'ok') {
      return r;
    }
    // Only after the new value is stored, so a refused save leaves the old one.
    const listed = await this.store.list();
    if (listed.kind === 'ok') {
      for (const x of (listed as SecretList).secrets) {
        if (x.kind === 'detail' && sameLabel(x.label ?? '', label) && x.value !== v) {
          await this.store.remove('detail', x.value, x.label);
        }
      }
    }
    return r;
  }

  async saved(): Promise<SavedDetail[]> {
    const listed = await this.store.list();
    if (listed.kind !== 'ok') {
      return [];
    }
    return (listed as SecretList).secrets.filter((x: OwnerSecret) => x.kind === 'detail')
      .map((x: OwnerSecret) => new SavedDetail(x.label ?? '', x.value));
  }
}

export const photoImport: PhotoImportModel = new PhotoImportModel();

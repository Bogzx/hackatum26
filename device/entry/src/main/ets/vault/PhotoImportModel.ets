import { ImageTextRead, PhotoField, photoFields, PhotoFieldsRead } from 'blindfold_core';
import { PhotoPick, PhotoSource } from './PhotoSource';
import { MAX_LABEL_CHARS, MAX_SECRET_CHARS, OwnerSecretStore, SecretFailed, SecretFailure, SecretSaveResult } from './OwnerSecrets';

// closed: not shown. picking: the system picker is open. reading: OCR runs. review: the owner checks the fields.
// nothing: the photo had no label and value. failed: the photo could not be read (`reason`). saving, saved.
export type ImportPhase = 'closed' | 'picking' | 'reading' | 'review' | 'nothing' | 'failed' | 'saving' | 'saved';

// unreadable: the picker or the OCR failed. not_saved: the store refused a value (`storeReason`).
export type ImportFailure = 'unreadable' | 'not_saved';

// Saves one kept field as an owner detail: the value, named by its label.
export interface PhotoDetailSaver {
  saveDetail(label: string, value: string): Promise<SecretSaveResult>;
}

// One field read from the photo, as the owner is editing it. `checked`: a machine-readable zone confirmed it.
export class PhotoDraft {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly keep: boolean;
  readonly checked: boolean;

  constructor(key: string, label: string, value: string, keep: boolean, checked: boolean) {
    this.key = key;
    this.label = label;
    this.value = value;
    this.keep = keep;
    this.checked = checked;
  }

  saveable(): boolean {
    return this.keep && this.label.trim().length > 0 && this.value.trim().length > 0;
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
  private source: PhotoSource | undefined = undefined;
  private saver: PhotoDetailSaver | undefined = undefined;
  private visit: number = 0; // answers that arrive after the screen was closed are dropped
  private made: number = 0;

  // Called once by the composition, before the screen is shown.
  connect(source: PhotoSource, saver: PhotoDetailSaver): void {
    this.source = source;
    this.saver = saver;
  }

  isOpen(): boolean {
    return this.phase !== 'closed';
  }

  async start(): Promise<void> {
    const source = this.source;
    if (source === undefined) {
      return;
    }
    this.visit += 1;
    const visit = this.visit;
    this.drafts = [];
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
    this.phase = 'reading';
    const read = await source.read(picked.uri);
    if (visit !== this.visit) {
      return;
    }
    if (read.kind !== 'ok') {
      this.fail('unreadable');
      return;
    }
    const fields = photoFields((read as ImageTextRead).lines);
    this.unused = fields.leftover.length;
    if (fields.kind !== 'ok') {
      this.phase = 'nothing';
      return;
    }
    this.drafts = (fields as PhotoFieldsRead).fields.map((f: PhotoField) => {
      this.made += 1;
      return new PhotoDraft(`photo${this.made}`, f.label, f.value, true, f.checked);
    });
    this.phase = 'review';
  }

  setLabel(key: string, label: string): void {
    this.drafts = this.drafts.map((d: PhotoDraft) => d.key === key ?
      new PhotoDraft(d.key, label.slice(0, MAX_LABEL_CHARS), d.value, d.keep, d.checked) : d);
  }

  // An edited value is no longer what the zone confirmed.
  setValue(key: string, value: string): void {
    this.drafts = this.drafts.map((d: PhotoDraft) => d.key === key && d.value !== value ?
      new PhotoDraft(d.key, d.label, value.slice(0, MAX_SECRET_CHARS), d.keep, false) : d);
  }

  toggle(key: string): void {
    this.drafts = this.drafts.map((d: PhotoDraft) => d.key === key ?
      new PhotoDraft(d.key, d.label, d.value, !d.keep, d.checked) : d);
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

  saveDetail(label: string, value: string): Promise<SecretSaveResult> {
    return this.store.save('detail', value, label);
  }
}

export const photoImport: PhotoImportModel = new PhotoImportModel();

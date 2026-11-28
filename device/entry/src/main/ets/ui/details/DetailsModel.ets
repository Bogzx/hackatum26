import {
  MAX_SECRET_CHARS, OwnerSecret, OwnerSecretStore, SecretFailed, SecretFailure, SecretKind, SecretList
} from '../../vault/OwnerSecrets';

export type ListState = 'loading' | 'ready' | 'failed';
export type NoticeState = 'none' | 'saving' | 'saved' | 'not_saved' | 'not_removed';

// A fixed run of dots: neither the value nor its length is on the screen until the owner asks.
export const HIDDEN_VALUE: string = '••••••••';

// One saved value. `shown`: the owner revealed it. `removing`: Remove was tapped once and waits for the second tap.
export class DetailRow {
  readonly key: string;
  readonly kind: SecretKind;
  readonly value: string;
  readonly shown: boolean;
  readonly removing: boolean;
  readonly label: string; // a detail's name; '' for the other kinds

  constructor(key: string, kind: SecretKind, value: string, shown: boolean, removing: boolean, label: string = '') {
    this.key = key;
    this.label = label;
    this.kind = kind;
    this.value = value;
    this.shown = shown;
    this.removing = removing;
  }

  text(): string {
    return this.shown ? this.value : HIDDEN_VALUE;
  }
}

// The state behind the "My details" screen.
@ObservedV2
export class DetailsModel {
  @Trace open: boolean = false;
  @Trace list: ListState = 'loading';
  @Trace rows: DetailRow[] = [];
  @Trace kind: SecretKind = 'name';
  @Trace draft: string = '';
  @Trace notice: NoticeState = 'none';
  @Trace reason: SecretFailure = 'failed'; // why, when `notice` is not_saved or not_removed
  private store: OwnerSecretStore | undefined = undefined;
  private visit: number = 0; // answers that arrive after the screen was closed are dropped
  private made: number = 0;

  // Called once by the composition, before the screen is shown.
  connect(store: OwnerSecretStore): void {
    this.store = store;
  }

  async show(): Promise<void> {
    this.open = true;
    this.list = 'loading';
    await this.load();
  }

  // Closing drops the real values from the screen's state.
  close(): void {
    this.visit += 1;
    this.open = false;
    this.rows = [];
    this.draft = '';
    this.notice = 'none';
  }

  select(kind: SecretKind): void {
    if (this.notice === 'saving' || kind === this.kind) {
      return;
    }
    this.kind = kind;
    this.notice = 'none';
  }

  edit(text: string): void {
    if (text === this.draft) {
      return;
    }
    this.draft = text.slice(0, MAX_SECRET_CHARS);
    if (this.notice !== 'saving') {
      this.notice = 'none';
    }
  }

  canSave(): boolean {
    return this.notice !== 'saving' && this.draft.trim().length > 0;
  }

  async save(): Promise<void> {
    const store = this.store;
    if (store === undefined || !this.canSave()) {
      return;
    }
    const visit = this.visit;
    this.notice = 'saving';
    const result = await store.save(this.kind, this.draft);
    if (visit !== this.visit) {
      return;
    }
    if (result.kind === 'failed') {
      this.reason = (result as SecretFailed).reason;
      this.notice = 'not_saved';
      return;
    }
    this.draft = '';
    this.notice = 'saved';
    await this.load();
  }

  toggle(key: string): void {
    this.rows = this.rows.map((r: DetailRow) => r.key === key ?
      new DetailRow(r.key, r.kind, r.value, !r.shown, false, r.label) : r);
  }

  // The first tap asks, the second removes.
  async remove(key: string): Promise<void> {
    const store = this.store;
    const row = this.rows.find((r: DetailRow) => r.key === key);
    if (store === undefined || row === undefined) {
      return;
    }
    if (!row.removing) {
      this.rows = this.rows.map((r: DetailRow) => new DetailRow(r.key, r.kind, r.value, r.shown, r.key === key, r.label));
      return;
    }
    const visit = this.visit;
    this.notice = 'none';
    const result = await store.remove(row.kind, row.value);
    if (visit !== this.visit) {
      return;
    }
    if (result.kind === 'failed') {
      this.reason = (result as SecretFailed).reason;
      this.notice = 'not_removed';
    }
    await this.load();
  }

  async load(): Promise<void> {
    const store = this.store;
    if (store === undefined) {
      this.list = 'failed';
      return;
    }
    const visit = this.visit;
    const result = await store.list();
    if (visit !== this.visit) {
      return;
    }
    if (result.kind === 'failed') {
      this.rows = [];
      this.list = 'failed';
      return;
    }
    this.rows = (result as SecretList).secrets.map((s: OwnerSecret) => {
      this.made += 1;
      return new DetailRow(`detail${this.made}`, s.kind, s.value, false, false, s.label ?? '');
    });
    this.list = 'ready';
  }
}

export const detailsModel: DetailsModel = new DetailsModel();

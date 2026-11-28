import { OwnerSecretsResult } from 'blindfold_core';
import {
  checkSecretValue, loadResultOf, OwnerSecret, OwnerSecretStore, SecretFailed, SecretKind, SecretList,
  SecretListResult, SecretNotFound, SecretRemoved, SecretRemoveResult, SecretSaved, SecretSaveResult, sortSecrets
} from './OwnerSecrets';

// In memory, for tests and screens that run without the secure store. Same validation as the real store.
export class FakeOwnerSecrets implements OwnerSecretStore {
  private items: OwnerSecret[] = [];

  async save(kind: SecretKind, value: string): Promise<SecretSaveResult> {
    const checked = checkSecretValue(value);
    if (typeof checked !== 'string') {
      return checked as SecretFailed;
    }
    if (this.indexOf(kind, checked) < 0) {
      const s: OwnerSecret = { kind: kind, value: checked };
      this.items.push(s);
    }
    const r: SecretSaved = { kind: 'ok' };
    return r;
  }

  async load(): Promise<OwnerSecretsResult> {
    return loadResultOf(await this.list());
  }

  async list(): Promise<SecretListResult> {
    const r: SecretList = { kind: 'ok', secrets: sortSecrets(this.items) };
    return r;
  }

  async remove(kind: SecretKind, value: string): Promise<SecretRemoveResult> {
    const i = this.indexOf(kind, value.trim());
    if (i < 0) {
      const nf: SecretNotFound = { kind: 'not_found' };
      return nf;
    }
    this.items.splice(i, 1);
    const r: SecretRemoved = { kind: 'ok' };
    return r;
  }

  private indexOf(kind: SecretKind, value: string): number {
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].kind === kind && this.items[i].value === value) {
        return i;
      }
    }
    return -1;
  }
}

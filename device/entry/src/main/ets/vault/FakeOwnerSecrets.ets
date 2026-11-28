import { OwnerSecretsResult } from 'blindfold_core';
import {
  checkSecretLabel, checkSecretValue, loadResultOf, makeSecret, OwnerSecret, OwnerSecretStore, sameSecret,
  SecretFailed, SecretKind, SecretList, SecretListResult, SecretNotFound, SecretRemoved, SecretRemoveResult,
  SecretSaved, SecretSaveResult, sortSecrets
} from './OwnerSecrets';

// In memory, for tests and screens that run without the secure store. Same validation as the real store.
export class FakeOwnerSecrets implements OwnerSecretStore {
  private items: OwnerSecret[] = [];

  async save(kind: SecretKind, value: string, label?: string): Promise<SecretSaveResult> {
    const checked = checkSecretValue(value);
    if (typeof checked !== 'string') {
      return checked as SecretFailed;
    }
    const named = checkSecretLabel(kind, label);
    if (typeof named !== 'string') {
      return named as SecretFailed;
    }
    if (this.indexOf(kind, checked, named) < 0) {
      this.items.push(makeSecret(kind, checked, named));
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

  async remove(kind: SecretKind, value: string, label?: string): Promise<SecretRemoveResult> {
    const i = this.indexOf(kind, value.trim(), label);
    if (i < 0) {
      const nf: SecretNotFound = { kind: 'not_found' };
      return nf;
    }
    this.items.splice(i, 1);
    const r: SecretRemoved = { kind: 'ok' };
    return r;
  }

  private indexOf(kind: SecretKind, value: string, label: string | undefined): number {
    for (let i = 0; i < this.items.length; i++) {
      if (sameSecret(this.items[i], kind, value, label)) {
        return i;
      }
    }
    return -1;
  }
}

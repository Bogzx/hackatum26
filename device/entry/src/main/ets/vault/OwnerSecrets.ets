// The owner's own values (name, IBAN, address, phone, email), saved once on the phone. The agent app's screen
// writes them; the agent reads them so they are always masked and can be typed where the field policy allows.
// Values never leave the device. The kinds and the value shape are core's; every store is also core's read port
// (OwnerSecrets.load), which the agent uses.

import {
  DetectorFailed, DetectorUnavailable, OwnerSecret, OwnerSecretKind, OwnerSecrets, OwnerSecretsLoaded,
  OwnerSecretsResult
} from 'blindfold_core';

export { OwnerSecret };

export type SecretKind = OwnerSecretKind;

export const SECRET_KINDS: SecretKind[] = ['name', 'iban', 'address', 'phone', 'email'];

// Longest value accepted, in characters (a postal address on one or several lines fits).
export const MAX_SECRET_CHARS = 256;

// empty / too_long: the value was refused before storage. unavailable: the secure store is missing or not running.
// locked: the device lock state does not allow access. denied: the store refused this app. failed: anything else.
export type SecretFailure = 'empty' | 'too_long' | 'unavailable' | 'locked' | 'denied' | 'failed';

export interface SecretSaved {
  kind: 'ok';
}

export interface SecretList {
  kind: 'ok';
  secrets: OwnerSecret[]; // in the order SECRET_KINDS lists the kinds, then in the order saved
}

export interface SecretRemoved {
  kind: 'ok';
}

export interface SecretNotFound {
  kind: 'not_found';
}

export interface SecretFailed {
  kind: 'failed';
  reason: SecretFailure;
  detail: string; // the store's error code and message, for logs; never contains a value
}

export type SecretSaveResult = SecretSaved | SecretFailed;
export type SecretListResult = SecretList | SecretFailed;
export type SecretRemoveResult = SecretRemoved | SecretNotFound | SecretFailed;

// Save adds a value of a kind (saving the same kind and value again changes nothing); remove deletes one.
// load (core's port) is list for the agent: unavailable when the store is missing, failed for anything else.
export interface OwnerSecretStore extends OwnerSecrets {
  save(kind: SecretKind, value: string): Promise<SecretSaveResult>;
  list(): Promise<SecretListResult>;
  remove(kind: SecretKind, value: string): Promise<SecretRemoveResult>;
}

export function secretFailed(reason: SecretFailure, detail: string): SecretFailed {
  const r: SecretFailed = { kind: 'failed', reason: reason, detail: detail };
  return r;
}

// The value as stored (trimmed), or the reason it is refused. Shared by every store so they accept the same values.
export function checkSecretValue(value: string): string | SecretFailed {
  const v = value.trim();
  if (v.length === 0) {
    return secretFailed('empty', 'empty value');
  }
  if (v.length > MAX_SECRET_CHARS) {
    return secretFailed('too_long', 'longer than ' + MAX_SECRET_CHARS + ' characters');
  }
  return v;
}

export function sortSecrets(secrets: OwnerSecret[]): OwnerSecret[] {
  const out: OwnerSecret[] = [];
  for (const k of SECRET_KINDS) {
    for (const s of secrets) {
      if (s.kind === k) {
        out.push(s);
      }
    }
  }
  return out;
}

// core's OwnerSecretsResult for a list result.
export function loadResultOf(r: SecretListResult): OwnerSecretsResult {
  if (r.kind === 'ok') {
    const ok: OwnerSecretsLoaded = { kind: 'ok', secrets: (r as SecretList).secrets };
    return ok;
  }
  const f = r as SecretFailed;
  const message = 'owner secrets ' + f.reason + ': ' + f.detail;
  if (f.reason === 'unavailable') {
    const u: DetectorUnavailable = { kind: 'unavailable', message: message };
    return u;
  }
  const failed: DetectorFailed = { kind: 'failed', message: message };
  return failed;
}

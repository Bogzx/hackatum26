// The owner's own values (name, IBAN, address, phone, email, and details: any other value named by its label, such
// as "Document number" from Add from photo), saved once on the phone. The agent app's screen
// writes them; the agent reads them so they are always masked and can be typed where the field policy allows.
// Values never leave the device. The kinds and the value shape are core's; every store is also core's read port
// (OwnerSecrets.load), which the agent uses.

import {
  DetectorFailed, DetectorUnavailable, OwnerSecret, OwnerSecretKind, OwnerSecrets, OwnerSecretsLoaded,
  OwnerSecretsResult
} from 'blindfold_core';

export { OwnerSecret };

export type SecretKind = OwnerSecretKind;

// The kinds the owner types in by hand.
export const SECRET_KINDS: SecretKind[] = ['name', 'iban', 'address', 'phone', 'email'];

// Every kind a store keeps: the hand-typed ones, then details (Add from photo).
export const STORED_KINDS: SecretKind[] = ['name', 'iban', 'address', 'phone', 'email', 'detail'];

// Longest value accepted, in characters (a postal address on one or several lines fits).
export const MAX_SECRET_CHARS = 256;

// Longest detail label accepted, in characters.
export const MAX_LABEL_CHARS = 48;

// empty / too_long: the value was refused before storage. unavailable: the secure store is missing or not running.
// locked: the device lock state does not allow access. denied: the store refused this app. failed: anything else.
export type SecretFailure = 'empty' | 'too_long' | 'unavailable' | 'locked' | 'denied' | 'failed';

export interface SecretSaved {
  kind: 'ok';
}

export interface SecretList {
  kind: 'ok';
  secrets: OwnerSecret[]; // in the order STORED_KINDS lists the kinds, then in the order saved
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

// Save adds a value of a kind (saving the same kind, value and label again changes nothing); a detail needs its
// label, the other kinds ignore it. remove deletes one; for a detail, a label given must match too.
// load (core's port) is list for the agent: unavailable when the store is missing, failed for anything else.
export interface OwnerSecretStore extends OwnerSecrets {
  save(kind: SecretKind, value: string, label?: string): Promise<SecretSaveResult>;
  list(): Promise<SecretListResult>;
  remove(kind: SecretKind, value: string, label?: string): Promise<SecretRemoveResult>;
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

// A detail's label as stored (trimmed), or the reason it is refused; '' for the other kinds, which have none.
export function checkSecretLabel(kind: SecretKind, label: string | undefined): string | SecretFailed {
  if (kind !== 'detail') {
    return '';
  }
  const l = (label ?? '').trim();
  if (l.length === 0) {
    return secretFailed('empty', 'empty label');
  }
  if (l.length > MAX_LABEL_CHARS) {
    return secretFailed('too_long', 'label longer than ' + MAX_LABEL_CHARS + ' characters');
  }
  return l;
}

// The secret for kind, value and label (stored form): a detail carries its label, the other kinds only the value.
export function makeSecret(kind: SecretKind, value: string, label: string): OwnerSecret {
  if (kind === 'detail') {
    const d: OwnerSecret = { kind: kind, value: value, label: label };
    return d;
  }
  const s: OwnerSecret = { kind: kind, value: value };
  return s;
}

// Whether a stored secret is the one named by kind, value and (for a detail, when given) label.
export function sameSecret(s: OwnerSecret, kind: SecretKind, value: string, label: string | undefined): boolean {
  if (s.kind !== kind || s.value !== value) {
    return false;
  }
  return kind !== 'detail' || label === undefined || (s.label ?? '') === label.trim();
}

export function sortSecrets(secrets: OwnerSecret[]): OwnerSecret[] {
  const out: OwnerSecret[] = [];
  for (const k of STORED_KINDS) {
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

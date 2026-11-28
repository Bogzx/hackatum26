import { asset } from '@kit.AssetStoreKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { util } from '@kit.ArkTS';
import { OwnerSecretsResult } from 'blindfold_core';
import {
  checkSecretLabel, checkSecretValue, loadResultOf, makeSecret, OwnerSecret, OwnerSecretStore, sameSecret,
  STORED_KINDS, SecretFailed, secretFailed,
  SecretFailure, SecretKind, SecretList, SecretListResult, SecretNotFound, SecretRemoved, SecretRemoveResult, SecretSaved,
  SecretSaveResult, sortSecrets
} from './OwnerSecrets';

// The owner's values in OpenHarmony Asset Store: each value is one asset, encrypted by the system's asset service
// with a key bound to this app, readable only by this bundle (the agent app and its accessibility extension).
// Not synced off the device and gone when the app is uninstalled. Labels (not encrypted) hold only the space
// and the kind; the alias is random, so nothing stored in the clear says anything about the value. A detail's label
// says what the value is ("Document number"), so it is encrypted with the value: its secret is the JSON
// {"label", "value"}.
//
// `space` keeps separate sets apart inside the one bundle: the app uses OWNER_SPACE, on-device tests their own.
export const OWNER_SPACE = 'owner';

class Stored {
  alias: Uint8Array;
  kind: SecretKind;

  constructor(alias: Uint8Array, kind: SecretKind) {
    this.alias = alias;
    this.kind = kind;
  }
}

export class AssetOwnerSecrets implements OwnerSecretStore {
  private space: string;

  constructor(space: string) {
    this.space = space;
  }

  async save(kind: SecretKind, value: string, label?: string): Promise<SecretSaveResult> {
    const checked = checkSecretValue(value);
    if (typeof checked !== 'string') {
      return checked as SecretFailed;
    }
    const named = checkSecretLabel(kind, label);
    if (typeof named !== 'string') {
      return named as SecretFailed;
    }
    try {
      const existing = await this.read();
      for (const s of existing) {
        if (sameSecret(s, kind, checked, named)) {
          const same: SecretSaved = { kind: 'ok' };
          return same;
        }
      }
      const attrs: asset.AssetMap = new Map();
      attrs.set(asset.Tag.ALIAS, bytes(this.space + '.' + kind + '.' + util.generateRandomUUID(false)));
      attrs.set(asset.Tag.SECRET, bytes(encode(makeSecret(kind, checked, named))));
      attrs.set(asset.Tag.ACCESSIBILITY, asset.Accessibility.DEVICE_FIRST_UNLOCKED);
      attrs.set(asset.Tag.SYNC_TYPE, asset.SyncType.NEVER);
      attrs.set(asset.Tag.DATA_LABEL_NORMAL_1, bytes(this.space));
      attrs.set(asset.Tag.DATA_LABEL_NORMAL_2, bytes(kind));
      await asset.add(attrs);
      const r: SecretSaved = { kind: 'ok' };
      return r;
    } catch (e) {
      return failure(e);
    }
  }

  async load(): Promise<OwnerSecretsResult> {
    return loadResultOf(await this.list());
  }

  async list(): Promise<SecretListResult> {
    try {
      const r: SecretList = { kind: 'ok', secrets: sortSecrets(await this.read()) };
      return r;
    } catch (e) {
      return failure(e);
    }
  }

  async remove(kind: SecretKind, value: string, label?: string): Promise<SecretRemoveResult> {
    const v = value.trim();
    try {
      for (const s of await this.stored()) {
        if (s.kind === kind && sameSecret(decode(s.kind, await this.secretOf(s.alias)), kind, v, label)) {
          const q: asset.AssetMap = new Map();
          q.set(asset.Tag.ALIAS, s.alias);
          await asset.remove(q);
          const r: SecretRemoved = { kind: 'ok' };
          return r;
        }
      }
      const nf: SecretNotFound = { kind: 'not_found' };
      return nf;
    } catch (e) {
      return failure(e);
    }
  }

  // Every value of this space, decrypted. Throws the store's error.
  private async read(): Promise<OwnerSecret[]> {
    const out: OwnerSecret[] = [];
    for (const s of await this.stored()) {
      out.push(decode(s.kind, await this.secretOf(s.alias)));
    }
    return out;
  }

  // The aliases and kinds of this space (attributes only: the store returns plaintext for one asset at a time).
  private async stored(): Promise<Stored[]> {
    const q: asset.AssetMap = new Map();
    q.set(asset.Tag.DATA_LABEL_NORMAL_1, bytes(this.space));
    q.set(asset.Tag.RETURN_TYPE, asset.ReturnType.ATTRIBUTES);
    let rows: asset.AssetMap[] = [];
    try {
      rows = await asset.query(q);
    } catch (e) {
      if ((e as BusinessError).code === asset.ErrorCode.NOT_FOUND) {
        return [];
      }
      throw e as Error;
    }
    const out: Stored[] = [];
    for (const row of rows) {
      const alias = row.get(asset.Tag.ALIAS) as Uint8Array;
      const kind = kindOf(text(row.get(asset.Tag.DATA_LABEL_NORMAL_2) as Uint8Array));
      if (alias !== undefined && kind !== undefined) {
        out.push(new Stored(alias, kind));
      }
    }
    return out;
  }

  private async secretOf(alias: Uint8Array): Promise<string> {
    const q: asset.AssetMap = new Map();
    q.set(asset.Tag.ALIAS, alias);
    q.set(asset.Tag.RETURN_TYPE, asset.ReturnType.ALL);
    const rows = await asset.query(q);
    return text(rows[0].get(asset.Tag.SECRET) as Uint8Array);
  }
}

class StoredDetail {
  label: string = '';
  value: string = '';
}

// The stored form of a secret: the value, or for a detail the JSON of its label and value.
function encode(s: OwnerSecret): string {
  if (s.kind !== 'detail') {
    return s.value;
  }
  const d = new StoredDetail();
  d.label = s.label ?? '';
  d.value = s.value;
  return JSON.stringify(d);
}

function decode(kind: SecretKind, stored: string): OwnerSecret {
  if (kind !== 'detail') {
    return makeSecret(kind, stored, '');
  }
  const d = JSON.parse(stored) as StoredDetail;
  return makeSecret(kind, d.value, d.label);
}

function kindOf(label: string): SecretKind | undefined {
  for (const k of STORED_KINDS) {
    if (k === label) {
      return k;
    }
  }
  return undefined;
}

function bytes(s: string): Uint8Array {
  return new util.TextEncoder().encodeInto(s);
}

function text(b: Uint8Array | undefined): string {
  if (b === undefined) {
    return '';
  }
  return util.TextDecoder.create('utf-8').decodeToString(b);
}

// Maps the store's error codes (asset.ErrorCode) to the reasons the screen shows.
export function reasonOf(code: number): SecretFailure {
  switch (code) {
    case asset.ErrorCode.SERVICE_UNAVAILABLE:
    case asset.ErrorCode.UNSUPPORTED:
    case 801: // capability not supported on this device
      return 'unavailable';
    case asset.ErrorCode.STATUS_MISMATCH:
      return 'locked';
    case asset.ErrorCode.PERMISSION_DENIED:
    case asset.ErrorCode.ACCESS_DENIED:
    case asset.ErrorCode.NOT_SYSTEM_APPLICATION:
      return 'denied';
    default:
      return 'failed';
  }
}

function failure(e: Object): SecretFailed {
  const err = e as BusinessError;
  const code = typeof err.code === 'number' ? err.code : -1;
  return secretFailed(reasonOf(code), 'asset ' + code + ': ' + (err.message ?? ''));
}

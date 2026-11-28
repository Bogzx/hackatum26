// The on-device vault: handle -> real value, per session, in memory. Values never leave the device.
// The same value seen again (on a later screen, in the task) gets the same handle.

import { compactIban } from './rules/iban';
import { digitsOf, ValueType } from './rules/span';
import { HandleInfo } from './wire';

export interface VaultEntry {
  handle: string;
  type: ValueType;
  value: string; // the first spelling seen
  originApp: string;
  originNode: number; // -1 for the task text
  originFieldKind: string;
}

export interface Origin {
  app: string;
  node: number;
  fieldKind: string;
}

export interface VaultHit {
  kind: 'ok';
  entry: VaultEntry;
}

export interface VaultMiss {
  kind: 'not_found';
}

export type VaultLookup = VaultHit | VaultMiss;

export class Vault {
  private byHandle: Map<string, VaultEntry> = new Map<string, VaultEntry>();
  private byKey: Map<string, string> = new Map<string, string>();
  private counters: Map<string, number> = new Map<string, number>();
  private order: string[] = [];

  // The handle for a value, issuing a new one the first time the value is seen.
  handleFor(type: ValueType, value: string, origin: Origin): string {
    const key = type + '\u0000' + normalize(type, value);
    const known = this.byKey.get(key);
    if (known !== undefined) {
      return known;
    }
    const n = (this.counters.get(type) ?? 0) + 1;
    this.counters.set(type, n);
    const handle = '<' + type + '_' + n + '>';
    const entry: VaultEntry = {
      handle: handle,
      type: type,
      value: value,
      originApp: origin.app,
      originNode: origin.node,
      originFieldKind: origin.fieldKind,
    };
    this.byHandle.set(handle, entry);
    this.byKey.set(key, handle);
    this.order.push(handle);
    return handle;
  }

  lookup(handle: string): VaultLookup {
    const entry = this.byHandle.get(handle);
    if (entry === undefined) {
      const miss: VaultMiss = { kind: 'not_found' };
      return miss;
    }
    const hit: VaultHit = { kind: 'ok', entry: entry };
    return hit;
  }

  // What the planner may know about the handles: name, type and origin app. No values.
  handleInfos(): HandleInfo[] {
    const out: HandleInfo[] = [];
    for (const h of this.order) {
      const e = this.byHandle.get(h);
      if (e !== undefined) {
        const info: HandleInfo = { handle: e.handle, type: e.type, originApp: e.originApp };
        out.push(info);
      }
    }
    return out;
  }

  handles(): string[] {
    return this.order.slice();
  }

  // Every real value in the vault (for canary checks on the device and in tests).
  values(): string[] {
    const out: string[] = [];
    for (const h of this.order) {
      const e = this.byHandle.get(h);
      if (e !== undefined) {
        out.push(e.value);
      }
    }
    return out;
  }
}

// Spellings of one value that should share a handle.
function normalize(type: ValueType, value: string): string {
  switch (type) {
    case 'IBAN':
      return compactIban(value);
    case 'CARD':
      return digitsOf(value);
    case 'PHONE':
      return (value.trim().charAt(0) === '+' ? '+' : '') + digitsOf(value);
    case 'EMAIL':
    case 'TEXT':
    case 'URL':
      return value.toLowerCase();
    default:
      return value;
  }
}

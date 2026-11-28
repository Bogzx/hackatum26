// The on-device vault: handle -> real value, per session, in memory. Values never leave the device.
// The same value seen again (on a later screen, in the task) gets the same handle. Each unknown word of the task
// has its own handle, and keeps it on every screen, so "Maria" in the task and "Maria Nowak" in a chat share one.

import { compactIban } from './rules/iban';
import { digitsOf, isFreeText, ValueType } from './rules/span';
import { HiddenValue } from './ports';
import { OwnerSecret } from './result';
import { HandleInfo, HandleSource } from './wire';

export interface VaultEntry {
  handle: string;
  type: ValueType;
  value: string; // the first spelling seen
  originApp: string;
  originNode: number; // -1 for the task text
  originFieldKind: string;
  source: HandleSource; // what masked the value first
  label: string; // an owner detail's label as the owner wrote it (the sink matches fields on it); '' otherwise
  wireLabel: string; // the same label masked, for the planner; '' otherwise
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
  private taskWords: Set<string> = new Set<string>(); // keys of the task's unknown words
  private taskSpelled: Set<string> = new Set<string>(); // task words no screen has shown yet
  private owner: OwnerSecret[] = []; // the owner's saved values: masked wherever they show up

  setOwnerSecrets(secrets: OwnerSecret[]): void {
    this.owner = secrets.slice();
  }

  ownerSecrets(): OwnerSecret[] {
    return this.owner;
  }

  // The handle for a value, issuing a new one the first time the value is seen. A value seen in a password field
  // keeps that origin whenever it was first seen elsewhere, so the password restriction is never lost.
  // Free text is keyed on the value alone: plain TEXT seen again with a tag (NAME, ADDRESS) takes the tag, and a
  // tag once given is never replaced, so a later screen can narrow where the value goes but never widen it.
  // `source` is recorded for a new value only: the first one that masked it keeps it.
  handleFor(type: ValueType, value: string, origin: Origin, source: HandleSource): string {
    const key = keyOf(type, value);
    const known = this.byKey.get(key);
    if (known !== undefined) {
      const entry = this.byHandle.get(known);
      if (entry !== undefined && origin.fieldKind === 'password') {
        entry.originFieldKind = 'password';
      }
      if (entry !== undefined && entry.type === 'TEXT' && type !== 'TEXT') {
        entry.type = type;
      }
      return known;
    }
    const prefix: ValueType = isFreeText(type) ? 'TEXT' : type;
    const n = (this.counters.get(prefix) ?? 0) + 1;
    this.counters.set(prefix, n);
    const handle = '<' + prefix + '_' + n + '>';
    const entry: VaultEntry = {
      handle: handle,
      type: type,
      value: value,
      originApp: origin.app,
      originNode: origin.node,
      originFieldKind: origin.fieldKind,
      source: source,
      label: '',
      wireLabel: '',
    };
    this.byHandle.set(handle, entry);
    this.byKey.set(key, handle);
    this.order.push(handle);
    return handle;
  }

  // An owner detail gets its handle before any screen shows it, so the planner can type it by its label.
  offerDetail(secret: OwnerSecret, maskedLabel: string): string {
    const origin: Origin = { app: '', node: -1, fieldKind: 'owner' };
    const handle = this.handleFor('DETAIL', secret.value.trim(), origin, 'owner');
    const entry = this.byHandle.get(handle);
    if (entry !== undefined) {
      entry.label = secret.label ?? '';
      entry.wireLabel = maskedLabel;
    }
    return handle;
  }

  // The handle for an unknown word of the task.
  handleForTaskWord(word: string, origin: Origin): string {
    const key = keyOf('TEXT', word);
    const handle = this.handleFor('TEXT', word, origin, 'rule');
    if (!this.taskWords.has(key)) {
      this.taskWords.add(key);
      this.taskSpelled.add(key);
    }
    return handle;
  }

  // The task's handle for a word a screen shows, or undefined when the task has no such word. The first screen
  // spelling replaces the task's ("maria" -> "Maria"), so restore types the name the way the app writes it.
  taskWordHandle(word: string): string | undefined {
    const key = keyOf('TEXT', word);
    if (!this.taskWords.has(key)) {
      return undefined;
    }
    const handle = this.byKey.get(key);
    if (handle !== undefined && this.taskSpelled.has(key)) {
      this.taskSpelled.delete(key);
      const entry = this.byHandle.get(handle);
      if (entry !== undefined) {
        entry.value = word;
      }
    }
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

  // What the planner may know about the handles: name, type, origin app and what masked it. No values.
  handleInfos(): HandleInfo[] {
    const out: HandleInfo[] = [];
    for (const h of this.order) {
      const e = this.byHandle.get(h);
      if (e !== undefined) {
        const info: HandleInfo = { handle: e.handle, type: e.type, originApp: e.originApp, source: e.source };
        if (e.wireLabel.length > 0) {
          info.label = e.wireLabel;
        }
        out.push(info);
      }
    }
    return out;
  }

  hiddenValues(): HiddenValue[] {
    const out: HiddenValue[] = [];
    for (const h of this.order) {
      const e = this.byHandle.get(h);
      if (e !== undefined) {
        const hidden: HiddenValue = { handle: e.handle, type: e.type, value: e.value, originApp: e.originApp };
        out.push(hidden);
      }
    }
    return out;
  }

  handles(): string[] {
    return this.order.slice();
  }

  // The free-text values (TEXT, NAME, ADDRESS), in the order first seen.
  freeTextValues(): string[] {
    const out: string[] = [];
    for (const h of this.order) {
      const e = this.byHandle.get(h);
      if (e !== undefined && isFreeText(e.type)) {
        out.push(e.value);
      }
    }
    return out;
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

function keyOf(type: ValueType, value: string): string {
  const family: ValueType = isFreeText(type) ? 'TEXT' : type;
  return family + '\u0000' + normalize(family, value);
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
      return value.toLowerCase();
    case 'URL':
      return urlKey(value);
    default:
      return value;
  }
}

const URL_SCHEME_PREFIX = '^[A-Za-z][A-Za-z0-9+.-]*://';

// Scheme and host are case-insensitive; user info, path, query and fragment are kept exactly, since
// "/Invoice/A" and "/invoice/a" can be different resources.
function urlKey(value: string): string {
  const m = new RegExp(URL_SCHEME_PREFIX).exec(value);
  const schemeEnd = m === null ? 0 : m[0].length;
  let end = value.length;
  for (const sep of ['/', '?', '#']) {
    const k = value.indexOf(sep, schemeEnd);
    if (k >= 0 && k < end) {
      end = k;
    }
  }
  const hostStart = value.lastIndexOf('@', end - 1) + 1;
  const start = hostStart > schemeEnd ? hostStart : schemeEnd;
  return value.substring(0, schemeEnd).toLowerCase() + value.substring(schemeEnd, start) +
    value.substring(start, end).toLowerCase() + value.substring(end);
}

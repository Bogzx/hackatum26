import { asset } from '@kit.AssetStoreKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { util } from '@kit.ArkTS';
import {
  MAX_NAMES, mergeNames, NameMemory, NameMemoryFailed, NameMemoryResult, NameMemoryWriteResult, NamesRemembered,
  NamesStored
} from 'blindfold_core';

// The names the phone remembers (core memory.ts), in OpenHarmony Asset Store like the owner's values: encrypted by
// the system's asset service with a key bound to this app, never synced, gone with the app. A secret holds at most
// about 1 KB, so the list (oldest first, one name per line) is cut into chunks of CHUNK_BYTES; each chunk is one asset,
// labelled in the clear only with the space and its index.
//
// `space` keeps sets apart inside the one bundle: the app uses NAMES_SPACE, on-device tests their own.
export const NAMES_SPACE = 'names';
const CHUNK_BYTES = 900;

class Chunk {
  alias: Uint8Array;
  index: number;

  constructor(alias: Uint8Array, index: number) {
    this.alias = alias;
    this.index = index;
  }
}

export class AssetNameMemory implements NameMemory {
  private space: string;

  constructor(space: string) {
    this.space = space;
  }

  async remembered(): Promise<NameMemoryResult> {
    try {
      const r: NamesRemembered = { kind: 'ok', names: await this.read() };
      return r;
    } catch (e) {
      return failure(e);
    }
  }

  async remember(names: string[]): Promise<NameMemoryWriteResult> {
    try {
      const known = await this.read();
      const merged = mergeNames(known, names, MAX_NAMES);
      if (merged.length === known.length && merged.every((n: string, i: number) => n === known[i])) {
        const same: NamesStored = { kind: 'ok' };
        return same;
      }
      for (const c of await this.chunks()) {
        const q: asset.AssetMap = new Map();
        q.set(asset.Tag.ALIAS, c.alias);
        await asset.remove(q);
      }
      let index = 0;
      for (const body of chunked(merged)) {
        const attrs: asset.AssetMap = new Map();
        attrs.set(asset.Tag.ALIAS, bytes(this.space + '.' + index + '.' + util.generateRandomUUID(false)));
        attrs.set(asset.Tag.SECRET, bytes(body));
        attrs.set(asset.Tag.ACCESSIBILITY, asset.Accessibility.DEVICE_FIRST_UNLOCKED);
        attrs.set(asset.Tag.SYNC_TYPE, asset.SyncType.NEVER);
        attrs.set(asset.Tag.DATA_LABEL_NORMAL_1, bytes(this.space));
        attrs.set(asset.Tag.DATA_LABEL_NORMAL_2, bytes(String(index)));
        await asset.add(attrs);
        index++;
      }
      const r: NamesStored = { kind: 'ok' };
      return r;
    } catch (e) {
      return failure(e);
    }
  }

  // Every remembered name, oldest first. Throws the store's error.
  private async read(): Promise<string[]> {
    const out: string[] = [];
    for (const c of await this.chunks()) {
      const q: asset.AssetMap = new Map();
      q.set(asset.Tag.ALIAS, c.alias);
      q.set(asset.Tag.RETURN_TYPE, asset.ReturnType.ALL);
      const rows = await asset.query(q);
      for (const line of text(rows[0].get(asset.Tag.SECRET) as Uint8Array).split('\n')) {
        if (line.length > 0) {
          out.push(line);
        }
      }
    }
    return out;
  }

  // The chunks of this space in index order (attributes only).
  private async chunks(): Promise<Chunk[]> {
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
    const out: Chunk[] = [];
    for (const row of rows) {
      const alias = row.get(asset.Tag.ALIAS) as Uint8Array;
      const index = parseInt(text(row.get(asset.Tag.DATA_LABEL_NORMAL_2) as Uint8Array), 10);
      if (alias !== undefined && !isNaN(index)) {
        out.push(new Chunk(alias, index));
      }
    }
    out.sort((a: Chunk, b: Chunk) => a.index - b.index);
    return out;
  }
}

// The names one per line, cut into bodies of at most CHUNK_BYTES (a name never spans two chunks).
function chunked(names: string[]): string[] {
  const out: string[] = [];
  let body = '';
  for (const n of names) {
    const next = body.length === 0 ? n : body + '\n' + n;
    if (bytes(next).length > CHUNK_BYTES && body.length > 0) {
      out.push(body);
      body = n;
    } else {
      body = next;
    }
  }
  if (body.length > 0) {
    out.push(body);
  }
  return out;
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

function failure(e: Object): NameMemoryFailed {
  const err = e as BusinessError;
  const code = typeof err.code === 'number' ? err.code : -1;
  const r: NameMemoryFailed = { kind: 'failed', message: 'asset ' + code + ': ' + (err.message ?? '') };
  return r;
}

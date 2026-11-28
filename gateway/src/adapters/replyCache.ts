// Content-addressed reply cache: the key is a hash of everything that shapes the reply.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CachedReply, ReplyCache } from '../ports';
import { writeFileAtomic } from './atomicFile';

export function cacheKey(parts: unknown): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

const KEY = /^[0-9a-f]{64}$/;

export class FileReplyCache implements ReplyCache {
  constructor(private readonly dir: string) {}

  async get(key: string): Promise<CachedReply | undefined> {
    if (!KEY.test(key)) return undefined;
    try {
      return JSON.parse(await readFile(join(this.dir, `${key}.json`), 'utf8')) as CachedReply;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
      throw error;
    }
  }

  async put(key: string, reply: CachedReply): Promise<void> {
    if (!KEY.test(key)) throw new Error('cache key must be a sha256 hex digest');
    await writeFileAtomic(join(this.dir, `${key}.json`), JSON.stringify(reply));
  }
}

export class MemoryReplyCache implements ReplyCache {
  readonly entries = new Map<string, CachedReply>();

  async get(key: string): Promise<CachedReply | undefined> {
    return this.entries.get(key);
  }

  async put(key: string, reply: CachedReply): Promise<void> {
    this.entries.set(key, reply);
  }
}

// Everything the cloud saw, one JSONL file per session under DATA_DIR/sessions. Appends for one
// session are serialized and each is a single write of one whole line.
import { appendFile, mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Clock, NewRecord, RecordEntry, Recorder, SessionSummary } from '../ports';

export const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
/** Bodies that failed validation have no trustworthy session id; they are kept here. */
export const REJECTED_SESSION = '_rejected';

function checkId(sessionId: string): void {
  if (!SESSION_ID.test(sessionId) && sessionId !== REJECTED_SESSION) {
    throw new Error('invalid session id');
  }
}

export function summarize(id: string, entries: RecordEntry[]): SessionSummary {
  const steps = new Set<number>();
  let blindfoldOff = false;
  for (const entry of entries) {
    if (entry.kind === 'request') {
      steps.add(entry.step);
      if (entry.blindfold === 'off') blindfoldOff = true;
    }
  }
  return {
    id,
    records: entries.length,
    steps: steps.size,
    blindfoldOff,
    updatedAt: entries.at(-1)?.at ?? '',
  };
}

export function parseJsonl(text: string): RecordEntry[] {
  const entries: RecordEntry[] = [];
  for (const line of text.split('\n')) {
    if (line === '') continue;
    try {
      entries.push(JSON.parse(line) as RecordEntry);
    } catch {
      entries.push({ seq: -1, at: '', kind: 'unreadable_line', step: -1, raw: line });
    }
  }
  return entries;
}

export class JsonlRecorder implements Recorder {
  private readonly queues = new Map<string, Promise<void>>();
  private readonly counts = new Map<string, number>();

  constructor(
    private readonly dir: string,
    private readonly clock: Clock,
  ) {}

  async append(sessionId: string, entry: NewRecord): Promise<void> {
    checkId(sessionId);
    const previous = this.queues.get(sessionId) ?? Promise.resolve();
    const next = previous.then(async () => {
      const path = this.path(sessionId);
      const seq = this.counts.get(sessionId) ?? (await this.read(sessionId))?.length ?? 0;
      const line = JSON.stringify({ seq, at: this.clock.now().toISOString(), ...entry });
      await mkdir(this.dir, { recursive: true });
      await appendFile(path, `${line}\n`, 'utf8');
      this.counts.set(sessionId, seq + 1);
    });
    this.queues.set(
      sessionId,
      next.catch(() => undefined),
    );
    await next;
  }

  async sessions(): Promise<SessionSummary[]> {
    let names: string[];
    try {
      names = await readdir(this.dir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
    const summaries: SessionSummary[] = [];
    for (const name of names) {
      if (!name.endsWith('.jsonl')) continue;
      const id = name.slice(0, -'.jsonl'.length);
      const entries = await this.session(id);
      if (entries !== undefined) summaries.push(summarize(id, entries));
    }
    return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async session(sessionId: string): Promise<RecordEntry[] | undefined> {
    if (!SESSION_ID.test(sessionId) && sessionId !== REJECTED_SESSION) return undefined;
    return this.read(sessionId);
  }

  private async read(sessionId: string): Promise<RecordEntry[] | undefined> {
    try {
      return parseJsonl(await readFile(this.path(sessionId), 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
      throw error;
    }
  }

  private path(sessionId: string): string {
    return join(this.dir, `${sessionId}.jsonl`);
  }
}

export class MemoryRecorder implements Recorder {
  readonly data = new Map<string, RecordEntry[]>();

  constructor(private readonly clock: Clock) {}

  async append(sessionId: string, entry: NewRecord): Promise<void> {
    checkId(sessionId);
    const entries = this.data.get(sessionId) ?? [];
    entries.push({ seq: entries.length, at: this.clock.now().toISOString(), ...entry });
    this.data.set(sessionId, entries);
  }

  async sessions(): Promise<SessionSummary[]> {
    return [...this.data.entries()].map(([id, entries]) => summarize(id, entries));
  }

  async session(sessionId: string): Promise<RecordEntry[] | undefined> {
    return this.data.get(sessionId);
  }
}

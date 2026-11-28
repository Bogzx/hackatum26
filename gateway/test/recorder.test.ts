import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { FakeClock } from '../src/adapters/clock';
import { JsonlRecorder } from '../src/adapters/recorder';
import { tempDir } from './helpers';

describe('JsonlRecorder', () => {
  it('keeps every line whole when many records arrive at once', async () => {
    const dir = await tempDir();
    const recorder = new JsonlRecorder(dir, new FakeClock());
    await Promise.all(
      Array.from({ length: 50 }, (_, i) => recorder.append('s1', { kind: 'request', step: i, blob: 'x'.repeat(5000) })),
    );
    const lines = (await readFile(join(dir, 's1.jsonl'), 'utf8')).trimEnd().split('\n');
    expect(lines).toHaveLength(50);
    const seqs = lines.map((line) => (JSON.parse(line) as { seq: number }).seq);
    expect(seqs).toEqual(Array.from({ length: 50 }, (_, i) => i));
  });

  it('continues numbering after a restart instead of reusing record numbers', async () => {
    const dir = await tempDir();
    await new JsonlRecorder(dir, new FakeClock()).append('s1', { kind: 'request', step: 1 });
    const again = new JsonlRecorder(dir, new FakeClock());
    await again.append('s1', { kind: 'request', step: 2 });
    expect((await again.session('s1'))?.map((entry) => entry.seq)).toEqual([0, 1]);
  });

  it('refuses a session id that would write outside the data directory', async () => {
    const recorder = new JsonlRecorder(await tempDir(), new FakeClock());
    await expect(recorder.append('../escape', { kind: 'request', step: 1 })).rejects.toThrow();
    expect(await recorder.session('../escape')).toBeUndefined();
  });
});

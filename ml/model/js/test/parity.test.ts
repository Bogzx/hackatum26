import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import chatListAnna from '../../../../core/test/fixtures/chat-list-anna.json';
import chatThreadAnna from '../../../../core/test/fixtures/chat-thread-anna.json';
import { Dump, loadDump } from '../../../../core/test/support/dump';
import { defaultWords } from '../../../../core/src/masker';
import { controlLabels, VOCAB } from '../../../../core/src/pii-encode';
import { nodeCandidates } from '../src/candidates';
import { encodeCandidate } from '../src/encode';
import { checkParity } from '../src/parity';

const words = defaultWords();
const screens = [chatListAnna, chatThreadAnna].map((d) => loadDump(d as Dump).screen);

describe('the train/serve parity check run at the gate checkout', () => {
  it('passes the ids ids-cli writes: they are the phone\'s, and the reference encoder agrees on every candidate', () => {
    const dir = mkdtempSync(join(tmpdir(), 'parity-'));
    writeFileSync(join(dir, 's.jsonl'), screens.map((s, i) => JSON.stringify({ screen: 's' + i, raw: s })).join('\n') + '\n');
    execFileSync('npx', ['tsx', 'src/ids-cli.ts', join(dir, 's.jsonl'), join(dir, 'out')], { stdio: 'pipe' });
    const bytes = readFileSync(join(dir, 'out.ids.bin'));
    const p = checkParity(screens, new Int32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4), words, VOCAB);
    expect(p.kind).toBe('ok');
  });

  it('fails ids built from a population the phone never sends (every word of a long screen, past the 48 cap)', () => {
    const old: number[] = [];
    for (const raw of screens) {
      const labels = controlLabels(raw);
      for (const nc of nodeCandidates(raw, words).filter((x) => !labels.has(x.node))) {
        const e = encodeCandidate(nc.candidate, words, VOCAB);
        if (e.kind === 'ok') old.push(...e.ids);
      }
    }
    const p = checkParity(screens, Int32Array.from(old), words, VOCAB);
    expect(p.kind).toBe('phone_differs');
  });
});

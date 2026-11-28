import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildPairs, PAIRS_DIR, serializePairs } from '../src/pairs/build';
import { build, serialize, TESTSET_DIR } from '../src/testset/build';
import { frozenWordList, liveWordList } from '../src/testset/wordlist';

// Core's word list grows: every word of every value in both frozen sets is now on it, so every flag the live
// list gives flips to true (core #161 did this to "repairs"). The factory is hoisted, so it imports what it needs.
vi.mock('../../core/src/masker', async (actual) => {
  const real = await actual<typeof import('../../core/src/masker')>();
  const fs = await import('node:fs');
  const added: string[] = [];
  for (const set of ['testset', 'pairs']) {
    for (const line of fs.readFileSync(new URL(`../${set}/nodes.jsonl`, import.meta.url), 'utf8').split('\n')) {
      const rec = line.trim() === '' ? undefined : (JSON.parse(line) as { spans?: { value: string }[] });
      for (const s of rec?.spans ?? []) added.push(...(s.value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []));
    }
  }
  const { WORDS_EN } = await import('../../core/src/data/words_en');
  const { WORDS_DE } = await import('../../core/src/data/words_de');
  const { WORDS_PL } = await import('../../core/src/data/words_pl');
  const { WORDS_UI } = await import('../../core/src/data/words_ui');
  const grown = new real.CommonWords([WORDS_EN, WORDS_DE, WORDS_PL, WORDS_UI, added.join(' ')]);
  return { ...real, defaultWords: () => grown };
});

const disk = (dir: string): string => readFileSync(join(dir, 'nodes.jsonl'), 'utf8');

describe('frozen sets and a changed word list', () => {
  it('builds both frozen sets byte for byte when core adds words, so a masker change cannot break eval', () => {
    const t = build(frozenWordList(disk(TESTSET_DIR)));
    const p = buildPairs(frozenWordList(disk(PAIRS_DIR)));
    if (t.kind !== 'ok' || p.kind !== 'ok') throw new Error('build failed');
    expect(serialize(t.built).nodes).toBe(disk(TESTSET_DIR));
    expect(serializePairs(p.built).nodes).toBe(disk(PAIRS_DIR));
  });

  it('does see the grown list when building a set before its freeze', () => {
    const p = buildPairs(liveWordList());
    if (p.kind !== 'ok') throw new Error('build failed');
    expect(serializePairs(p.built).nodes).not.toBe(disk(PAIRS_DIR));
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildDevhard, readSource, serializeDevhard } from '../src/devhard/build';
import { frozenWordList } from '../src/testset/wordlist';

const evalDir = join(import.meta.dirname, '..');

describe('hard development variants of real layouts', () => {
  it('keeps every source screen and scored node in every variant with stable app and layout identities', () => {
    const source = readSource(join(evalDir, 'realdev'));
    const built = buildDevhard(source, { variants: 2, seed: 41 });
    expect(built.screens).toHaveLength(source.screens.length * 2);
    expect(built.nodes).toHaveLength(source.nodes.length * 2);
    for (const screen of built.screens) {
      const original = source.screens.find((s) => s.screen === screen.sourceScreen)!;
      expect(screen.raw.app).toBe(original.raw.app);
      expect(screen.variant).toBeGreaterThanOrEqual(1);
      const layout = (nodes: typeof original.raw.nodes) => nodes.map(({ text, hint, ...n }) => n);
      expect(layout(screen.raw.nodes)).toEqual(layout(original.raw.nodes));
    }
  });

  it('moves every gold span with its new value without changing surrounding harmless text', () => {
    const source = readSource(join(evalDir, 'realdev'));
    const built = buildDevhard(source, { variants: 2, seed: 41 });
    const gaps = (n: typeof source.nodes[number]) => {
      let end = 0;
      const out = n.spans.map((s) => { const gap = n.text.slice(end, s.start); end = s.end; return gap; });
      return [...out, n.text.slice(end)];
    };
    for (const n of built.nodes) {
      const original = source.nodes.find((s) => s.screen === n.sourceScreen && s.node === n.node)!;
      expect(gaps(n)).toEqual(gaps(original));
      expect(n.spans.map((s) => s.type)).toEqual(original.spans.map((s) => s.type));
      expect(n.personal).toBe(n.spans.length > 0);
      for (const [i, span] of n.spans.entries()) {
        expect(n.text.slice(span.start, span.end)).toBe(span.value);
        expect(span.value).not.toBe(original.spans[i].value);
        expect(span.value.trim()).toBe(span.value);
        if (span.type === 'NAME' || span.type === 'ORG') expect(span.onWordList).toBe(true);
      }
      const screen = built.screens.find((s) => s.screen === n.screen)!;
      expect(screen.raw.nodes.find((r) => r.id === n.node)?.text).toBe(n.text);
    }
  });

  it('uses one replacement for a person across the title, message, and refreshed context on a screen', () => {
    const built = buildDevhard(readSource(join(evalDir, 'realdev')), { variants: 2, seed: 41 });
    for (const variant of [1, 2]) {
      const nodes = built.nodes.filter((n) => n.sourceScreen === 'chat-thread-1' && n.variant === variant);
      const title = nodes.find((n) => n.node === 3)!;
      const message = nodes.find((n) => n.node === 10)!;
      expect(message.spans.find((s) => s.type === 'NAME')?.value).toBe(title.text);
      expect(message.text).toContain(title.text);
      expect(nodes.find((n) => n.node === 2)?.context.after).toContain(title.text);
    }
  });

  it('also replaces private copies omitted by realdev deduplication instead of leaving old values in the raw screen', () => {
    const source = readSource(join(evalDir, 'realdev'));
    const review = source.screens.find((s) => s.screen === 'shop-review-2')!;
    const total = review.raw.nodes.find((n) => n.id === 13)!;
    expect(source.nodes.some((n) => n.screen === review.screen && n.node === total.id)).toBe(false);
    const built = buildDevhard(source, { variants: 2, seed: 41 });
    for (const variant of built.screens.filter((s) => s.sourceScreen === review.screen)) {
      expect(variant.raw.nodes.find((n) => n.id === total.id)?.text).not.toBe(total.text);
    }
  });

  it('is deterministic without mutating source labels and changes values when the seed changes', () => {
    const source = readSource(join(evalDir, 'realdev'));
    const original = JSON.stringify(source);
    const first = serializeDevhard(buildDevhard(source, { variants: 2, seed: 41 }));
    expect(serializeDevhard(buildDevhard(source, { variants: 2, seed: 41 }))).toEqual(first);
    expect(serializeDevhard(buildDevhard(source, { variants: 2, seed: 42 })).nodes).not.toBe(first.nodes);
    expect(JSON.stringify(source)).toBe(original);
  });

  it('rebuilds the published JSONL exactly with its recorded word-list flags and parses every variant', () => {
    const nodes = readFileSync(join(evalDir, 'devhard', 'nodes.jsonl'), 'utf8');
    const meta = JSON.parse(nodes.split('\n')[0]);
    const files = serializeDevhard(buildDevhard(readSource(join(evalDir, 'realdev')),
      { variants: meta.variants, seed: meta.seed }, frozenWordList(nodes)));
    expect(files.nodes).toBe(nodes);
    for (const file of ['screens', 'values'] as const) {
      expect(files[file]).toBe(readFileSync(join(evalDir, 'devhard', `${file}.${file === 'values' ? 'txt' : 'jsonl'}`), 'utf8'));
    }
    const screens = files.screens.trim().split('\n').map((line) => JSON.parse(line));
    expect(new Set(screens.map((s) => s.screen)).size).toBe(screens.length);
  });

  it('rejects invalid source offsets rather than publishing shifted private labels', () => {
    const source = readSource(join(evalDir, 'realdev'));
    const personal = source.nodes.find((n) => n.personal)!;
    personal.spans[0].end--;
    expect(() => buildDevhard(source, { variants: 2, seed: 41 })).toThrow(/span/);
  });
});

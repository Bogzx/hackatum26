import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { analyze, loadStudy, scorePolicy } from '../src/keys/analyze';

const evalDir = join(import.meta.dirname, '..');

describe('developer keys on the allowed development screens', () => {
  it('joins edited private text by preorder node id instead of losing it in a text match', () => {
    const study = loadStudy(evalDir);
    const name = study.nodes.find((n) => n.id === 'contact-1:17');
    expect(name).toMatchObject({ text: 'Camille Laurent', key: 'ContactDetail_displayNameText', personal: true });
    expect(study.nodes.find((n) => n.id === 'contact-1:25')?.key).toBe('');
    expect(study.nodes).toHaveLength(234);
  });

  it('keeps repeated template ids on separate nodes and exposes the literal false id for sensitivity analysis', () => {
    const study = loadStudy(evalDir);
    expect(study.nodes.filter((n) => n.screen === 'note-1' && n.key === 'false').map((n) => n.node)).toContain(5);
    expect(study.nodes.filter((n) => n.screen === 'note-1' && n.key === 'false').map((n) => n.node)).toContain(6);
    const result = analyze(study);
    expect(result.all.keyedPrivateNodes).toBe(29);
    expect(result.all.keyedHarmlessNodes).toBe(63);
    expect(result.withoutFalse.keyedPrivateNodes).toBe(24);
  });

  it('never calls exempting keyed private values an additive floor improvement', () => {
    const study = loadStudy(evalDir);
    const title = study.nodes.filter((n) => n.id === 'chat-thread-1:3');
    expect(scorePolicy(title, study.floor, 'floor').leaked).toBe(0);
    expect(scorePolicy(title, study.floor, 'add-unkeyed').leaked).toBe(0);
    expect(scorePolicy(title, study.floor, 'exempt-keyed').leaked).toBe(1);
    expect(scorePolicy(study.nodes, study.floor, 'add-unkeyed')).toMatchObject({
      values: 76, leaked: 3, harmless: 571, harmlessHidden: 341,
    });
    expect(scorePolicy(study.nodes, study.floor, 'exempt-keyed')).toMatchObject({
      values: 76, leaked: 43, harmless: 571, harmlessHidden: 51,
    });
  });

  it('does not claim an absolute 0.1 percent operating point when the floor already exceeds it', () => {
    const result = analyze(loadStudy(evalDir));
    expect(result.all.absolutePointOne).toBeNull();
    expect(result.all.incrementalPointOne.policy).toBe('floor');
    expect(result.all.incrementalPointOne.leaked).toBe(4);
    expect(result.loao.every((fold) => fold.selectedOnOtherApps === 'floor')).toBe(true);
  });

  it('measures train-real from its allowed raw dumps without inventing private labels', () => {
    const study = loadStudy(evalDir);
    expect(study.train.screens).toBe(42);
    expect(study.train.dumps).toBe(34);
    expect(study.train.textNodes).toBeGreaterThan(0);
    expect(study.train.keyedTextNodes).toBeLessThan(study.train.textNodes);
  });

  it('rejects shifted node ids instead of silently assigning a different component key to a private value', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b4-keys-'));
    try {
      mkdirSync(join(dir, 'realdev', 'dumps'), { recursive: true });
      const screen = JSON.parse(readFileSync(join(evalDir, 'realdev', 'screens.jsonl'), 'utf8').split('\n')[0]);
      screen.raw.nodes[3].id = 999;
      writeFileSync(join(dir, 'realdev', 'screens.jsonl'), JSON.stringify(screen));
      writeFileSync(join(dir, 'realdev', 'nodes.jsonl'), '{"kind":"meta"}');
      writeFileSync(join(dir, 'realdev', 'dumps', screen.from),
        readFileSync(join(evalDir, 'realdev', 'dumps', screen.from)));
      expect(() => loadStudy(dir)).toThrow(/Preorder join/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

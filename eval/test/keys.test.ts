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
    const labelled = readFileSync(join(evalDir, 'realdev', 'nodes.jsonl'), 'utf8').trim().split('\n')
      .map((line) => JSON.parse(line)).filter((n) => n.kind === 'node');
    expect(study.nodes.map((n) => n.id).sort()).toEqual(labelled.map((n) => n.id).sort());
  });

  it('keeps repeated template ids on separate nodes and exposes the literal false id for sensitivity analysis', () => {
    const study = loadStudy(evalDir);
    expect(study.nodes.filter((n) => n.screen === 'note-1' && n.key === 'false').map((n) => n.node)).toContain(5);
    expect(study.nodes.filter((n) => n.screen === 'note-1' && n.key === 'false').map((n) => n.node)).toContain(6);
    const result = analyze(study);
    expect(result.all.pKeyGivenPrivate).toBeGreaterThan(result.all.pKeyGivenHarmless!);
    expect(result.withoutFalse.keyedPrivateNodes).toBeLessThan(result.all.keyedPrivateNodes);
    expect(result.withoutFalse.keyedHarmlessNodes).toBeLessThan(result.all.keyedHarmlessNodes);
  });

  it('never calls exempting keyed private values an additive floor improvement', () => {
    const study = loadStudy(evalDir);
    const floor = scorePolicy(study.nodes, study.floor, 'floor');
    const add = scorePolicy(study.nodes, study.floor, 'add-unkeyed');
    const exempt = scorePolicy(study.nodes, study.floor, 'exempt-keyed');
    expect(add.leaked).toBeLessThanOrEqual(floor.leaked);
    expect(add.harmlessHidden).toBeGreaterThan(floor.harmlessHidden);
    expect(exempt.leaked).toBeGreaterThan(floor.leaked);
    expect(exempt.harmlessHidden).toBeLessThanOrEqual(floor.harmlessHidden);
    for (const score of [add, exempt]) {
      expect(score.values).toBe(floor.values);
      expect(score.harmless).toBe(floor.harmless);
    }
  });

  it('does not claim an absolute 0.1 percent operating point when the floor already exceeds it', () => {
    const result = analyze(loadStudy(evalDir));
    const floor = result.all.scores.find((s) => s.policy === 'floor')!;
    if (floor.fpr! > 0.001) expect(result.all.absolutePointOne).toBeNull();
    else expect(result.all.absolutePointOne?.fpr).toBeLessThanOrEqual(0.001);
    for (const point of [result.all, ...result.byApp]) {
      expect(point.incrementalPointOne.policy).toBe('floor');
      expect(point.atFloorBudget.policy).toBe('floor');
    }
    expect(result.all.incrementalPointOne.leaked).toBe(floor.leaked);
    expect(result.loao.every((fold) => fold.selectedOnOtherApps === 'floor')).toBe(true);
    expect(result.loao.reduce((sum, fold) => sum + fold.leaked, 0)).toBe(floor.leaked);
  });

  it('measures train-real from its allowed raw dumps without inventing private labels', () => {
    const study = loadStudy(evalDir);
    const screens = readFileSync(join(evalDir, 'train-real', 'screens.jsonl'), 'utf8').trim().split('\n')
      .map((line) => JSON.parse(line));
    expect(study.train.screens).toBe(screens.length);
    expect(study.train.dumps).toBe(new Set(screens.map((s) => s.from)).size);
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

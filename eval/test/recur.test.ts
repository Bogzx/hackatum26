import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultWords } from '../../core/src/masker';
import { frozenCandidates } from '../../scripts/ml/frozen_candidates';
import { floorOf, recurAll, systems, wordRecords, type Screenish } from '../src/recur/measure';
import { indexScreen, recurrence } from '../src/recur/recur';
import { lastScreenWords, SESSIONS } from '../src/recur/sessions';
import { REALDEV_DIR, TRAIN_REAL_DIR } from '../src/realdev/sets';
import { loadTestSet } from '../src/testset/load';
import { scoreNodes } from '../src/testset/score';
import type { Prediction } from '../src/testset/types';

const dev = loadTestSet(REALDEV_DIR);
const train = readFileSync(join(TRAIN_REAL_DIR, 'screens.jsonl'), 'utf8')
  .split('\n')
  .filter((l) => l.trim() !== '')
  .map((l) => JSON.parse(l) as Screenish);
const screen = (list: Screenish[], name: string): Screenish => list.find((s) => s.screen === name) as Screenish;
const session = (name: string) => lastScreenWords(SESSIONS.find((s) => s.name === name) ?? SESSIONS[0]);

describe('B8 recurrence measurement', () => {
  it('counts exactly the candidates the phone sends to the detector, so its rates have the right denominators', () => {
    const recs = wordRecords(dev, floorOf(dev));
    const scored = new Set(dev.nodes.map((n) => n.id));
    const phone = frozenCandidates(dev.screens, scored, defaultWords()).lines;
    expect(recs.filter((w) => w.kind === 'cand').length).toBe(phone.length);
  });

  it('finds a stock row label again on another contact detail page, in the same text, role and place', () => {
    const target = screen(dev.screens, 'contact-1').raw;
    const node = target.nodes.find((n) => n.text === 'Ringtone');
    if (node === undefined) throw new Error('contact-1 has no Ringtone row');
    const occ = indexScreen(target).get('ringtone')?.[0];
    if (occ === undefined) throw new Error('no occurrence');
    const r = recurrence('ringtone', occ, [indexScreen(screen(train, 'contact-saved-1').raw)]);
    expect([r.text, r.pos, r.nb]).toEqual([1, 1, 1]);
  });
});

describe('B8 systems at the floor\'s budget', () => {
  it('reports a detector as over budget, not matched, when even the floor alone hides more harmless words', () => {
    const floor = floorOf(dev);
    const recs = wordRecords(dev, floor);
    const tight = scoreNodes(dev.nodes, floor).harmlessHidden - 1;
    const s = systems(dev, floor, recs, recurAll(recs, new Map()), 'text', tight, new Map<string, Prediction>());
    expect([s.model?.kind, s.modelVeto?.kind]).toEqual(['over_budget', 'over_budget']);
  });
});

describe('the counter-case on one golden-path run', () => {
  it('sees the contact from the chat list again as the thread title (the rule "same text and role" would leak it)', () => {
    const anna = session('chat list -> Anna thread').filter((w) => w.value === 'Anna (neighbour)');
    expect(anna.length).toBeGreaterThan(0);
    expect(anna.every((w) => w.recur.text > 0)).toBe(true);
    expect(anna.every((w) => w.recur.pos === 0)).toBe(true);
  });

  it('does not let a saved contact vouch for itself when the same detail page is seen twice', () => {
    const marek = session('saved contact, twice').filter((w) => w.value === 'Marek Zielinski');
    expect(marek.every((w) => w.recur.pos > 0)).toBe(true);
    expect(marek.every((w) => w.recurDistinct.pos === 0)).toBe(true);
  });
});

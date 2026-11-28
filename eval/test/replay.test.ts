import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { RawScreen } from '../../core/src/result';
import type { TestNode, TestScreen } from '../src/testset/types';
import { SimulatedNameMemory } from '../src/replay/memory';
import { replay, type ReplaySession } from '../src/replay/replay';

const records = <T>(path: string): T[] => readFileSync(new URL(path, import.meta.url), 'utf8').trim().split('\n').map(x => JSON.parse(x));
const screens = records<TestScreen>('../realdev/screens.jsonl');
const nodes = records<TestNode>('../realdev/nodes.jsonl').filter(n => n.kind === 'node');
function strong(value: string): RawScreen {
  const raw = structuredClone(screens.find(s => s.screen === 'contact-new-1')!.raw);
  raw.nodes.find(n => n.id === 32)!.text = value;
  return raw;
}
function step(screen: string) {
  return { screen: screens.find(s => s.screen === screen)!, nodes: nodes.filter(n => n.screen === screen), phase: 'target' as const };
}

describe('session name memory', () => {
  it('captures a name slot, matches later across apps, and preserves whole-word boundaries', () => {
    const m = new SimulatedNameMemory();
    m.capture(strong('Mark'));
    expect(m.spans('MARK said hi; Market and Remark stay visible.')).toEqual([[0, 4]]);
    m.capture(strong('Camille Laurent'));
    expect(m.spans('😀 CAMILLE LAURENT!')).toEqual([[3, 18]]);
  });

  it('does not learn UI words or a name merely because it occurs in weak text', () => {
    const m = new SimulatedNameMemory();
    m.capture(strong('Settings'));
    m.capture(screens.find(s => s.screen === 'chat-thread-2')!.raw);
    expect(m.spans('Settings Penny Lord')).toEqual([]);
  });

  it('does not silently change whitespace or reveal a partial remembered name', () => {
    const m = new SimulatedNameMemory();
    m.capture(strong('Camille Laurent'));
    expect(m.spans('Camille  Laurent / Camille / Laurent')).toEqual([]);
    expect(m.spans('Camille Laurent and Camille Laurent')).toEqual([[0, 15], [20, 35]]);
  });

  it('uses only earlier screens, carries across apps, and resets between sessions', () => {
    const target = step('contact-1');
    const seed = { screen: { ...target.screen, screen: 'seed', raw: { ...strong('Camille Laurent'), app: 'synthetic.other' } }, nodes: [], phase: 'warmup' as const };
    const forward: ReplaySession = { id: 'forward', origin: 'test', steps: [seed, target] };
    const reverse: ReplaySession = { id: 'reverse', origin: 'test', steps: [target, seed] };
    const a = replay([forward, reverse]);
    const first = a.sessions[0].steps.find(s => s.screen === 'contact-1')!;
    const second = a.sessions[1].steps.find(s => s.screen === 'contact-1')!;
    expect(first.matches.some(m => m.name.toLowerCase() === 'camille laurent')).toBe(true);
    expect(second.matches).toEqual([]);
    expect(first.rule.leaked).toBeLessThanOrEqual(first.off.leaked);
    expect(first.rule.harmlessHidden).toBeGreaterThanOrEqual(first.off.harmlessHidden);
  });

  it('keeps labels and floor hiding unchanged while adding remembered masks', () => {
    const target = step('contact-1');
    const before = structuredClone(target);
    const seed = { screen: { ...target.screen, screen: 'seed', raw: strong('Camille Laurent') }, nodes: [], phase: 'warmup' as const };
    const result = replay([{ id: 'one', origin: 'test', steps: [seed, target] }]);
    expect(target).toEqual(before);
    expect(result.overall.rule.values).toBe(result.overall.off.values);
    expect(result.overall.rule.harmless).toBe(result.overall.off.harmless);
    expect(result.overall.rule.leaked).toBeLessThanOrEqual(result.overall.off.leaked);
    expect(result.overall.rule.harmlessHidden).toBeGreaterThanOrEqual(result.overall.off.harmlessHidden);
    expect(result.overall.atBudget).toBe(result.overall.rule.harmlessHidden <= result.overall.off.harmlessHidden);
  });
});

import { coherentSessions, readDevelopment, groupByApp, warmupSessions } from '../src/replay/sessions';
import { evaluatePredictions, predictionCorpus } from '../src/replay/model';
import * as scoring from '../src/testset/score';

it('does not score a model when the calibration scorer reports no operating point within budget', () => {
  const result = replay([{ id: 'budget', origin: 'test', steps: [step('settings-about')] }]);
  const corpus = predictionCorpus(result);
  const bundle = { encoding: 'm:name' as const, model: 'test', corpusSha256: corpus.sha256,
    predictions: corpus.rows.map(r => ({ id: r.id, spans: [] })) };
  // No remembered names: pass the preliminary memory check, then exercise the scorer's failure contract.
  expect(result.overall.rule.harmlessHidden).toBe(result.overall.off.harmlessHidden);
  const operating = vi.spyOn(scoring, 'atBudget').mockReturnValueOnce({ kind: 'over_budget', score: result.overall.rule });
  try {
    const evaluated = evaluatePredictions(result, bundle);
    expect(evaluated.status).toBe('memory-over-calibration-budget');
    expect(evaluated.threshold).toBeNull();
    expect(evaluated).not.toHaveProperty('score');
    expect(evaluated).not.toHaveProperty('metricPass');
  } finally {
    operating.mockRestore();
  }
});

it('builds coherent sessions from only the named development dumps with valid labels', () => {
  const sessions = coherentSessions();
  for (const session of sessions) for (const step of session.steps) {
    expect(step.screen.from).not.toContain('..');
    for (const node of step.nodes) for (const span of node.spans) {
      expect(node.text.slice(span.start, span.end)).toBe(span.value);
    }
  }
  expect(sessions.flatMap(s => s.steps).some(s => s.nodes.some(n => n.spans.some(g => g.value === 'Jonas Weber')))).toBe(true);
});

it('constructs warmup names without changing target data or their gold offsets', () => {
  const data = readDevelopment(new URL('../realdev/', import.meta.url).pathname);
  const sessions = groupByApp(data, 'realdev');
  const before = structuredClone(sessions);
  const warmed = warmupSessions(sessions, data);
  expect(sessions).toEqual(before);
  expect(warmed.flatMap(s => s.steps.filter(x => x.phase === 'target'))).toEqual(sessions.flatMap(s => s.steps));
  for (const session of warmed) {
    const firstTarget = session.steps.findIndex(s => s.phase === 'target');
    expect(session.steps.slice(firstTarget).every(s => s.phase === 'target')).toBe(true);
  }
});

it('rejects stale model corpora and calibrates a held-out app without its labels', () => {
  const session = { id: 'one', origin: 'test', steps: [step('contact-1'), step('settings-about')] };
  const result = replay([session]);
  const corpus = predictionCorpus(result);
  const bundle = { encoding: 'm:name' as const, model: 'test', corpusSha256: corpus.sha256,
    heldOutApp: 'com.ohos.contacts', predictions: corpus.rows.map(r => ({ id: r.id, spans: r.app === 'com.ohos.contacts' ? [{ start: 0, end: [...r.text].length, score: 0.7 }] : [] })) };
  const valid = evaluatePredictions(result, bundle);
  expect(valid.threshold).toBeNull(); // Held-out scores cannot propose the calibration threshold.
  const changed = structuredClone(result);
  for (const row of changed.rows.filter(r => r.node.app === 'com.ohos.contacts')) row.node.spans = [];
  expect(evaluatePredictions(changed, bundle).threshold).toBe(valid.threshold);
  expect(() => evaluatePredictions(result, { ...bundle, corpusSha256: 'wrong' })).toThrow(/corpus/);
  expect(() => evaluatePredictions(result, { ...bundle, predictions: [] })).toThrow(/Missing/);
});

it('does not turn Device name and Model name settings labels into remembered people', () => {
  const m = new SimulatedNameMemory();
  m.capture(screens.find(s => s.screen === 'settings-about')!.raw);
  expect(m.names()).toEqual([]);
});

it('counts a harmless use of a remembered name against the budget rather than exempting UI', () => {
  const target = structuredClone(step('contact-1'));
  const named = target.nodes.find(n => n.node === 17)!;
  named.spans = [];
  named.personal = false;
  const seed = { screen: { ...target.screen, screen: 'seed', raw: strong(named.text) }, nodes: [], phase: 'warmup' as const };
  const r = replay([{ id: 'collision', origin: 'controlled-relabel', steps: [seed, target] }]);
  expect(r.sessions[0].steps[1].matches.some(m => m.node === named.node)).toBe(true);
  expect(r.overall.rule.harmlessHidden).toBeGreaterThanOrEqual(r.overall.off.harmlessHidden);
  expect(r.overall.metricPass).toBe(false);
});

it('distinguishes repeated strong slots from genuinely weak downstream name uses', () => {
  const result = replay([{ id: 'contexts', origin: 'test', steps: [step('contact-new-1'), step('contact-1')] }]);
  expect(result.rows.find(r => r.node.node === 32)?.strongSlot).toBe(true);
  expect(result.rows.find(r => r.node.node === 17)?.strongSlot).toBe(false);
});

it('reports immediate-capture product behavior separately from delayed replay', () => {
  const session = { id: 'immediate', origin: 'test', steps: [step('contact-new-2')] };
  const delayed = replay([session]);
  const immediate = replay([session], () => new SimulatedNameMemory(), 'test-before', { captureTiming: 'before' });
  expect(delayed.sessions[0].steps[0].matches).toEqual([]);
  expect(immediate.sessions[0].steps[0].matches.some(m => m.name === 'Dawn Rivers')).toBe(true);
  expect(immediate.overall.rule.leaked).toBeLessThanOrEqual(delayed.overall.rule.leaked);
});

import { singleWordProbe } from '../src/replay/sessions';
it('keeps a single-name probe private in name contexts and harmless on a later UI row', () => {
  const probe = singleWordProbe(readDevelopment(new URL('../realdev/', import.meta.url).pathname));
  expect(probe.steps.slice(0, 2).every(s => s.nodes[0].spans[0].value === 'Will')).toBe(true);
  expect(probe.steps[2].nodes[0].spans).toEqual([]);
  const result = replay([probe]);
  expect(result.sessions[0].steps[1].matches.some(m => m.name === 'Will')).toBe(true);
  expect(result.sessions[0].steps[2].matches.some(m => m.name === 'Will')).toBe(true);
  expect(result.overall.rule.harmlessHidden).toBeGreaterThanOrEqual(result.overall.off.harmlessHidden);
});

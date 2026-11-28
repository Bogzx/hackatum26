import type { RawNode, RawScreen } from '../../../core/src/result';
import { floorHidden, type Aligned } from '../testset/floor';
import { scoreNodes, type Score } from '../testset/score';
import type { TestNode, TestScreen } from '../testset/types';
import { SimulatedNameMemory, isPersonNameSlot, type NameMemory, type Capture } from './memory';

export interface ReplayStep { screen: TestScreen; nodes: TestNode[]; phase: 'warmup' | 'target' }
export interface ReplaySession { id: string; origin: string; steps: ReplayStep[] }
export interface Comparison { off: Score; rule: Score; atBudget: boolean; metricPass: boolean }
export interface StepResult extends Comparison {
  screen: string; app: string; phase: string; captures: Capture[];
  matches: { node: number; start: number; end: number; name: string }[];
}
export interface EvaluatedNode { node: TestNode; off: boolean[]; rule: boolean[]; session: string; phase: string; screenKey: string; strongSlot: boolean; memorySpans: [number, number][] }
export interface ReplayOptions {
  captureTiming?: 'before' | 'after';
  floor?: (raw: RawScreen) => Map<number, Aligned>;
  mask?: (raw: RawScreen, memory: NameMemory) => Map<number, Aligned>;
  membership?: (raw: RawScreen, memory: NameMemory) => Map<number, [number, number][]>;
  candidates?: (raw: RawScreen, memory: NameMemory) => unknown[];
  strongSlot?: (node: RawNode, raw: RawScreen) => boolean;
}

export interface ReplayResult {
  implementation: string;
  overall: Comparison;
  targetOnly: Comparison;
  byApp: Record<string, Comparison>;
  sessions: { id: string; origin: string; overall: Comparison; steps: StepResult[] }[];
  rows: EvaluatedNode[];
  inputs: { key: string; raw: RawScreen; rememberedNames: string[]; candidates?: unknown[] }[];
}

export function compare(rows: EvaluatedNode[]): Comparison {
  const indexed = new Map(rows.map(r => [r.node.id, r]));
  if (indexed.size !== rows.length) throw new Error('Duplicate replay node IDs');
  const nodes = rows.map(r => r.node);
  const off = scoreNodes(nodes, n => indexed.get(n.id)!.off);
  const rule = scoreNodes(nodes, n => indexed.get(n.id)!.rule);
  const atBudget = rule.harmlessHidden <= off.harmlessHidden;
  return { off, rule, atBudget, metricPass: atBudget && rule.leaked < off.leaked };
}

export function replay(sessions: ReplaySession[], factory: () => NameMemory = () => new SimulatedNameMemory(),
  implementation = 'simulation: explicit-name-slots', options: ReplayOptions = {}): ReplayResult {
  const rows: EvaluatedNode[] = [];
  const inputs: ReplayResult['inputs'] = [];
  const results: ReplayResult['sessions'] = [];
  const sessionIds = new Set<string>();
  for (const session of sessions) {
    if (sessionIds.has(session.id)) throw new Error(`Duplicate session ${session.id}`);
    sessionIds.add(session.id);
    const memory = factory();
    const sessionRows: EvaluatedNode[] = [];
    const steps: StepResult[] = [];
    for (const [i, step] of session.steps.entries()) {
      const raw = step.screen.raw;
      const early = options.captureTiming === 'before' ? memory.capture(raw) : [];
      const screenKey = `${session.id}/${i}`;
      inputs.push({ key: screenKey, raw, rememberedNames: memory.names(), candidates: options.candidates?.(raw, memory) });
      const floor = (options.floor ?? floorHidden)(raw);
      const masked = options.mask?.(raw, memory);
      const membership = options.membership?.(raw, memory);
      const matches: StepResult['matches'] = [];
      const stepRows: EvaluatedNode[] = [];
      for (const source of step.nodes) {
        const rawNode = raw.nodes.find(n => n.id === source.node);
        if (!rawNode || rawNode.text !== source.text || source.app !== raw.app || source.screen !== step.screen.screen) {
          throw new Error(`Scored node differs from raw screen: ${source.id}`);
        }
        for (const gold of source.spans) {
          if (source.text.slice(gold.start, gold.end) !== gold.value) throw new Error(`Invalid gold span: ${source.id}`);
        }
        const aligned = floor.get(source.node);
        if (aligned?.kind !== 'ok') throw new Error(`Floor alignment failed: ${source.id}`);
        const off = aligned.hidden;
        const actual = masked?.get(source.node);
        if (masked && actual?.kind !== 'ok') throw new Error(`Core memory alignment failed: ${source.id}`);
        const rule = actual?.kind === 'ok' ? actual.hidden.slice() : off.slice();
        if (off.some((hidden, k) => hidden && !rule[k])) throw new Error(`Memory removed a floor mask: ${source.id}`);
        const memorySpans = membership ? membership.get(source.node) ?? [] : memory.spans(source.text);
        for (const [start, end] of memorySpans) {
          if (!masked) for (let k = start; k < end; k++) rule[k] = true;
          matches.push({ node: source.node, start, end, name: source.text.slice(start, end) });
        }
        stepRows.push({ node: { ...source, id: `${session.id}/${i}/${source.id}` }, off, rule, session: session.id, phase: step.phase, screenKey, strongSlot: (options.strongSlot ?? isPersonNameSlot)(rawNode, raw), memorySpans });
      }
      // Default is delayed capture; a core adapter explicitly selects product timing.
      const captures = options.captureTiming === 'before' ? early : memory.capture(raw);
      steps.push({ screen: step.screen.screen, app: raw.app, phase: step.phase, captures, matches, ...compare(stepRows) });
      sessionRows.push(...stepRows);
    }
    results.push({ id: session.id, origin: session.origin, overall: compare(sessionRows), steps });
    rows.push(...sessionRows);
  }
  return { implementation, overall: compare(rows), targetOnly: compare(rows.filter(r => r.phase === 'target')),
    byApp: Object.fromEntries([...new Set(rows.map(r => r.node.app))].sort().map(app => [app, compare(rows.filter(r => r.node.app === app))])),
    sessions: results, rows, inputs };
}

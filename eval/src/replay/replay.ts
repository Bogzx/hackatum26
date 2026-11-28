import type { RawScreen } from '../../../core/src/result';
import { floorHidden } from '../testset/floor';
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
export interface ReplayResult {
  implementation: string;
  overall: Comparison;
  targetOnly: Comparison;
  byApp: Record<string, Comparison>;
  sessions: { id: string; origin: string; overall: Comparison; steps: StepResult[] }[];
  rows: EvaluatedNode[];
  inputs: { key: string; raw: RawScreen; rememberedNames: string[] }[];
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
  implementation = 'simulation: explicit-name-slots'): ReplayResult {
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
      const screenKey = `${session.id}/${i}`;
      inputs.push({ key: screenKey, raw, rememberedNames: memory.names() });
      const floor = floorHidden(raw);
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
        const rule = off.slice();
        const memorySpans = memory.spans(source.text);
        for (const [start, end] of memorySpans) {
          for (let k = start; k < end; k++) rule[k] = true;
          matches.push({ node: source.node, start, end, name: source.text.slice(start, end) });
        }
        stepRows.push({ node: { ...source, id: `${session.id}/${i}/${source.id}` }, off, rule, session: session.id, phase: step.phase, screenKey, strongSlot: isPersonNameSlot(rawNode, raw), memorySpans });
      }
      // Capture AFTER scoring: the current screen cannot seed its own memory masks.
      const captures = memory.capture(raw);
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

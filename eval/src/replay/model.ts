import { createHash } from 'node:crypto';
import { atBudget, scoreNodes, systemHidden, type System } from '../testset/score';
import type { Prediction } from '../testset/types';
import { compare, type ReplayResult, type EvaluatedNode } from './replay';

export const HOLDS = ['org.oniroproject.oniro_appstore', 'com.ohos.settings', 'com.ohos.filemanager', 'com.ohos.contacts'];
export interface PredictionBundle {
  encoding: 'm:name'; model: string; corpusSha256: string;
  heldOutApp?: string; // absent = descriptive same-dev budget, NOT LOAO
  predictions: Prediction[];
}
export function predictionCorpus(result: ReplayResult) {
  // Text and memory masks only, never labels: changing held-out gold cannot affect input identity.
  const rows = result.rows.map(r => ({ id: r.node.id, app: r.node.app, text: r.node.text,
    session: r.session, phase: r.phase, screenKey: r.screenKey, node: r.node.node, memorySpans: r.memorySpans, floorHidden: r.off, ruleHidden: r.rule }));
  return { sha256: createHash('sha256').update(JSON.stringify({ rows, screens: result.inputs })).digest('hex'), rows, screens: result.inputs };
}
export function evaluatePredictions(result: ReplayResult, bundle: PredictionBundle) {
  const corpus = predictionCorpus(result);
  if (bundle.encoding !== 'm:name' || !bundle.model || bundle.corpusSha256 !== corpus.sha256) throw new Error('Mismatched model corpus or encoding');
  if (bundle.heldOutApp && !HOLDS.includes(bundle.heldOutApp)) throw new Error('Unknown LOAO app');
  const rows = new Map(result.rows.map(r => [r.node.id, r]));
  const predictions = new Map<string, Prediction>();
  for (const p of bundle.predictions) {
    const row = rows.get(p.id);
    if (!row || predictions.has(p.id)) throw new Error(`Unknown/duplicate prediction ${p.id}`);
    const length = [...row.node.text].length;
    for (const s of p.spans) {
      if (!Number.isInteger(s.start) || !Number.isInteger(s.end) || s.start < 0 || s.end <= s.start || s.end > length ||
        !Number.isFinite(s.score) || s.score < 0 || s.score > 1) throw new Error(`Invalid prediction span: ${p.id}`);
    }
    predictions.set(p.id, p);
  }
  for (const id of rows.keys()) if (!predictions.has(id)) throw new Error(`Missing prediction ${id}`);
  const calibration = result.rows.filter(r => !bundle.heldOutApp || r.node.app !== bundle.heldOutApp);
  const held = result.rows.filter(r => !bundle.heldOutApp || r.node.app === bundle.heldOutApp);
  if (!calibration.length || !held.length) throw new Error('Empty calibration/evaluation fold');
  const score = (rs: EvaluatedNode[], hidden: 'off' | 'rule') => scoreNodes(rs.map(r => r.node), n => rows.get(n.id)![hidden]);
  const floor = (n: EvaluatedNode['node']) => rows.get(n.id)!.rule;
  const budget = score(calibration, 'off').harmlessHidden;
  if (score(calibration, 'rule').harmlessHidden > budget) {
    return { status: 'memory-over-calibration-budget', model: bundle.model, heldOutApp: bundle.heldOutApp ?? null, threshold: null };
  }
  // Threshold candidates themselves come ONLY from calibration apps, never from held-out predictions.
  const system: System = { name: bundle.model, withFloor: true, predictions: new Map(calibration.map(r => [r.node.id, predictions.get(r.node.id)!])) };
  const chosen = atBudget(calibration.map(r => r.node), system, floor, budget);
  if (chosen.kind !== 'ok') {
    return { status: 'memory-over-calibration-budget', model: bundle.model, heldOutApp: bundle.heldOutApp ?? null, threshold: null };
  }
  const evalSystem = { ...system, predictions };
  const model = scoreNodes(held.map(r => r.node), systemHidden(evalSystem, floor, chosen.threshold));
  const baseline = compare(held);
  return { status: 'scored', model: bundle.model, heldOutApp: bundle.heldOutApp ?? null,
    threshold: Number.isFinite(chosen.threshold) ? chosen.threshold : null, thresholdMeaning: Number.isFinite(chosen.threshold) ? 'score >= threshold' : 'no model spans',
    calibrationBudget: budget, calibrationScore: chosen.score, score: model, baseline,
    atBudget: model.harmlessHidden <= baseline.off.harmlessHidden,
    metricPass: model.leaked < baseline.off.leaked && model.harmlessHidden <= baseline.off.harmlessHidden };
}

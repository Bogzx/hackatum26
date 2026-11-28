// The full-precision threshold of floor + model at a harmless-words budget, from the scorer's own atBudget. A budget
// the floor alone already breaks has no threshold: that is refused, never printed as a row without one.
import { TestSet } from '../../../../eval/src/testset/load';
import { atBudget, Hidden, scoreNodes } from '../../../../eval/src/testset/score';
import { Prediction } from '../../../../eval/src/testset/types';
import { parseBudget } from './budget';

export interface ThresholdRow {
  floorHarmlessHidden: number;
  budget: number;
  threshold: number | null; // null: no model span is needed (the floor alone fits the budget exactly at Infinity)
  valuesLeaked: number;
  values: number;
  exclClockLeaked: number;
  exclClockValues: number;
  wordNamesLeaked: number;
  harmlessHidden: number;
}

export type ThresholdResult =
  | { kind: 'ok'; row: ThresholdRow }
  | { kind: 'invalid_budget'; arg: string }
  | { kind: 'over_budget'; budget: number; floorHarmlessHidden: number };

export function thresholdAt(set: TestSet, floor: Hidden, predictions: Map<string, Prediction>,
  budgetArg: string): ThresholdResult {
  const floorHidden = scoreNodes(set.nodes, floor).harmlessHidden;
  const b = parseBudget(budgetArg, floorHidden);
  if (b.kind !== 'ok') {
    return { kind: 'invalid_budget', arg: b.arg };
  }
  const op = atBudget(set.nodes, { name: 'model', withFloor: true, predictions: predictions }, floor, b.budget);
  if (op.kind !== 'ok') {
    return { kind: 'over_budget', budget: b.budget, floorHarmlessHidden: floorHidden };
  }
  return { kind: 'ok', row: {
    floorHarmlessHidden: floorHidden, budget: b.budget, threshold: op.threshold === Infinity ? null : op.threshold,
    valuesLeaked: op.score.leaked, values: op.score.values,
    exclClockLeaked: op.score.clockFree.leaked, exclClockValues: op.score.clockFree.of,
    wordNamesLeaked: op.score.wordNames.leaked, harmlessHidden: op.score.harmlessHidden,
  } };
}

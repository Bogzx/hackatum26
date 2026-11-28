import { Planner, PlanRequest, PlanResult } from 'blindfold_core';
import { HiddenCounts } from '../bus/Messages';

// Passes every request to the real planner and keeps count of what masked the values behind its handles. A
// request lists every handle of the task so far, so the last one holds the task's counts. With Blindfold off it
// lists none.
export class HiddenTally implements Planner {
  private inner: Planner;
  private last: HiddenCounts = { total: 0, model: 0, image: 0 };

  constructor(inner: Planner) {
    this.inner = inner;
  }

  plan(request: PlanRequest): Promise<PlanResult> {
    this.last = {
      total: request.handles.length,
      model: request.handles.filter((h) => h.source === 'model').length,
      image: request.handles.filter((h) => h.source === 'image').length,
    };
    return this.inner.plan(request);
  }

  counts(): HiddenCounts {
    return this.last;
  }
}

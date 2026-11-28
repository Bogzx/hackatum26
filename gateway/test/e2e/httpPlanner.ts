// The host twin of the device's HttpPlanner: core's Planner port over HTTP to a running gateway.
import type { Planner } from '../../../core/src/ports';
import type { PlannerUnavailable, PlanResult } from '../../../core/src/result';
import type { PlanRequest, PlanResponse } from '../../../core/src/wire';

export class HttpPlanner implements Planner {
  constructor(private readonly url: string) {}

  async plan(request: PlanRequest): Promise<PlanResult> {
    try {
      const response = await fetch(`${this.url}/api/plan`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request),
      });
      return (await response.json()) as PlanResponse;
    } catch (error) {
      const unavailable: PlannerUnavailable = {
        kind: 'unavailable',
        message: error instanceof Error ? error.message : String(error),
      };
      return unavailable;
    }
  }
}

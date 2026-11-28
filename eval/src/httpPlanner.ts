// Core's Planner port over HTTP: what the device's planner adapter does, in Node, against an in-process gateway.
import type { Planner } from '../../core/src/ports';
import type { PlanResult } from '../../core/src/result';
import type { PlanRequest, PlanResponse } from '../../core/src/wire';

const TIMEOUT_MS = 120_000;

export class HttpPlanner implements Planner {
  constructor(private readonly baseUrl: string) {}

  async plan(request: PlanRequest): Promise<PlanResult> {
    let status = 0;
    let body: PlanResponse;
    try {
      const response = await fetch(`${this.baseUrl}/api/plan`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      status = response.status;
      body = (await response.json()) as PlanResponse;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { kind: 'unavailable', message: `gateway unreachable or not JSON (HTTP ${status}): ${message}` };
    }
    if (body.kind === 'action' || body.kind === 'error') return body;
    return { kind: 'unavailable', message: `gateway answered HTTP ${status} without a plan` };
  }
}

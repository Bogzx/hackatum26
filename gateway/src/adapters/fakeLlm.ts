// Scripted LlmClient for tests and the no-key demo profile.
import type { LlmCall, LlmClient, LlmResult } from '../ports';

/** A plain string is an ok reply with that content; anything else is returned as is. */
export type FakeStep = string | LlmResult;

export const NO_MODEL_REPLY = JSON.stringify({
  thought: 'No model is configured (PLANNER=fake).',
  action: { type: 'fail', reason: 'no model configured' },
});

export class FakeLlm implements LlmClient {
  readonly model = 'fake';
  readonly requestParams: Readonly<Record<string, unknown>> = {};
  readonly calls: LlmCall[] = [];
  private readonly steps: FakeStep[];
  private readonly costPerCall: number;

  /** Replies with `steps` in order, then repeats the last one. */
  constructor(steps: FakeStep[] = [NO_MODEL_REPLY], costPerCall = 0) {
    this.steps = steps;
    this.costPerCall = costPerCall;
  }

  worstCaseCostMicroUsd(): number {
    return this.costPerCall;
  }

  async complete(call: LlmCall): Promise<LlmResult> {
    this.calls.push(call);
    const step = this.steps[Math.min(this.calls.length, this.steps.length) - 1] ?? NO_MODEL_REPLY;
    if (typeof step !== 'string') return step;
    const requestText = JSON.stringify({ model: this.model, ...call });
    return {
      kind: 'ok',
      content: step,
      model: this.model,
      usage: { promptTokens: 0, completionTokens: 0 },
      costMicroUsd: this.costPerCall,
      exchanges: [{ requestText, status: 200, responseText: JSON.stringify({ content: step }) }],
    };
  }
}

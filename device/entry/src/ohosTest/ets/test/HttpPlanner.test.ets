import { describe, it, expect } from '@ohos/hypium';
import { PlanActionResponse, PlanErrorResponse, PlannerUnavailable } from 'blindfold_core';
import { parsePlanResponse } from '../../../main/ets/agent/HttpPlanner';

// The gateway's reply bodies, as captured from a running gateway (gateway/src/planner/plan.ts shapes). Each maps to
// one typed PlanResult, which decides how the task ends and what the phone shows.
const ACTION = '{"kind":"action","action":{"type":"fail","reason":"no model configured"},"thought":"No model is ' +
  'configured (PLANNER=fake).","usage":{"promptTokens":0,"completionTokens":0,"costMicroUsd":0,"cached":false}}';
const BAD_REQUEST = '{"kind":"error","code":"bad_request","message":"unknown protocol 2; expected 1"}';
const INVALID_PLAN = '{"kind":"error","code":"invalid_plan","message":"model reply invalid after one repair: action ' +
  'unknown_app at \\"app\\""}';
const SPEND_CAP = '{"kind":"error","code":"spend_cap","message":"spend cap reached","usage":{"promptTokens":0,' +
  '"completionTokens":0,"costMicroUsd":0,"cached":false}}';
const LLM_TIMEOUT = '{"kind":"error","code":"llm_timeout","message":"no reply within 20000 ms"}';

export default function httpPlannerTest() {
  describe('PlanReplyParsing', () => {
    it('an_action_reply_reaches_the_loop_with_its_thought_and_usage', 0, () => {
      const r = parsePlanResponse(ACTION);
      expect(r.kind).assertEqual('action');
      const a = r as PlanActionResponse;
      expect(a.action.type).assertEqual('fail');
      expect(a.thought.length > 0).assertTrue();
      expect(a.usage.cached).assertFalse();
    })

    it('each_gateway_error_code_ends_the_task_with_that_code', 0, () => {
      const bodies = [BAD_REQUEST, INVALID_PLAN, SPEND_CAP, LLM_TIMEOUT];
      const codes = ['bad_request', 'invalid_plan', 'spend_cap', 'llm_timeout'];
      for (let i = 0; i < bodies.length; i++) {
        const r = parsePlanResponse(bodies[i]);
        expect(r.kind).assertEqual('error');
        expect((r as PlanErrorResponse).code).assertEqual(codes[i]);
      }
    })

    it('an_unknown_error_code_or_a_broken_body_counts_as_gateway_unavailable', 0, () => {
      const broken = [
        '{"kind":"error","code":"teapot","message":"x"}',
        '<html><body>502 Bad Gateway</body></html>',
        '',
        'null',
        '[]',
        '{"kind":"action","thought":"no action"}',
        '{"kind":"action","action":"tap"}',
      ];
      for (const body of broken) {
        const r = parsePlanResponse(body);
        expect(r.kind).assertEqual('unavailable');
        expect((r as PlannerUnavailable).message.length > 0).assertTrue();
      }
    })
  })
}

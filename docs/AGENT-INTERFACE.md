# Plugging an agent into House Rules

The phone talks to its planner over two HTTP routes. An agent that serves them drives the phone and sees only
placeholders. The whole contract is `core/src/wire.ts`; a working agent in about 40 lines is
[examples/minimal-agent/agent.mjs](../examples/minimal-agent/agent.mjs).

## Routes
- `GET /api/health`: answer 200. The phone checks only the status code  to see the agent is reachable.
- `POST /api/plan`: one call per step. The body is a `PlanRequest`, the reply is one action.

Request (illustrative values, real shape: `PlanRequest` in core/src/wire.ts):

```json
{"protocol": 1, "sessionId": "s1", "step": 2, "task": "save the plumber Anna recommended in the chat as a contact",
 "blindfold": "on",
 "screen": {"app": "org.blindfold.fixture.chat", "nodes": [
   {"id": 14, "role": "Text", "text": "Our plumber: <TEXT_1> <TEXT_2>, <PHONE_1>", "hint": "",
    "bounds": [32, 410, 688, 520], "flags": [], "parent": 9}]},
 "apps": [{"app": "com.ohos.contacts", "label": "Contacts"}],
 "history": [{"step": 1, "action": {"type": "tap", "target": 21}, "outcome": "ok", "note": ""}],
 "handles": [{"handle": "<PHONE_1>", "type": "PHONE", "originApp": "org.blindfold.fixture.chat", "source": "rule"}]}
```

Reply: `{"kind": "action", "action": {...}, "thought": "...", "usage": {"promptTokens": 0, "completionTokens": 0,
"costMicroUsd": 0, "cached": false}}`, or `{"kind": "error", "code": "llm_failed", "message": "..."}`.

Actions: `tap`, `long_press` (`target`: a node id), `type` (`target`, `text`: words and placeholders mixed, e.g.
`"<TEXT_1> <TEXT_2>"`), `scroll` (`target`, or -1 for the screen, `direction`), `back`, `home`,
`open_app` (`app`: a bundle from `apps`), `wait` (`ms`, at most 3000), `done` (`summary`), `fail` (`reason`).

## What the phone guarantees
- The screen, the task's history and the handle list hold placeholders, never the values behind them.
- Every action is checked against the current screen before it runs; a bad one comes back as a step `outcome`.
- Whether a placeholder in a `type` action becomes the real value is decided on the phone by the sink policy,
  not by the agent.

## Pointing the phone at your agent
`hdc shell aa start -b org.blindfold.agent -a EntryAbility --ps task "<task>" --ps gateway http://10.0.2.2:8120`
(the emulator reaches the host at 10.0.2.2). Run the example with `node examples/minimal-agent/agent.mjs 8120`.
`gateway/test/e2e/minimal-agent.test.ts` runs it against the simulated phone and checks it never receives a value.

## Limits
- With `blindfold: "off"` the agent gets the raw screen text.
- Agents plug in only as an HTTP planner. An agent running on the phone itself would need a system service that
  is not built.
- Detection has gaps: on the frozen test set 8 of 160 private values get through (docs/EVAL.md).

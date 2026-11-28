# AI integration

The AI feature in Blindfold is a phone agent whose planner is a cloud language model. This document covers the
model, how one step runs, what leaves the phone, how data is handled, the limits and the validation. How we used AI
tools to build the project is in [AI_WORKFLOW.md](../AI_WORKFLOW.md).

Status on 2026-11-28 05:20 EET: **none of this is on main yet.** The text describes the build contract that the
code is being written against. Items marked TODO are filled in when the code lands. Where this differs from the
earlier design in [BLINDFOLD.md](idea/BLINDFOLD.md) (for example screenshots and on-device ML models, which this
build does not include), this document describes the build.

## Model

The planner is DeepSeek `deepseek-flash`, called through DeepSeek's OpenAI-compatible chat completions API. We chose
it because it is cheap and fast, and the loop calls it at every step. Only the gateway calls it; the API key is in
the gateway's environment and never on the phone.

The model sits behind the gateway's `LlmClient` interface, so another model can replace it without changing the
phone side. A custom model is a possible later step. A `FakeLlm` adapter runs tests and the demo profile that needs
no key.

## One step of the agent

1. The phone reads the foreground window through its accessibility extension.
2. The masker on the phone replaces private text with placeholders such as `<IBAN_1>` or `<TEXT_3>`.
3. The phone sends the task, the masked screen and the step history to the gateway (`POST /api/plan`).
4. The gateway validates the request, builds the prompt and calls the model.
5. The model answers with one JSON action, for example `tap`, `type`, `scroll`, `open_app`, `ask_user`, `done` or
   `fail`.
6. The gateway validates the action. If it is invalid, it asks the model once more with the validation error, then
   returns an `invalid_plan` error.
7. The phone validates the action again against the current masked screen: the target exists, the placeholders
   exist, the values are legal.
8. For `type`, the sink policy on the phone decides whether each real value may go into that field. If so, the value
   is restored on the phone and typed. If not, the step is recorded as refused and shown to the user.

The model proposes; code on the phone decides. The model never sees the mapping from placeholders to values and
cannot override the sink policy.

## What leaves the phone

With Blindfold on, each request contains:

| Sent | Notes |
|---|---|
| Task text | masked |
| Screen nodes: text and hint | masked |
| Screen nodes: id, role, position, flags, parent | as they are |
| Foreground app bundle name | as it is |
| Names and labels of installed apps | as they are, so the agent can open apps |
| Step history | earlier actions, outcomes and notes |
| Placeholder list | handle, type and origin app, never the value |

The masker is default-deny at the level of single words. Rules first find IBANs, card numbers, email addresses,
phone numbers, URLs, dates, money amounts and other digit runs. Every other word passes only if it is on a bundled
list of common English, German and Polish words and is not on the first-name list or the sensitive-terms list.
Anything else becomes a placeholder. Button labels and titles go through the same filter.

Never sent: the real values behind placeholders, the vault that maps placeholders to values (it lives in memory on
the phone, per session), and screenshots (this build reads the accessibility tree only).

With Blindfold off, which exists for the demo comparison, the screen text and task are sent raw. The gateway panel
shows these requests with a red banner.

## Data handling

The gateway runs on the demo laptop and binds to `127.0.0.1`. The emulator reaches it at `10.0.2.2`.

- It records every request body as received, and the exact request to the model and its reply, in JSONL files under
  its data directory. The panel at `/` reads these so anyone can search what the cloud side received.
- It keeps a reply cache and a cost ledger in the same directory.
- It sends no data to any logging or analytics service. The only outside call is to the model provider.
- With Blindfold off, the recordings contain the raw values. Use made-up data only.
- The model provider receives the prompt. Its retention and use of that data are governed by its own terms, which
  we do not control.
- The API key is read from the gitignored `.env` and is not logged or recorded.

## Handling errors and bad output

| What can happen | What the code does |
|---|---|
| Reply is not valid JSON, or names an unknown target or placeholder | one repair attempt, then `invalid_plan`; the phone validates again and stops after 3 invalid actions in a row |
| Model tries to type a value into a search box, message field or password field | refused by the sink policy unless the user approves on the phone |
| Text on screen tells the model to move private data | the model may obey; the sink policy still decides where a value can go |
| Request takes longer than 20 s | `llm_timeout` |
| HTTP 429 or 503 | up to 2 retries with backoff; other errors are not retried |
| Reply cut off (`finish_reason=length`) or from a different model | treated as a failure |
| Spend reaches the cap (`SPEND_CAP_USD`, default $2.00) | further calls are refused with `spend_cap` |
| The agent loops or cannot finish | the loop stops after 30 steps; the user can cancel |

## Limitations

- The model can pick the wrong button or app, or give up. Validation only catches actions that are impossible, not
  actions that are valid but unhelpful.
- A word on the common-word list passes even when it is private in context, for example a surname that is also an
  ordinary word. The words that do pass can reveal what a message is about.
- Coverage is limited to English, German and Polish word lists. Numbers written out as words are not caught by the
  digit rules.
- Names of installed apps are sent unmasked.
- Placeholders hide information the planner might need, so some tasks may fail with Blindfold on that succeed with
  it off.
- The sink policy relies on classifying fields from their role, hint and nearby labels. A badly labelled field may
  be refused, and a misleadingly labelled one could be accepted.
- The model cannot see images, because only the accessibility tree is read.

## Validation

| Check | State | Result |
|---|---|---|
| Unit tests: masker, sink policy, action validator, agent loop error paths | planned, in progress on feature branches | TODO |
| Gateway tests: request validation, bad model output, timeouts, spend cap | planned | TODO |
| Host end-to-end test per golden path, with a canary check that no vault value appears in any request | planned | TODO |
| Golden paths on the emulator | planned | TODO |
| Evaluation numbers (task success, leaked values with Blindfold on and off, latency per step) | planned | TODO |

## Privacy

The aim is that private values stay on the phone while the agent can still use them. What protects them is code on
the phone: default-deny masking, the in-memory vault and the sink policy. The recordings and the panel let anyone
check the result against their own test data. The limits above apply, so this reduces what the cloud receives and
does not guarantee that nothing private ever leaves the phone. Demo data is synthetic.

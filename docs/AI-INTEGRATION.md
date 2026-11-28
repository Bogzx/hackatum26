# AI integration

The AI feature in House Rules is a phone agent whose planner is a cloud language model. This document covers the
model, how one step runs, what leaves the phone, how data is handled, the limits and the validation. How we used AI
tools to build the project is in [AI_WORKFLOW.md](../AI_WORKFLOW.md).

Status on 2026-11-28: the core, the gateway, the phone app, the extension and the scripts are on `main`. Open
problems are listed in [KNOWN.md](KNOWN.md). Where this differs from the earlier design in
[BLINDFOLD.md](idea/BLINDFOLD.md) (for example screenshots and on-device ML models, which this build does not
include), this document describes the build.

## Model

The planner is DeepSeek `deepseek-flash`, called through DeepSeek's OpenAI-compatible chat completions API. We chose
it because it is cheap and fast, and the loop calls it at every step. Thinking is disabled, temperature is 0, a reply
is capped at 512 tokens, and the prompt version is `plan-v5`. Only the gateway calls the model; the API key is in the
gateway's environment and never on the phone.

The model sits behind the gateway's `LlmClient` interface, so another model can replace it without changing the
phone side. A custom model is a possible later step. Tests use a `FakeLlm` adapter. Without a key, a scripted planner
(`PLANNER=script`) replays a recorded plan, and its replies are labelled "Scripted planner, no model".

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
   is restored on the phone and typed. If not, the step is recorded as refused and shown to the user. The phone also
   asks before it types a value that was read from a password field, or a value that already went into another app.
   For an approval or a question the agent app comes to the front, and the previous app is reopened after the answer.

When the task ends, the phone stays in the last app and the result is on the agent app's screen. The phone's own
result card, the notes on blocked or failed steps and the refusals show the real values, filled in from the vault. The
requests to the cloud, including the step history, keep the placeholders.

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
- A word on the common-word list passes even when it is private in context, for example a surname or a shop name
  made of ordinary words ("Test Person", "Corner Market", "Example Studio" in the evaluation). The words that do pass
  can reveal what a message is about.
- Coverage is limited to English, German and Polish word lists. Numbers written out as words are not caught by the
  digit rules.
- Names of installed apps are sent unmasked.
- Placeholders hide information the planner might need, so some tasks may fail with Blindfold on that succeed with
  it off.
- The sink policy relies on classifying fields from their role, hint and nearby labels. A badly labelled field may
  be refused, and a misleadingly labelled one could be accepted.
- The model cannot see images, because only the accessibility tree is read.

## Validation

| Check | Where | State on 2026-11-28 |
|---|---|---|
| Unit tests: masker, vault, sink policy, action validator, agent loop errors | `core/test/` | on `main`, run by CI |
| Gateway tests: request validation, bad model output, timeouts, spend cap | `gateway/test/` | on `main`, run by CI |
| Host end-to-end tests for the golden paths, with scripted plans and a check of the recordings for the synthetic invoice values and the values the masker finds, so not for a masker miss | `gateway/test/e2e/` (paths 1-3), `core/test/e2e.test.ts` (path 4) | on `main`, run by CI |
| Golden paths on the emulator, scripted plans | `scripts/e2e-emulator.sh` | three rounds on main `15968f5`: paths 1-3 passed 3 of 3, path 4 2 of 3 (the check's Settings dump caught the lock screen; the agent's end screenshot shows Dark selected). Three more on `f582a93`: paths 1-3 passed 3 of 3, path 4 2 of 3 (screen reads timed out after Settings opened) |
| Live model against a simulated phone | `eval/` | numbers below |
| Latency per step | timing lines added to a build | measured, [below](#latency-per-step) |

### Latency per step

Measured 2026-11-28 on the Oniro Emulator: one scripted run each of golden paths 1 and 4 (13 steps, main 15968f5 with
timing log lines added), and the gateway recordings of 9 live emulator sessions (62 `deepseek-flash` calls).

| Stage of one step | Median | Max |
|---|---|---|
| Read the screen (accessibility tree, until two reads match) | 0.15 s | 2.0 s |
| Mask the screen and build the request | 2 ms | 7 ms |
| Model call, live (`deepseek-flash`, at the gateway) / rest of the round trip | 0.91 s / 4 ms | 1.87 s / 55 ms |
| Act: tap / type a value / open an app through the launcher | 0.55 / 1.9 / 2.2 s | 1.7 / 1.9 / 2.2 s |
| Wait after the action | 0.40 s | 1.15 s |

A scripted step takes 2.5 s (max 3.0 s), a live one about 0.9 s more. Golden path 1 takes 19 s scripted and 25 s live
(judge dry run), and 3 s of that goes to listing the apps once at the start. The launcher's fixed waits cost the most.

### Live evaluation

From the "Final run" in [eval/RESULTS.md](../eval/RESULTS.md), 2026-11-28 06:42 EET: `deepseek-flash` with thinking
disabled, prompt `plan-v3`, through the real gateway, on commit `ef5e8fc`. Six tasks, each three times with Blindfold
on and three times off. The phone was simulated from screens cut from the emulator. The dark-mode runs were repeated at
06:54 EET on commit `a5a3994`, after a fix to the simulated phone, and their rows below come from that rerun.

| Measure | Blindfold on | Blindfold off |
|---|---|---|
| Payment tasks that succeeded (five tasks) | 14 of 15 | 13 of 15 |
| All runs that succeeded | 17 of 18 | 16 of 18 |
| Private values that reached the cloud | 43 of 408 | 379 of 408 |
| Invoice values (name, IBAN, amount) sent in a payment run | 0 of 3 in all 15 runs | 3 of 3 in 13 of 15 runs, 0 in the other 2 |

The 43 values sent with Blindfold on are three values made only of common English words, which the masker lets
through: "Test Person", a recipient in the chat thread (all 15 payment runs), and "Corner Market" and "Example
Studio" from the bank's transaction list (14 runs each). Without those two names it is 15 of 378. Both are also on the
demo bank's home screen on the emulator and went out in Blindfold-on sessions there. An earlier count of 0 of 426 was
wrong: it searched only for values the masker had found. These figures are an offline re-score against a hand-written
list ([correction](../eval/RESULTS.md)).

The 36 runs cost $0.3439 in 456 model calls and the dark-mode rerun $0.0315 in 52 calls, $0.3754 together. Prices
assume every prompt token misses DeepSeek's cache, so the bill is at most that.

Dark-mode caveat: in the first attempt the task succeeded 0 of 3 times with Blindfold on and 1 of 3 off. The simulated
phone dropped the `selected` and `checked` flags, so the model could not see which theme tile was on. With the flags
kept it succeeded 3 of 3 in both modes, but took 7 to 11 steps where 4 would do. The simulation has no screen behind
the "Dark mode" row, which every run tapped.

Three runs per task and mode with one model is a small sample, so a difference of one or two runs is noise. The
simulated phone's owner denies every approval and answers no question. The main run is also older than the later changes to
the masker and the sink policy.

After the prompt changed to `plan-v4`, a check ran each task once per mode (07:08 EET, commit `14d0bef`): 11 of 12
runs succeeded, 5 of 6 with Blindfold on and 6 of 6 off, for $0.0773. With Blindfold on it sent no invoice value,
and 15 of 136 private values, the three above. The failed run, `rent` with Blindfold on, typed only the first part of a name. One run per task is a
regression check, not a measurement. Three more `rent` runs with Blindfold on all ended at their $0.01 run cap before
the review screen, so they give no success rate; one of the three had typed only the first name.

`plan-v5` tells the model that the name in the task can be only the first part of the name on the screen. In its check
(07:21 EET), `rent` with Blindfold on succeeded 2 of 3 times, both with the full name typed; the third run never opened
the bank. `gp1` with Blindfold on succeeded 1 of 1. These 4 runs sent no invoice value, and 10 of 111
private values, again the three above. They cost $0.0337.

History:

- First run (05:58 EET, prompt `plan-v1`): payment tasks 10 of 15 with Blindfold on against 13 of 15 off.
- What closed the gap: the planner keeps notes of what it read on earlier screens, and `plan-v3` tells it that one
  name can be several placeholders in a row, so it types all of them.

## Privacy

The aim is that private values stay on the phone while the agent can still use them. What protects them is code on
the phone: default-deny masking, the in-memory vault and the sink policy. The recordings and the panel let anyone
check the result against their own test data. The limits above apply, so this reduces what the cloud receives and
does not guarantee that nothing private ever leaves the phone. Demo data is synthetic.

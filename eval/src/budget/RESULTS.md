# B7: task success under extra harmless-word masking

2026-11-28. Worker astra-b7 for orch2. Branch `eval/b7-budget`, based on `53e311a`.
Worktree: `/home/bogdan/Repo/hackatum26-b7-budget`. Done offline; no live model or emulator run.
Total paid API spend: $0. The prepared live sweep still requires the owner's OK.

The harness is in `eval/src/budget/`. It uses core's existing `phone` and `settingsPhone`, their `runTask`
loop, the gateway's `compose` and HTTP server, `HttpPlanner`, and eval's existing `scoreRun`. Core, gateway,
existing eval files, and the E4 branch were not edited. No frozen dataset or dump was inspected.

`mask.ts` operates on the already-masked planning request. Its unit is a word occurrence in a node's text or
hint. Unicode letters form words; internal apostrophes and hyphens stay in the word. Existing placeholders
are indivisible and never candidates. Numbers and punctuation are unchanged. Words appearing in the existing
handwritten private-value ground truth are conservatively excluded, including fragments of private names.
This can exclude a harmless use of the same word elsewhere; `excludedPrivate` records that count.

The seeded SHA-256 ranking samples `floor(k * N / 100)` of the N eligible occurrences on each screen.
The rank includes app, node, field, offset, word and seed. It excludes k and step, so larger k selects a
superset, and a revisited screen keeps its sample. Replacement preserves node structure and uses stable
`TEXT` placeholders in a separate numeric namespace. Actual eligible, hidden and excluded counts and selected
occurrences are written for every step. Rates in summaries count word exposures, including repeated screens,
rather than distinct words. Different failed tasks can visit different screens and therefore have different
denominators.

The overlay keeps supplemental handle metadata and can restore only its ground-truth harmless values locally
when the agent copies them. The outbound action history keeps the original handles. Genuine private handles
still pass through core's vault and sink policy. Task text and the app catalog receive no extra masking.
This is an experiment on lost screen information, not a new detector or a test of false-positive sink refusals.

`scripts.ts` supplies label-dependent payment and Settings scripts through the gateway's existing script
planner. `run.ts` scores actual phone state, not a planner's claim of completion. It also checks a tap on the
real Confirm node, because extra masking can hide the label the shared trace scorer uses. HTTP sockets close
after each response so a new run on port 8121 cannot reuse a previous gateway's socket. A regression reproduced
3 transport failures in 40 zero-intervention runs before that fix and passed all 40 after it.

The sweep runs sequentially. Every run has an exclusive data directory, recorder, cache and ledger. Paid runs
receive at most the smaller of $0.03 and the unspent sweep budget, using the existing `runCap`; no paid run
starts with less than $0.01 remaining. Invalid budgets and budgets above $0.50 are rejected. Unexpected thrown
errors abort the sweep instead of freeing a possibly-spent reservation. Transport, provider and spend-cap
errors are shown separately from the task-success denominator; their recorded spend is still counted.

Verified scripted sweep at commit `9154a20` (core baseline `53e311a`), five seeds per task and level:

| Requested extra % | Payment success | Settings success | Payment hidden / eligible | Settings hidden / eligible |
|---:|---:|---:|---:|---:|
| 0 | 5/5 | 5/5 | 0/930 | 0/510 |
| 2 | 5/5 | 5/5 | 0/930 | 0/510 |
| 5 | 3/5 | 4/5 | 31/816 | 14/473 |
| 10 | 2/5 | 4/5 | 56/656 | 37/473 |
| 20 | 1/5 | 3/5 | 85/454 | 74/400 |
| 40 | 0/5 | 2/5 | 112/294 | 111/291 |

All 60 runs were assessed, with zero transport/cap errors and zero cost. The scripts prove that the intervention
can remove necessary labels and that state-based scoring detects the resulting failure. They do not estimate
an LLM's robustness. At 2%, rounding selects zero words on these small screens; that arm is effectively another
baseline. This experiment cannot establish 0.1% FPR as an optimum or measure that operating point. Node-level
duplication, the conservative private-word exclusion, small fixtures, and the scripted planner limit the result.

Artifacts: `eval/runs/b7-scripted-verified-20261128/{config.json,results.json,summary.md}` and each run's
`masking.json`, gateway log and sessions. The preliminary `b7-scripted-20261128` directory exposed the socket
bug and must not be used for results. The final fake sweep is in `eval/runs/b7-fake-20261128`: 12 runs, each
ending with the fake planner's expected failure on the launcher. Its 12 ledger files each record
`spentMicroUsd: 0`, so measured fake cost is $0 per run. Script runs do not make model calls or ledger settlements.

Commands run from the worktree's `eval/`, after putting Node 24.20.0 on PATH:

```bash
export PATH=/home/bogdan/.local/share/fnm/node-versions/v24.20.0/installation/bin:$PATH
nice -n 15 npm test -- test/budget-mask.test.ts test/budget-run.test.ts --maxWorkers=1
VITEST_MAX_WORKERS=1 nice -n 15 npm run ci -- -- test/budget-mask.test.ts test/budget-run.test.ts
PLANNER=script DATA_DIR=/home/bogdan/Repo/hackatum26-b7-budget/eval/runs/b7-scripted-verified-20261128 \
  nice -n 15 ./node_modules/.bin/tsx src/budget/main.ts --budget-usd 0 --port 8121 \
  --tasks gp1,dark --seeds 1,2,3,4,5 --percentages 0,2,5,10,20,40
PLANNER=fake DATA_DIR=/home/bogdan/Repo/hackatum26-b7-budget/eval/runs/b7-fake-20261128 \
  nice -n 15 ./node_modules/.bin/tsx src/budget/main.ts --budget-usd 0 --port 8121 \
  --tasks gp1,dark --seeds 1 --percentages 0,2,5,10,20,40
```

After removing assertions tied to the floor's current word count, ran the targeted tests: 29 passed.
Ran scoped `npm run ci`: typecheck passed and 29 tests passed.
The tests cover stable/nested masking, zero and full masking, private exclusions, successful baseline tasks,
premature completion, copied supplemental handles and opaque history, hidden Confirm, port reuse, cost/error
accounting, CLI validation, fresh output directories, and a zero-budget live sweep making no gateway call.
Full local `npm run ci` was not run: existing testset/pairs tests read the frozen files explicitly prohibited
by the worker brief. Orch2 should use the PR's full CI result or an authorized validation lane for that gate.

Prepared live command, NOT executed:

```bash
cd /home/bogdan/Repo/hackatum26-b7-budget/eval
export PATH=/home/bogdan/.local/share/fnm/node-versions/v24.20.0/installation/bin:$PATH
ENV_FILE=/home/bogdan/Repo/hackatum26/.env \
PLANNER=deepseek DATA_DIR=/home/bogdan/Repo/hackatum26-b7-budget/eval/runs/b7-live-approved \
  nice -n 15 ./node_modules/.bin/tsx src/budget/main.ts \
  --budget-usd 0.5 --port 8121 --tasks gp1,dark --seeds 1,2,3,4,5 --percentages 0,2,5,10,20,40
```

This queues 60 runs. `eval/RESULTS.md`'s plan-v4 check reports about $0.0075 per masked payment run and $0.0034
per masked Settings run. Those historical figures imply roughly $0.00545 per run, or $0.327 for this mix.
The current prompt and extra masking may cost more or cause longer runs; $0.50 is the hard ceiling, not a
promise that all 60 will finish. Fake/script costs cannot predict live token cost. The first two queued runs
are the k=0 baseline pair. Owner approval and an authorized live pilot remain pending with orch2.

# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-28 07:57 EET)

- Goal: build Blindfold (decided 2026-11-28 ~04:30 by Bogdan) for the Huawei challenge at hackaTUM 2026. Design in
  [idea/BLINDFOLD.md](idea/BLINDFOLD.md); rules, golden paths and the LLM spend cap in [CLAUDE.md](../CLAUDE.md).
  The build narrows the design: accessibility tree only (no screenshots or ML models), a rule and word-list masker,
  DeepSeek `deepseek-flash` as the planner behind the gateway.
- Build window: until 08:30-09:00 EET.
- Organisation: one orchestrator drives workers, each in its own git worktree and branch with owned paths (below).
  A build contract kept with the briefs (outside git) fixes ports, wire format, masker, sink policy and agent loop.
  Workers open PRs; the orchestrator merges green PRs one at a time.
- What stays private (owner rule, 2026-11-28): idea work, scores and judges' or mentors' comments stay in the
  gitignored `private/` folder. Everything tracked is public.

## State

- On main (f582a93, up to PR #95): core, gateway and panel, phone app, extension and helper, demo chat and bank, build,
  install, demo (`demo.sh --reset`) and e2e scripts, live eval, `docs/ARCHITECTURE.md`, screenshots (#77). Prompt
  `plan-v5`.
- Emulator e2e with scripted plans, independent rerun on 15968f5, three rounds: golden paths 1, 2 and 3 passed 3 of 3,
  path 4 2 of 3 (the check's Settings dump caught the lock screen). At that commit path 2 stopped after typing the
  IBAN; since #87 it runs path 1's task through the review screen. A rerun on f582a93 is due about 08:20 (marker in
  the README).
- Live judge version rehearsed once on 15968f5 (payment, search, Blindfold off, injection), timings in [DEMO.md](DEMO.md). The recorded shot list is not rehearsed.
- Latency per step measured: [AI-INTEGRATION.md](AI-INTEGRATION.md).
- Live eval ([results](../eval/RESULTS.md), read the Correction at its top): `plan-v3` payment tasks 14/15 on, 13/15
  off. Private values sent: 43 of 408 on, 379 of 408 off; invoice name, IBAN and amount never sent with Blindfold on.
  The 43 are "Test Person", "Corner Market" and "Example Studio", all common words. The earlier "0 of 426" was wrong
  (#89). `plan-v4` check: 5/6 on, 6/6 off, 15 of 136 sent on. `plan-v5` check, Blindfold on: `rent` 2/3, `gp1` 1/1,
  10 of 111 sent, $0.0337.
- Open: #96 (e2e driver: unlock before the Settings check, approval probe).

## Next

1. Merge the open PRs that are green.
2. Add the f582a93 rerun result to the README, DEMO.md and AI-INTEGRATION.md.
3. Rehearse the [DEMO.md](DEMO.md) shot list (`demo.sh --reset` between runs) and record the video.
4. [KNOWN.md](KNOWN.md) lists what stays open.

## Needs a human

- Team registration closes Saturday 2026-11-28 10:00 CET (11:00 EET), per
  [the research notes](research/huawei-winning-guide.md). Confirm it is done.
- Submission: Sunday 2026-11-29 10:00 CET (11:00 EET) per the hackaTUM agenda
  ([research note](research/huawei-winning-guide.md)). Confirm the deadline and the channel.
- Choose a license (there is no `LICENSE` file) and decide what to declare as pre-event work ([KNOWN.md](KNOWN.md)).
- Decide whether to publish the HAPs as a release (`scripts/package-release.sh`).
- Record the demo video.

## Owners

| Area or hot file | Owner |
|---|---|
| `core/`, `docs/ARCHITECTURE.md` | core (masker work: masker) |
| `gateway/` (except the panel) | gateway |
| `gateway/public/` | panel |
| `device/` (except the paths below), `scripts/sync-core.sh` | device-a11y (screen reader: device-b) |
| `device/helper/`, `scripts/` install, e2e, build, demo and release scripts | device-app |
| `device/entry/src/main/ets/ui/`, `device/entry/src/main/ets/pages/` | agent-ui |
| `eval/` | live-eval |
| README.md, AI_WORKFLOW.md, docs/AI-INTEGRATION.md, docs/DEMO.md, docs/KNOWN.md, docs/HANDOFF.md | docs |
| `fixtures/` | done (PR #7) |
| CLAUDE.md, Makefile, `.github/`, briefs, merges | orchestrator |

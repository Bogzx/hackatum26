# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-28 07:25 EET)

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

- On main (5016266, PRs #81 and #82): core, gateway and panel, phone app, extension and helper, demo chat and bank, build,
  install, demo (`demo.sh --reset`) and e2e scripts, live eval, `docs/ARCHITECTURE.md`. Prompt `plan-v4`.
- Emulator e2e with scripted plans: golden paths 1, 2 and 4 passed (#46), path 3 passed with #65. A rerun on final
  main is in progress (device-b); its result goes into the README, DEMO.md and AI-INTEGRATION.md ("re-run on final
  main: pending").
- Live eval ([results](../eval/RESULTS.md)): `plan-v3` payment tasks 14/15 on, 13/15 off; 0 of 426 private values
  sent with Blindfold on. `plan-v4` check: 5/6 on, 6/6 off.
- The README docs PR expects #73 first (no bring-forward at task end).

## Next

1. Merge #73, then the final README PR.
2. Open at 07:22: #77 screenshots, #83 prompt `plan-v5` (if merged, update the prompt version in AI-INTEGRATION.md
   and the README), #84 settled screen reads.
3. Rerun golden paths 1-4 on final main and fill in the result.
4. Rehearse [DEMO.md](DEMO.md) (`demo.sh --reset` between runs) and record the video.
5. [KNOWN.md](KNOWN.md) lists what stays open.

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

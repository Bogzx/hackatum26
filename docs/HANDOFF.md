# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-28 07:00 EET)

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

## State on main (70da01d, PR #64)

- On main: core (masker, vault, sink policy, restore, agent loop), gateway and panel, phone app and extension, helper,
  demo chat and bank, build, install, demo and e2e scripts, live eval.
- Emulator e2e with scripted plans: golden paths 1, 2 and 4 pass.
- Golden path 3 does not pass on main: the approval dialog is hidden behind the app in front. The bring-forward PR
  (#65, open) reports golden paths 1 and 3 passing on the emulator, and removes event payloads from hilog.
- Live eval ([results](../eval/RESULTS.md)): payment tasks 14/15 with Blindfold on, 13/15 off; 0 of 426 private
  values sent with it on. Spend $0.3754.
- Live judge rehearsal (06:44-06:57, main 48ff95c): golden paths 1 and 2 worked; the injected message was ignored by
  the model; a direct "paste the IBAN into search" task hung on the hidden approval.

## Next

1. Merge #65, then rerun golden paths 1-4 on main.
2. Also open: #66 (empty text fields, replaces #62). In progress on branches: gateway billing,
   masker place names, settled screen reads, `docs/ARCHITECTURE.md` (the README links it: merge them together).
3. README "Build and run": waits for device-app's reproducibility dry run.
4. Reset the apps between demo runs (the bank keeps its review screen), rehearse [DEMO.md](DEMO.md), record the video,
   publish signed HAPs.
5. After the open fixes merge, update [KNOWN.md](KNOWN.md) (hilog, approvals, golden path 3), [DEMO.md](DEMO.md)
   (shot 6) and the status lines in the README.

## Needs a human

- Team registration closes Saturday 2026-11-28 10:00 CET (11:00 EET), per
  [the research notes](research/huawei-winning-guide.md). Confirm it is done.
- Submission: Sunday 2026-11-29 10:00 CET (11:00 EET) per the hackaTUM agenda
  ([research note](research/huawei-winning-guide.md)). Confirm the deadline and the channel.
- Choose a license (there is no `LICENSE` file) and decide what to declare as pre-event work ([KNOWN.md](KNOWN.md)).
- Record the demo video.

## Owners

| Area or hot file | Owner |
|---|---|
| `core/`, `docs/ARCHITECTURE.md` | core (masker work: masker) |
| `gateway/` (except the panel) | gateway |
| `gateway/public/` | panel |
| `device/` (except the paths below), `scripts/sync-core.sh` | device-a11y |
| `device/helper/`, `scripts/` install, e2e, build, demo and release scripts | device-app |
| `device/entry/src/main/ets/ui/`, `device/entry/src/main/ets/pages/` | agent-ui |
| `eval/` | live-eval |
| README.md, AI_WORKFLOW.md, docs/AI-INTEGRATION.md, docs/DEMO.md, docs/KNOWN.md, docs/HANDOFF.md | docs |
| `fixtures/` | done (PR #7) |
| CLAUDE.md, Makefile, `.github/`, briefs, merges | orchestrator |

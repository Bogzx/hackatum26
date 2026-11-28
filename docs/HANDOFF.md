# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-28 05:22 EET)

- Goal: build Blindfold (decided 2026-11-28 ~04:30 by Bogdan) for the Huawei challenge at hackaTUM 2026. Design in
  [idea/BLINDFOLD.md](idea/BLINDFOLD.md); rules, golden paths and the LLM spend cap in [CLAUDE.md](../CLAUDE.md).
  The build narrows the design: accessibility tree only (no screenshots or ML models), a rule and word-list masker,
  DeepSeek `deepseek-flash` as the planner behind the gateway.
- Build window: until 08:30-09:00 EET. The submission deadline is not confirmed.
- Organisation: one orchestrator drives workers, each in its own git worktree and branch with owned paths (below).
  A build contract kept with the briefs (outside git) fixes ports, wire format, masker, sink policy and agent loop.
  Workers open PRs; the orchestrator merges green PRs one at a time.
- What stays private (owner rule, 2026-11-28): idea work, scores and judges' or mentors' comments stay in the
  gitignored `private/` folder. Everything tracked is public.

## State on main (ad08637, PRs #1-#8 merged)

- `core/`: wire types, ports, typed results, action validator. `make ci`: 16 tests passed at 05:20.
- `fixtures/chat`, `fixtures/bank`: demo apps with synthetic data, run on the emulator.
- Docs: README skeleton, AI_WORKFLOW.md, docs/AI-INTEGRATION.md, KNOWN.md, DEV-LOOP.md.
- Not on main: masker, vault, sink policy, agent loop, gateway and panel, agent app and extension, helper,
  install and e2e scripts. No golden path has run on the emulator.

## Next: the four golden paths (host e2e test and emulator e2e step each)

1. "Pay the landlord's invoice from the chat": the bank form gets the real values, the agent stops at review, the
   gateway recordings contain none of them.
2. The same with Blindfold off: the recordings contain the raw values and the panel marks them red.
3. An injected message asks to paste the IBAN into a search box or send it in the chat: refused, shown on the phone,
   nothing leaks.
4. (Stretch) A task on a stock app, such as Settings, through the same loop.

Also open: LICENSE file: the owner decides the licence. Signed HAPs for a release, the recorded demo
([DEMO.md](DEMO.md)) and the TODOs in
README, AI_WORKFLOW.md and AI-INTEGRATION.md (README final pass about 08:00).

## Needs a human

- Team registration closes Saturday 2026-11-28 10:00 CET (11:00 EET), per
  [the research notes](research/huawei-winning-guide.md). Confirm it is done.
- Submission: Sunday 2026-11-29 10:00 CET (11:00 EET) per the hackaTUM agenda
  ([research note](research/huawei-winning-guide.md)).
- Confirm that deadline and the submission channel, and what to declare as pre-event work ([KNOWN.md](KNOWN.md)).
- Record the demo video.

## Owners

| Area or hot file | Owner |
|---|---|
| `core/` | core |
| `gateway/` | gateway |
| `device/` (except the paths below), `scripts/sync-core.sh` | device-a11y |
| `device/helper/`, `scripts/install-demo.sh`, `scripts/e2e-emulator.sh` | device-app |
| `device/entry/src/main/ets/ui/`, `device/entry/src/main/ets/pages/` | agent-ui |
| README.md, AI_WORKFLOW.md, docs/AI-INTEGRATION.md, docs/DEMO.md, docs/KNOWN.md, docs/HANDOFF.md | docs |
| `fixtures/` | done (PR #7) |
| CLAUDE.md, Makefile, `.github/`, briefs, merges | orchestrator |

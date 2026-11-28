# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-28 15:10 EET, main `59f3862`)

- Goal: House Rules (switch: "Blindfold on/off") for the Huawei challenge at hackaTUM 2026. Rules and golden paths in
  [CLAUDE.md](../CLAUDE.md). Spend: $5.00 in total across all runs. `SPEND_CAP_USD` counts per gateway `DATA_DIR`, so
  each gateway keeps the default of $2 or less, and the orchestrator checks the total spend.
- Schedule (EET unless marked): 22:00 go/no-go on the trained model, about 23:00 model swap, Sun 02:00 Gate 2 (only
  green work merges), Sun 05:00 feature freeze, submit Sun 10:00 CET. Fallback: draft release v0.1.0-hackatum
  (`1e927ab`).
- On main since noon: My details screen, saved values always masked; address field kind; common-word name rule; Demo
  Shop and golden path 5; scripted demo with Blindfold off; shell-only task starts; stock-app coverage suite.
- Model: wired end to end with a random placeholder that changes nothing (#170). No trained model yet.
- Pictures: capture, detector boxes and core's photo-line reading merged; recognition and phone wiring are not.
- Open: setup helper still labelled "Blindfold setup"; second coverage pass running; saved phone numbers don't match
  across international and national forms.
- Orchestrator drives workers in worktrees and merges green PRs; phone changes need golden paths 1-3 first.
- Private material stays in the gitignored `private/` folder (owner rule, 2026-11-28).

## State

- Frozen test set on `59f3862`: 12 of 179 values leaked, 79 of 584 harmless words hidden. `npm run eval:leaks`: 0
  private values sent on the simulated phone.
- Emulator: golden paths 1, 2, 3 and 5 passed scripted on the branches of #139 to #171; path 4 last passed on #144's
  branch. Last three-round independent rerun of paths 1-4: f582a93 (1-3 3 of 3, 4 2 of 3).
- Live eval ([results](../eval/RESULTS.md), read the Correction at its top) predates #142: 43 of 408 private values
  sent with Blindfold on, 379 of 408 off.
- Open: flaky `SettledRead` on-device test; launcher restart after `oniro-app test` ([KNOWN.md](KNOWN.md)).

## Next

1. Merge the lanes' green PRs; update README, KNOWN, DEMO, AI-INTEGRATION, ARCHITECTURE and PITCH with what lands.
2. Rehearse the live demo in [DEMO.md](DEMO.md) (`demo.sh --reset` between runs).
3. [KNOWN.md](KNOWN.md) lists what stays open.

## Needs a human

- Submission: Sunday 2026-11-29 10:00 CET (11:00 EET) per the hackaTUM agenda
  ([research note](research/huawei-winning-guide.md)). Confirm the deadline and the channel.
- Choose a license (there is no `LICENSE` file) and decide what to declare as pre-event work ([KNOWN.md](KNOWN.md)).
- Book the Huawei physical-device test; the result goes in the README.
- Make the repository public and publish the release (the draft predates #120).
- Record the video before submission if it is to be submitted: the challenge lists it as a required deliverable.

## Owners

| Area or hot file | Owner |
|---|---|
| `core/src`, rest of `core/` | core |
| ML runtime adapter, `composition.ets`, `A11yScreenReader` | device-a11y |
| Phone actions, app launch, `scripts/` | device-app (e2e script changes one owner at a time) |
| Gateway prompt and panel | gateway |
| Text in images | vision |
| Encrypted vault and its screen | vault, agent-ui |
| Demo apps and their golden paths | device-b |
| `eval/`, `ml/` | model work |
| README.md, docs/ | docs |
| CLAUDE.md, Makefile, `.github/`, briefs, merges | orchestrator |

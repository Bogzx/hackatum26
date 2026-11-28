# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-28 17:45 EET, main `ea66cca`)

- Goal: House Rules (switch: "Blindfold on/off") for the Huawei challenge at hackaTUM 2026. Headline "Real phone,
  stock apps" (user, 2026-11-28 16:15): golden 7 and 8; paths 1-6 are backup. Rules and paths in
  [CLAUDE.md](../CLAUDE.md). Spend: $5.00 in total across all runs; `SPEND_CAP_USD` counts per gateway `DATA_DIR`, so
  each gateway keeps $2 or less and the orchestrators check the total.
- Two orchestrators: orch1 (pane `w18:p5F`) runs the product lanes, orch2 (pane `w18:p83`) the model and the paper.
- Schedule (EET): model round R1 gate Sat 20:00, floor freeze Sun 00:00, R2 by 01:30, Gate 2 02:00, feature freeze
  05:00, submit Sun 11:00. Fallback: draft release v0.1.0-hackatum (`1e927ab`).
- Huawei Mate 80: no accessibility extension for third-party apps, so the agent goes through the UiTest runner
  (`scripts/phone-runner.sh`; limits in [KNOWN.md](KNOWN.md)). First full run on the Mate in progress.
- Golden 8 (Mate calendar) in progress.
- Private material stays in the gitignored `private/` folder (owner rule, 2026-11-28).

## State

- Masker (rules only) on `ea66cca`: frozen set 12 of 179 values leaked, 64 of 584 harmless words hidden; realdev 4 of
  76 leaked, 84 of 571 hidden.
- Emulator through the UiTest runner (`--source lookup`): golden 1, 3 and 7 passed scripted on `4e68747`; live on
  `035a409` golden 7 and 1 passed and golden 3 was inconclusive (the test driver's fetch failed).
- Emulator through the extension: golden 1-6 passed together scripted on #192's branch.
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
- Mate run results go in the README and KNOWN.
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
| CLAUDE.md, Makefile, `.github/`, briefs, merges | orchestrators |

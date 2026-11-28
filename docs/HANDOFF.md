# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-28 19:30 EET, main `c5c711a`; masker numbers 2026-11-29 00:15, `5fd5a84`)

- Goal: House Rules for the Huawei challenge at hackaTUM 2026. Headline "Real phone, stock apps" (user, 2026-11-28
  16:15): golden 7 and 8; paths 1-6 are backup. Rules and paths in [CLAUDE.md](../CLAUDE.md).
- Framing (user, 2026-11-28 18:58-19:00, verbatim): "also less focus on the agent app." / "2, and we can frame our app
  as a protection layer?" / "OUR APP WHOULD BE THE LAYBER PPI STRIPPING NOT THE AGENT KEEP THAT IN MIND AND HOW WE
  SEEL EVERHYTHING". So: House Rules is the on-device layer that strips personal data from what any AI agent sees and
  types real values back only where they belong; "Agent Assistant" is the demo client. Public texts lead with the layer.
- Decided (user, 2026-11-28): two entries on the phone, House Rules (switch, vault, notification) and Agent Assistant
  (18:44, agent-ui's #320, open); during a task House Rules decides by itself and asks only for the first
  IBAN/card/password into a new app (~18:58, core building). Both merged (#320, #371); the docs state them as built.
- Spend: $5.00 in total across all runs; `SPEND_CAP_USD` counts per gateway `DATA_DIR`, so each gateway keeps $2 or
  less and the orchestrators check the total.
- Two orchestrators: orch1 (pane `w18:p5F`) runs the product lanes, orch2 (pane `w18:p83`) the model and the paper.
- Schedule (EET): model round R1 gate Sat 20:00, floor freeze Sun 00:00, R2 by 01:30, Gate 2 02:00, feature freeze
  05:00, submit Sun 11:00. Fallback: draft release v0.1.0-hackatum (`1e927ab`).
- Huawei Mate 80 (UiTest runner, build `035a409`): golden 1 scripted and golden 3 live passed; golden 7 live saved the
  contact with 0 private values (the driver's check failed on the Mate layout, #309 since). Golden 8 in progress.
- Private material stays in the gitignored `private/` folder (owner rule, 2026-11-28).

## State

- Masker (rules only) at the freeze `5fd5a84`: frozen set 30 of 179 values leaked (11 of 160 excluding clock times),
  57 of 584 harmless words hidden; realdev 21 of 76 leaked (3 of 63), 51 of 571 hidden. No trained model on `main`.
- Emulator, scripted, fresh build at `6116bf4`: golden 1, 2, 3, 6, 7 passed (#301).
- Not yet on the Mate: #306 (host app list), #309, `phone-demo.sh deploy`.
- Live eval ([results](../eval/RESULTS.md), read the Correction at its top) predates #142: 43 of 408 private values
  sent with Blindfold on, 379 of 408 off.
- Open: flaky `SettledRead` on-device test; launcher restart after `oniro-app test` ([KNOWN.md](KNOWN.md)).
- Stale docs outside the framing pass: AI-INTEGRATION.md and ARCHITECTURE.md (agent-first wording, `plan-v5`,
  "no pictures"), EVAL.md's harmless-word counts.

## Next

1. Merge the lanes' green PRs. #320 and the one-question change are merged and the docs say so; golden 3's dialogs
   are re-run on the emulator only when someone has time (DEMO step 7 says the rehearsal predates the change).
2. Rehearse [DEMO.md](DEMO.md): `phone-demo.sh deploy` and golden 7 on the Mate with a build holding #306.
3. [KNOWN.md](KNOWN.md) lists what stays open.

## Needs a human

- Submission: Sunday 2026-11-29 10:00 CET (11:00 EET) per the hackaTUM agenda
  ([research note](research/huawei-winning-guide.md)). Confirm the deadline and the channel.
- Choose a license (there is no `LICENSE` file) and decide what to declare as pre-event work ([KNOWN.md](KNOWN.md)).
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

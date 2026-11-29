# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-29 05:10 EET, main `e6dfa15`, the feature freeze)

- Goal: House Rules for the Huawei challenge at hackaTUM 2026. Headline "Real phone, stock apps" (user, 2026-11-28
  16:15): golden 7 and 8; paths 1-6 are backup; golden 9 (ID scan, Add from photo) is the emulator stage demo. Rules
  and paths in [CLAUDE.md](../CLAUDE.md).
- Framing (user, 2026-11-28 18:58-19:00, verbatim): "also less focus on the agent app." / "2, and we can frame our app
  as a protection layer?" / "OUR APP WHOULD BE THE LAYBER PPI STRIPPING NOT THE AGENT KEEP THAT IN MIND AND HOW WE
  SEEL EVERHYTHING". So: House Rules is the on-device layer that strips personal data from what any AI agent sees and
  types real values back only where they belong; "Agent Assistant" is the demo client. Public texts lead with the layer.
- Decided (user, 2026-11-28): two entries on the phone, House Rules and Agent Assistant (#320); House Rules decides by
  itself and asks only before an IBAN, a card number, a password or a saved detail first goes into an app (#371).
- Spend: $5.00 in total across all runs; `SPEND_CAP_USD` counts per gateway `DATA_DIR`, so each gateway keeps $2 or
  less and the orchestrators check the total.
- Two orchestrators: orch1 (pane `w18:p5F`) runs the product lanes, orch2 (pane `w18:p83`) the model and the paper.
- Schedule (EET): feature freeze Sun 05:00 (done), submit Sun 11:00. Fallback: draft release v0.1.0-hackatum (`1e927ab`).
- Private material stays in the gitignored `private/` folder (owner rule, 2026-11-28).

## State

- Freeze: `e6dfa15` at 05:00, CI green. The device code is `f1ed8d5`; sweep 4 on it: 10 of 10 goldens and 73 of 73
  device cases, 0 leaks ([docs/RUNS.md](RUNS.md#sweep-4-on-the-freeze-code-f1ed8d5)).
- Stage emulator on dev2: instance 1 runs `e6dfa15` from `~/blindfold-stage-e6dfa15` at 3072M; run `demo.sh --reset`
  and `--stop` from that folder. Rollback: dev2 `~/blindfold-emu1/ROLLBACK-e6dfa15.txt`; backup of the old setup:
  `~/blindfold-emu1-backup-20261129T0501.tar.gz` (device-app D78).
- The Mate and its 8115 gateway are untouched and still on `d7fea4e`, waiting for the owner. Mate results: goldens 7, 3
  and 1 live passed at `91a2191`; golden 8 is not done.
- ID scan, built tonight: Add from photo with the scan screen and junk filter (#518, #526), details replace by label
  (#527), the reading list (#533), the machine-readable name check, cut rule and unticked disputed names (#540, #544,
  #545), the corrected chip (#552), and make-id (#523). Limits are in [KNOWN.md](KNOWN.md).
- Masker (rules only) at `5fd5a84`: frozen set 30 of 179 values leaked (11 of 160 excluding clock times), 57 of 584
  harmless words hidden; realdev 21 of 76 leaked (3 of 63), 51 of 571 hidden. Gate 2: R2 failed (it ties the floor at
  11 of 160), so Gate 2 ships nothing. The owner then asked to ship one small model (2026-11-29 07:15): E9 (1.18 MB
  `pii.ms`, not in git) gives 8 of 160 and 58 of 584 on the frozen set, realdev unchanged; emulator: loads in 5 ms,
  median 75 ms per screen, goldens 1, 3, 7, 9 pass; the model, `pii.json` and a HAP zip are on the draft release
  `v0.1.0-hackatum`.
- Paper final on `main` (#549): `paper/paper.pdf` and `paper/short.pdf`, 124 numbers checked, 0 differences.
- Live eval: plan-v10 rerun of 2026-11-29 beside the plan-v3 run ([results](../eval/RESULTS.md)); the shipped prompt
  is `plan-v11`.
- Open: flaky `SettledRead` on-device test; launcher restart after `oniro-app test` ([KNOWN.md](KNOWN.md)).

## Next

1. Rehearse [DEMO.md](DEMO.md) on the stage emulator once more before the demo: golden 9 with a judge's own card, and
   the two-judges case.
2. Keep `main` green; merges only after CI, one at a time. Nothing new is added after the freeze except fixes the
   owner asks for.
3. [KNOWN.md](KNOWN.md) lists what stays open.

## Needs a human

- Owner decisions open: make the repository public (and publish the release); the Mate slot for the Mate demo; the paper's
  title, the #517 sentence and the B7 live sweep (about $0.50; a new PDF commit if yes); Mada's #547 (pitch script
  timing table and transition plan, still open).
- Submission: Sunday 2026-11-29 10:00 CET (11:00 EET) per the hackaTUM agenda
  ([research note](research/huawei-winning-guide.md)). Confirm the deadline and the channel.
- Declare the pre-event work in the submission form ([KNOWN.md](KNOWN.md)); the licence is MIT with the CC BY-SA
  exceptions in `NOTICE` (#387), and the copyright holder line is still a placeholder.
- Record the video before submission if it is to be submitted: the challenge lists it as a required deliverable.

## Owners

| Area or hot file | Owner |
|---|---|
| `core/src`, rest of `core/` | core |
| ML runtime adapter, `composition.ets`, `A11yScreenReader`, stage rehearsals | device-a11y |
| Phone actions, app launch, `scripts/`, the dev2 stage and the Mate | device-app (e2e script changes one owner at a time) |
| Gateway prompt, panel and live eval | gateway |
| Text in images, ID-card recognition | vision |
| Encrypted vault, its screen and Add from photo | vault, agent-ui, idcard (make-id, the check-in form) |
| Demo apps and their golden paths | device-b |
| `eval/`, `ml/`, `paper/` | orch2's model and paper workers |
| README.md, docs/ | docs |
| CLAUDE.md, Makefile, `.github/`, briefs, merges | orchestrators |

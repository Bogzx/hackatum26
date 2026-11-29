# HANDOFF

Internal agent notes; state at 10:20 EET on 2026-11-29.

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-29, main `ee32b1d`)

- Goal: House Rules for the Huawei challenge at hackaTUM 2026, the on-device layer that strips personal data from what
  any AI agent sees and types real values back only where they belong; Agent Assistant is the demo client. Public
  texts lead with the layer (user, 2026-11-28 18:58-19:00). Rules and golden paths in [CLAUDE.md](../CLAUDE.md).
- Schedule (EET): feature freeze Sun 05:00 (done, `e6dfa15`); submit Sun 11:00 (10:00 CET).
- Spend: $5.00 in total across all runs; `SPEND_CAP_USD` counts per gateway `DATA_DIR`, so each gateway keeps $2 or
  less and the orchestrators check the total.
- Two orchestrators: orch1 (pane `w18:p5F`) runs the product lanes, orch2 (pane `w18:p83`) the model and the paper.
- Private material stays in the gitignored `private/` folder (owner rule, 2026-11-28).

## State

- E9 ships (owner, 2026-11-29 07:15): 1.18 MB `pii.ms`, not in git. Frozen set 8 of 160 leaked and 58 of 584 harmless
  hidden, against 11 of 160 and 57 of 584 for the rules alone; realdev unchanged (3 of 63, 51 of 571). Emulator:
  loads in 5 ms, median 75 ms per screen, goldens 1, 3, 7 and 9 pass. Not run on the Mate. Numbers: README, EVAL.md.
- "+" photo button in Agent Assistant's task box (#575, `9fa5726`): Add from photo from the task screen, then
  "using my id check in into my hotel" and "Allow once". On `main` and on the stage emulator (`9fa5726` plus E9).
- Release `v0.1.0-hackatum` is published (2026-11-29 07:57 UTC): `blindfold-71f98a5-e9-haps.zip` (+ `.sha256`,
  built from `71f98a5` with E9 and the "+"), `pii.ms`, `pii.json`, and the older `blindfold-1e927ab-haps.zip`. The
  repository is public.
- Docs on `main`: README front door (#574), [INSTALL.md](INSTALL.md) (#578, #581: emulator yes; Android and iOS no;
  Mac and Windows hosts untested; retail HarmonyOS needs Huawei's approval), AI_WORKFLOW.md (#576), the paper says E9
  ships (#573), the ID-scan steps in [DEMO.md](DEMO.md) lead with "+" (#577).
- Freeze evidence: sweep 4 on `f1ed8d5`, 10 of 10 golden runs and 73 of 73 device tests
  ([RUNS.md](RUNS.md#sweep-4-on-the-freeze-code-f1ed8d5)). Mate: goldens 7, 3 and 1 live at `91a2191`; golden 8 has
  its host e2e on `main` and has not run on the Mate.
- Video: #568 (pitch arc) in progress with the owner.
- Open: flaky `SettledRead` on-device test; launcher restart after `oniro-app test` ([KNOWN.md](KNOWN.md)).

## Stage

- Panel: <http://localhost:8110/>.
- Between judges: `scripts/demo.sh --reset --instance 1`.
- Keep the emulator window at 360x720; for a bigger view use KDE's zoom, not the window size.
- Steps: [DEMO.md](DEMO.md#the-id-scan-on-the-emulator-golden-9).

## Needs a human (owner decisions)

- Make the repository public and publish the release.
- #561 (draft): the code guard so the agent never presses the final confirm of a payment, purchase or deletion.
- #547: the pitch script, timing table and transition plan.
- The video's voice (#568).
- Declare the pre-event work in the submission form ([KNOWN.md](KNOWN.md)); the draft text is in
  `.agents/reports/submission-draft.md` (gitignored).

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

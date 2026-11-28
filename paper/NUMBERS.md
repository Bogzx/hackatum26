# Where every number comes from

A number may appear in `paper.typ` only if it has a row here. "In the paper" says whether the draft uses it yet.
Sources are files and commands in this repository.

Two marks say what a reader of a fresh clone cannot check:

- **run report**: the number comes from a worker's run log that is not in the repository. Before the paper is
  final it needs a committed result file or the exact command, or the number comes out. None of these numbers
  is in the paper's text today, except where the last column says so.
- **not from a clone**: the number was measured and can be re-checked on the team's machine, but its input (a
  recording, a model file, a prediction file) is not committed or released.

An independent audit re-ran or re-derived the rows of this file on main `e89b9a9` on 2026-11-28 (system
constants, parameter count, development-set counts, live-run counts: confirmed; frozen-set rows: transcription
checked against `docs/EVAL.md`, not re-scored). The floor moves with the rules, so every number that depends
on it names the commit it was measured at.

## System constants (section 2)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Nodes read per screen, at most | 400 | `docs/ARCHITECTURE.md` "One step of the loop", step 1 | system |
| Step limit; invalid actions in a row that end a task | 30; 3 | `docs/ARCHITECTURE.md`, same section | system |
| Approval timeout | 120 s | `docs/ARCHITECTURE.md` "Sink policy" | write side |
| Label distance for the field kind | 120 px | `core/src/fieldkind.ts` `LABEL_RANGE` | write side |
| Sink verdicts per field kind and value type | table 1 | `core/src/sink.ts` `sinkVerdict`; `verdictFor` in `core/src/restore.ts` (password origin, other app, image IBAN with a failed checksum) | write side |
| Word list: the cut per language; name cut; place cut | the 5,000 most frequent words (EN, DE, PL) before filtering; 1,000 Wikidata humans; 50,000 inhabitants | `core/data/README.md`; `core/data/generate.py` `TOP_N`, `NAME_MIN`, `PLACE_MIN` | read side |
| Word list: what the phone ships (at `c5c711a`) | English 7,646 (4,577 words + 3,069 inflections), German 4,677, Polish 4,866, interface words 435, words of the stock apps' strings 2,507 | the header comment of each `core/src/data/words_*.ts` | read side |
| Stock apps whose interface words are on the list | 33 | `core/data/README.md` (`words_platform.ts`) | read side |
| Reviewer: candidates per screen, ids per candidate | 48; 64 | `core/src/pii-encode.ts` `MAX_CANDIDATES`; `ml/model/ENCODING.md` | read side |

## Model (sections 3 and 5)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Target for the factorized model | at most 0.26 MB (a tenth of the 2.6 MB of newmean-pii nano), 84% or more on node pairs (newmean-pii nano scores 84.2) | a design target fixed on 2026-11-28 before training, not a result; the two reference values are in `docs/EVAL.md` | abstract, model |
| Unfactorized model: parameters; embedding share | 1,850,114 = embedding 8192 x 128 (1,048,576) + positions 64 x 128 (8,192) + 4 layers x 198,272 + head 258 | counted from `ml/model/py/train.py` `class D1` with `--layers 4 --width 128`, vocab 8192 (`ml/model/ENCODING.md`), feed-forward 4 x width | model ("1.85 million", "1.05 million") |
| Unfactorized model: file size | 7,439,536 bytes (1,850,114 x 4 = 7,400,456 bytes of weights) | `paper/data/e3-phone.md` row 1. **Not from a clone**: `pii.ms` is not committed and no release holds it; the audit found local copies of that size | model, table 5, table 6 |
| Every factorized-model result | TBD | experiment E6, not run yet | marked TBD |

## Frozen test set (`eval/testset/`, 308 nodes, 55 screens, 10 apps)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Private values / harmless words / common-word names | 179 / 584 / 26 | `eval/testset/METHOD.md` "The test set"; `docs/EVAL.md` table "How the sets were built" | intro, method |
| Scored nodes with / without a private value | 150 / 158 | `eval/testset/METHOD.md` "What is scored" | method |
| Values by kind | 54 names, 48 dates and times, 21 amounts, 17 phones, 9 IBANs, 6 organisations, 6 IDs, 5 addresses, 4 secrets, 4 sensitive phrases, 3 emails, 2 cards | `eval/testset/METHOD.md` "Labels" | method |
| Free-text values | 79 | `docs/EVAL.md` "What is measured" | method |
| `nodes.jsonl` sha256 | `56c5c57f...dec6c` | `docs/EVAL.md`; pinned in `eval/test/testset.test.ts` | no |
| Floor at the freeze | 22/179 leaked, 13/26 names, 81/584 hidden | `eval/testset/METHOD.md` "The floor" | results 6.1 |
| Floor on main `a6ca133` | 12/179 leaked (all free text), 7/26 names, 78/584 hidden | `docs/EVAL.md` "The floor over time"; `cd eval && npm run testset:score -- --types free-text` | intro, results 6.1 |
| Floor on this branch's base `b0e5e7b` | 12/179 leaked, 12/79 free text, 7/26 names, 64/584 hidden | ran `cd eval && npm ci && npm run testset:score -- --types free-text` on 2026-11-28 17:48 EET in the paper worktree | no: tables 2-4 are at `a6ca133` (budget 78) and get re-scored at the final commit |
| Floor on node pairs at `b0e5e7b` | 49.8 [49.5, 50.0] (unchanged) | ran `npm run pairs:score`, same time | table 4 |
| Kinds of the 12 leaks | 7 names, 3 sensitive phrases, 1 ID, 1 address | `docs/EVAL.md` "The floor over time" | results 6.1 |
| Floor + baselines at matched over-masking (<= 78 hidden) | best 6/179 (GLiNER2, label context, 1.23 GB); full table | `docs/EVAL.md` "Test set, floor + model at matched over-masking"; `npm run testset:board -- <preds dir> --types free-text` | table 2 (every row copied from that table) |
| Qwen3-8B judge at threshold 0.5, floor + model | 0/179 leaked, 237/584 hidden (237/78 = 3.04 times the floor) | `docs/EVAL.md`, paragraph under that table | results 6.2 |
| GLiNER2 (span) at threshold 0.5, floor + model | 3/179 leaked, 100/584 hidden | same paragraph | results 6.2 |
| Floor + Qwen3-8B judge at matched over-masking, any context | 12/179, the same as the floor alone | `docs/EVAL.md`, same table | abstract |
| Judge model size | 16.38 GB bf16; "8-billion-parameter" | `docs/EVAL.md` size column; the model's name (Qwen3-8B, `ml/README.md` "Systems"). The exact count 8.19 B is in a **run report** only and is not used | abstract, results 6.2 and 5.3 |
| Floor + R0 (hand rules) | 5/179, 0/26 names, 104/584 hidden; no operating point at the floor's budget | `docs/EVAL.md` "At R0's operating point"; `npm run testset:board -- <dir> --budget 104` | results 6.2, table 3 (every row copied from that table) |

## Pairs set (`eval/pairs/`, 650 pairs)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Pairs: all / node / word; node by range L / R / S; unseen | 650 / 545 / 105; 210 / 210 / 125; 125 | `eval/pairs/README.md` "Pairs per value" | intro (650, 545), method |
| Strings: all; two-word names / one-word names / businesses / unseen | 105; 30 / 30 / 20 / 25 | `eval/pairs/README.md` "Values" | method |
| Bootstrap | 1,000 resamples, fixed seed, 95% | `eval/pairs/README.md` "Scorer" | method |
| `nodes.jsonl` sha256 | `da2d13f5...bf912` | `docs/EVAL.md` | no |
| Text-only systems on node pairs | exactly 50.0 [50.0, 50.0] | `docs/EVAL.md` "Pairs set, pairwise accuracy" (GLiNER, GLiNER2, newmean, PrivacyGuard, span alone) | abstract, intro, table 4 |
| Qwen3-8B judge, whole screen, node pairs | 94.1 [92.3, 96.0]; L 93.3, R 99.5, S 86.4, unseen 92.8 | `docs/EVAL.md`, same table; `npm run pairs:score -- --pred <name>=<file>` | abstract, table 4 |
| Every other row of table 4 (12 rows, 7 columns) | copied cell for cell | `docs/EVAL.md` "Pairs set, pairwise accuracy (system alone)" | table 4, results 6.3 |
| Floor on node pairs | 49.8 [49.5, 50.0] | same table; `npm run pairs:score` | table 4 |
| Pairs fully right at threshold 0.5, best system | 49.9% (newmean-pii large, whole screen) | `docs/EVAL.md` "Limits", "What a pairwise score does not show" | results 6.3 |
| Systems in the comparison | 10 detectors | `ml/README.md` "Systems" (10 keys) | method |
| Runs in the comparison | 24 (10 systems x contexts) | **run report** (baselines worker); no committed list of runs | no |

## Development set (`eval/realdev/`)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Nodes / screens / apps / private values / harmless words | 234 / 33 / 13 / 76 / 571 | `eval/realdev/README.md`; `cd eval && npm run realdev:score` | method |
| Scored nodes with / without a private value | 56 / 178 | `eval/src/keys/RESULTS.md` (all 234 labels) | results 6.4 |
| Floor on the development set at `c5c711a` | 4/76 leaked, 3/7 common-word names, 63/571 harmless words hidden | ran `cd eval && npm ci && npm run realdev:score` on 2026-11-28 18:50 EET in the paper worktree. The same at `e89b9a9` (audit), `53e311a` and `3d751e5` (the two result files below). Older floors hid more: 91/571 at `a927a06` (`eval/realdev/README.md`) | results 6.4 |

## Two shortcuts that do not work (section 6.4)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Nodes with a developer key: harmless / private | 63 of 178 (35.4%) / 29 of 56 (51.8%) | `eval/src/keys/RESULTS.md` (floor at `53e311a`); re-ran `cd eval && npx tsx src/keys/main.ts` at `c5c711a` on 2026-11-28: the same counts | results 6.4 |
| Exempting keyed text from the floor | 43/76 leaked, 51/571 hidden (floor: 4/76, 63/571) | same file, policy `exempt-keyed`; same re-run | results 6.4 |
| Hiding all text without a key, on top of the floor | 3/76 leaked, 341/571 hidden | same file, policy `add-unkeyed`; same re-run | results 6.4 |
| Leave-one-app-out choice | the unchanged floor in all 13 folds | same file | results 6.4 |
| Candidates on the development set: all / harmless / private | 444 / 435 / 9 | `eval/src/recur/RESULTS.md` (floor at `3d751e5`), in pull request #323, open on 2026-11-28 18:50 | results 6.4 |
| Harmless candidates that recur as the same text and role in the app's other screens (whole pool); private ones | 14.7%; 0 of 9 | same file, section 1 | results 6.4 |
| One run on unedited dumps, chat list then thread: private words recurring with the same text and role | 12 of 12 (one thread), 7 of 7 (another) | same file, section 4 | results 6.4 |
| Same, when position and a distinct screen are also required | 0 of 12, 0 of 7 | same file, section 4 | results 6.4 |
| That variant at the floor's budget, on top of floor plus the unfactorized model | 2/76 leaked with it and without it (floor alone 4/76, 63/571 hidden) | same file, section 2. **Not from a clone**: the model's prediction file on the development set is not committed | results 6.4 |

## Judge as a per-word labeller

Both rows are **run report** only: neither number is in a committed file, and re-measuring needs the 8B judge on
a GPU.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Judge vs construction labels, per-word AUC | 0.767 (names 0.862, firms 0.651) on 941 candidates of 76 generated screens | **run report** (distillation labeller, `python -m distill.label` on `gen.py --n 60 --seed 77`) | no number in the paper; section 6.5 is TBD |
| Judge ms per candidate (RTX 4090, bf16) | 26 | **run report**, same | no |

## Unfactorized model: training and development numbers

All **run report** (model worker): no committed metrics or log. The generator, trainer and encoder are under
`ml/model/`. None of these numbers is in the paper; section 6.6 is TBD.

| Number | Value | Source | In the paper |
|---|---|---|---|
| In-distribution dev AUC | ~0.9997 | **run report** (training log, `ml/model/py/train.py`) | no |
| Held-out layouts (6 templates out), 3 seeds, mean AUC | 4x128 with structure dropout 0.974; structure off 0.981; 2x128 0.963 | **run report** (`train.py --holdout-family`) | no |
| Development set, floor plus model "R1" | run report: floor 4/76, 3/7, 105/571 hidden and floor + R1 2/76, 1/7, 115/571. The floor commit of that run was not recorded; today's floor hides 63/571 (row above), so the 105 and the 115 do not describe today's rules | **run report**, and **not from a clone**: R1's prediction file is not committed, and which run is "R1" is not recorded | no |

## On the phone (table 6)

Measured by the device worker on 2026-11-28; the measurement record with the setup and the command for each
row is `paper/data/e3-phone.md`. **Not from a clone**: the rows need the emulator and the model file, and the
thread-count row came from a throwaway build with timing probes. The audit checked the transcription only.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Model file | 7,439,536 bytes | `paper/data/e3-phone.md` row 1 | table 6 |
| Load | 16 ms | row 4 | table 6 |
| Per candidate, 2 threads, extension | 8.9-9.5 ms | row 5 | table 6 |
| Per screen, 14 / 26 / 48 candidates | 125 / 230-248 / 431-476 ms | row 6 | table 6 |
| Encoding per screen | 2-47 ms | row 7 | table 6 |
| 1 / 2 / 4 threads, median of 20 | 17 / 9-10 / 9 ms | row 8 | table 6 |
| Memory (PSS), idle / model loaded | 29.2 / 83.0 MB | row 12 | table 6 |
| Per candidate in the test runner's process | 19-21 ms | row 5 | section 7 |

## Live agent runs (`eval/RESULTS.md`)

**Not from a clone**: the recordings are in gitignored `eval/runs/` directories on the team's machine. The audit
re-scored them there with the code of main `e89b9a9` and got the same counts. A fresh live run costs money and
was not done.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Task success, five payment tasks x 3 runs (rules at `ef5e8fc`) | 14/15 with masking on, 13/15 off | `eval/RESULTS.md` "Final run", Headline; the run's own `summary.md` (audit) | limits |
| Private values that reached the cloud, same run | 43/408 on, 379/408 off | `eval/RESULTS.md` "Correction"; `cd eval && npm run rescore -- <runs>` (audit) | no |
| Runs of the `rent` task with masking on in which a chat write with held-back values was asked about and declined | at least 11 of 19: first run 2 of 3, second run 3 of 3, third run 0 of 3, final run 2 of 3, plan-v4 check 0 of 1 (its declined write went to a reference field), three more runs 3 of 3, plan-v5 at least 1 of 3 | `eval/RESULTS.md`: "Why the 7 failed runs failed", "Why `rent` still fails with Blindfold on", "Third run", "Reading", "plan-v4 check", "`rent` with Blindfold on, 3 more runs". Counted from the text of that file, not re-derived from the recordings | section 2.3 |

## Not measured (say so in the text)

- The restore policy under injected instructions: not measured (the experiment was dropped).
- Layout variety vs transfer (experiment E2), the judge per word (E1), the factorized model (E6): no result yet.
- Any run on a physical device.
- Any second annotator or user study.

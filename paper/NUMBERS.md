# Where every number comes from

A number may appear in `paper.typ` only if it has a row here. "In the paper" says whether the draft uses it yet.
Sources are files and commands in this repository. Rows marked **run report** come from a worker's run log that
is not in the repository yet; before the paper is final each needs a committed result file or the exact command,
or the number comes out.

## System constants (section 3)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Nodes read per screen, at most | 400 | `docs/ARCHITECTURE.md` "One step of the loop", step 1 | system |
| Step limit; invalid actions in a row that end a task | 30; 3 | `docs/ARCHITECTURE.md`, same section | system |
| Approval timeout | 120 s | `docs/ARCHITECTURE.md` "Sink policy" | write side |
| Label distance for the field kind | 120 px | `core/src/fieldkind.ts` `LABEL_RANGE` | write side |
| Sink verdicts per field kind and value type | table 1 | `core/src/sink.ts` `sinkVerdict`; `verdictFor` in `core/src/restore.ts` (password origin, other app, image IBAN with a failed checksum) | write side |
| Word list: words per language; name cut; place cut | top 5,000 (EN, DE, PL); 1,000 Wikidata humans; 50,000 inhabitants | `core/data/README.md` | read side |
| Stock apps whose interface words are on the list | 33 | `core/data/README.md` (`words_platform.ts`) | read side |
| Reviewer: candidates per screen, ids per candidate | 48; 64 | `core/src/pii-encode.ts` `MAX_CANDIDATES`; `ml/model/ENCODING.md` | read side |

## Frozen test set (`eval/testset/`, 308 nodes, 55 screens, 10 apps)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Private values / harmless words / common-word names | 179 / 584 / 26 | `eval/testset/METHOD.md` "The test set"; `docs/EVAL.md` table "How the sets were built" | intro, method |
| Scored nodes with / without a private value | 150 / 158 | `eval/testset/METHOD.md` "What is scored" | method |
| Values by kind | 54 names, 48 dates and times, 21 amounts, 17 phones, 9 IBANs, 6 organisations, 6 IDs, 5 addresses, 4 secrets, 4 sensitive phrases, 3 emails, 2 cards | `eval/testset/METHOD.md` "Labels" | method |
| Free-text values | 79 | `docs/EVAL.md` "What is measured" | method |
| `nodes.jsonl` sha256 | `56c5c57f...dec6c` | `docs/EVAL.md`; pinned in `eval/test/testset.test.ts` | no |
| Floor at the freeze | 22/179 leaked, 13/26 names, 81/584 hidden | `eval/testset/METHOD.md` "The floor" | results 5.1 |
| Floor on main `a6ca133` | 12/179 leaked (all free text), 7/26 names, 78/584 hidden | `docs/EVAL.md` "The floor over time"; `cd eval && npm run testset:score -- --types free-text` | intro, results 5.1 |
| Floor on this branch's base `b0e5e7b` | 12/179 leaked, 12/79 free text, 7/26 names, 64/584 hidden | ran `cd eval && npm ci && npm run testset:score -- --types free-text` on 2026-11-28 17:48 EET in the paper worktree | no: tables 2-4 are at `a6ca133` (budget 78) and get re-scored at the final commit |
| Floor on node pairs at `b0e5e7b` | 49.8 [49.5, 50.0] (unchanged) | ran `npm run pairs:score`, same time | table 4 |
| Kinds of the 12 leaks | 7 names, 3 sensitive phrases, 1 ID, 1 address | `docs/EVAL.md` "The floor over time" | results 5.1 |
| Floor + baselines at matched over-masking (<= 78 hidden) | best 6/179 (GLiNER2, label context, 1.23 GB); full table | `docs/EVAL.md` "Test set, floor + model at matched over-masking"; `npm run testset:board -- <preds dir> --types free-text` | table 2 (every row copied from that table) |
| Qwen3-8B judge at threshold 0.5, floor + model | 0/179 leaked, 237/584 hidden (237/78 = 3.04 times the floor) | `docs/EVAL.md`, paragraph under that table | results 5.2 |
| GLiNER2 (span) at threshold 0.5, floor + model | 3/179 leaked, 100/584 hidden | same paragraph | results 5.2 |
| Floor + Qwen3-8B judge at matched over-masking, any context | 12/179, the same as the floor alone | `docs/EVAL.md`, same table | abstract |
| Judge model size | 16.38 GB bf16; "8-billion-parameter" | `docs/EVAL.md` size column; the model's name (Qwen3-8B, `ml/README.md` "Systems"). The exact count 8.19 B is in a **run report** only and is not used | abstract, results 5.2 and 5.3 |
| Floor + R0 (hand rules) | 5/179, 0/26 names, 104/584 hidden; no operating point at the floor's budget | `docs/EVAL.md` "At R0's operating point"; `npm run testset:board -- <dir> --budget 104` | results 5.2, table 3 (every row copied from that table) |

## Pairs set (`eval/pairs/`, 650 pairs)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Pairs: all / node / word; node by range L / R / S; unseen | 650 / 545 / 105; 210 / 210 / 125; 125 | `eval/pairs/README.md` "Pairs per value" | intro (650, 545), method |
| Strings: all; two-word names / one-word names / businesses / unseen | 105; 30 / 30 / 20 / 25 | `eval/pairs/README.md` "Values" | method |
| Bootstrap | 1,000 resamples, fixed seed, 95% | `eval/pairs/README.md` "Scorer" | method |
| `nodes.jsonl` sha256 | `da2d13f5...bf912` | `docs/EVAL.md` | no |
| Text-only systems on node pairs | exactly 50.0 [50.0, 50.0] | `docs/EVAL.md` "Pairs set, pairwise accuracy" (GLiNER, GLiNER2, newmean, PrivacyGuard, span alone) | abstract, intro, table 4 |
| Qwen3-8B judge, whole screen, node pairs | 94.1 [92.3, 96.0]; L 93.3, R 99.5, S 86.4, unseen 92.8 | `docs/EVAL.md`, same table; `npm run pairs:score -- --pred <name>=<file>` | abstract, table 4 |
| Every other row of table 4 (12 rows, 7 columns) | copied cell for cell | `docs/EVAL.md` "Pairs set, pairwise accuracy (system alone)" | table 4, results 5.3 |
| Floor on node pairs | 49.8 [49.5, 50.0] | same table; `npm run pairs:score` | table 4 |
| Pairs fully right at threshold 0.5, best system | 49.9% (newmean-pii large, whole screen) | `docs/EVAL.md` "Limits", "What a pairwise score does not show" | results 5.3 |
| Systems in the comparison | 10 detectors | `ml/README.md` "Systems" (10 keys) | method |
| Runs in the comparison | 24 (10 systems x contexts) | **run report** (baselines worker) | no |

## Development set (`eval/realdev/`)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Nodes / screens / apps / private values / harmless words | 234 / 33 / 13 / 76 / 571 | `eval/realdev/README.md` | method |

## Judge as a per-word labeller

| Number | Value | Source | In the paper |
|---|---|---|---|
| Judge vs construction labels, per-word AUC | 0.767 (names 0.862, firms 0.651) on 941 candidates of 76 generated screens | **run report** (distillation labeller, `python -m distill.label` on `gen.py --n 60 --seed 77`); check `ml/distill/README.md` | abstract (as "poor judge of single words", no figure yet) |
| Judge ms per candidate (RTX 4090, bf16) | 26 | same | no |

## Trained on-device reviewer (D1 and ablations)

All **run report** (model worker); the generator, trainer and encoder are under `ml/model/`.

| Number | Value | Source | In the paper |
|---|---|---|---|
| In-distribution dev AUC | ~0.9997 | training log, `ml/model/py/train.py` | no |
| Held-out layouts (6 templates out), 3 seeds, mean AUC | D1 4x128 with structure dropout 0.974; structure off (A1) 0.981; D1 2x128 0.963 | `train.py --holdout-family`, leave-layouts-out runs | no |
| Size of the shipped candidate | 4 layers x 128, `.ms` 7,439,536 bytes | export log, `ml/model/finalize.sh` | no |
| Realdev (`eval/realdev`, 234 nodes, 33 screens, 76 values) | floor 4/76 leaked, 3/7 names, 105/571 hidden; floor + R1 2/76, 1/7, 115/571; at the matched budget the model adds nothing | `cd eval && npm run realdev:score -- --pred <n>=<file> --threshold <t>` | no |

## On the phone (Oniro emulator, 2 vCPUs, MindSpore Lite, fp32)

All **run report** (device worker); the adapter is `device/entry/src/main/ets/ml/`.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Per candidate, 4x128 encoder, in the accessibility extension | 8-9.6 ms; 48 candidates ~445 ms | on-device probe, 20 runs | no |
| Per candidate, 2x128 | 5 ms | same | no |
| Batch of 48 in one call | 481-486 ms, slower than one at a time | same | no |
| Process memory with the model loaded | +49 MB PSS | `hidumper --mem <pid>` | no |

## Live agent runs (`eval/RESULTS.md`)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Task success, five payment tasks x 3 runs | 14/15 with masking on, 13/15 off | `eval/RESULTS.md` "Final run", Headline | no |
| Private values that reached the cloud | 43/408 on, 379/408 off | `eval/RESULTS.md` "Correction"; `cd eval && npm run rescore -- <runs>` | no |
| Benign misdirected writes refused by the sink policy | to extract | `eval/RESULTS.md` (`rent` runs) | no |

## Not measured (say so in the text)

- Restore-time exfiltration under injection (experiment E4): no result yet.
- Layout variety vs transfer (experiment E2): no result yet.
- Any run on a physical device.
- Any second annotator or user study.

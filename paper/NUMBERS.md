# Where every number comes from

A number may appear in `paper.typ` only if it has a row here. "In the paper" says whether the draft uses it yet.
Sources are files and commands in this repository. Rows marked **run report** come from a worker's run log that
is not in the repository yet; before the paper is final each needs a committed result file or the exact command,
or the number comes out.

## Frozen test set (`eval/testset/`, 308 nodes, 55 screens, 10 apps)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Private values / harmless words / common-word names | 179 / 584 / 26 | `eval/testset/METHOD.md` "The test set"; `docs/EVAL.md` table "How the sets were built" | intro |
| Free-text values | 79 | `docs/EVAL.md` "What is measured" | no |
| `nodes.jsonl` sha256 | `56c5c57f...dec6c` | `docs/EVAL.md`; pinned in `eval/test/testset.test.ts` | no |
| Floor at the freeze | 22/179 leaked, 13/26 names, 81/584 hidden | `eval/testset/METHOD.md` "The floor" | no |
| Floor on main `a6ca133` | 12/179 leaked (all free text), 7/26 names, 78/584 hidden | `docs/EVAL.md` "The floor over time"; `cd eval && npm run testset:score -- --types free-text` | intro |
| Floor + baselines at matched over-masking (<= 78 hidden) | best 6/179 (GLiNER2, label context, 1.23 GB); full table | `docs/EVAL.md` "Test set, floor + model at matched over-masking"; `npm run testset:board -- <preds dir> --types free-text` | no |
| Qwen3-8B judge at threshold 0.5, floor + model | 0/179 leaked, 237/584 hidden | `docs/EVAL.md`, paragraph under that table | no |
| Floor + Qwen3-8B judge at matched over-masking, any context | 12/179, the same as the floor alone | `docs/EVAL.md`, same table | abstract |
| Judge model size | 8.19 B parameters, 16.38 GB bf16 | `docs/EVAL.md` size column (16.38 GB); parameter count from the **run report** (baselines worker) | abstract ("8-billion-parameter") |
| Floor + R0 (hand rules) | 5/179, 0/26 names, 104/584 hidden; no operating point at the floor's budget | `docs/EVAL.md` "At R0's operating point" | no |

## Pairs set (`eval/pairs/`, 650 pairs)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Pairs: all / node / word; node by range L / R / S; unseen | 650 / 545 / 105; 210 / 210 / 125; 125 | `eval/pairs/README.md` "Pairs per value" | intro (650, 545) |
| `nodes.jsonl` sha256 | `da2d13f5...bf912` | `docs/EVAL.md` | no |
| Text-only systems on node pairs | exactly 50.0 [50.0, 50.0] | `docs/EVAL.md` "Pairs set, pairwise accuracy" (GLiNER, GLiNER2, newmean, PrivacyGuard, span alone) | abstract, intro |
| Qwen3-8B judge, whole screen, node pairs | 94.1 [92.3, 96.0]; L 93.3, R 99.5, S 86.4, unseen 92.8 | `docs/EVAL.md`, same table; `npm run pairs:score -- --pred <name>=<file>` | abstract |
| Qwen3-8B judge, label + neighbours | 84.1 [81.4, 86.6]; S 57.2 | same table | no |
| newmean-pii nano (2.6 MB), whole screen | 84.2 [81.3, 87.3]; S 63.2; word pairs 4.8 | same table | no |
| GLiNER-PII large, whole screen | 71.7 [68.2, 75.2] | same table | no |
| Floor on node pairs | 49.8 [49.5, 50.0] | same table; `npm run pairs:score` | no |
| Systems in the comparison | 24 runs (10 systems x contexts) | **run report** (baselines worker) and `ml/README.md` | no |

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

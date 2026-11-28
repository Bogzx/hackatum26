# B5: the 8B judge as a pairwise teacher for a tiny student (2026-11-28)

All numbers are dev numbers (MEASURED). Neither test set (`eval/testset`, `eval/pairs`) was read.

## Answer
- **The judge did not help.** Every way of adding its same-word context preferences to the loss scored at or below
  the matched control on held-out families, and more judge influence scored lower.
- **The small student itself works.** Trained on construction labels only, an 85k-parameter model (360.7 KB `.ms`,
  1.1 ms per screen on dev1) leaks 1 of 63 realdev values and 0 of 7 word-names at floor + 17, on three of three
  seeds (floor alone: 4 and 3; D1 R1c, 7.44 MB: 2 and 2).
- **It is not the bake-off's strongest model.** tpl-comms' gradient-boosted trees (about 100 KB) are ahead on
  held-out AUC (0.968-0.976 against about 0.95) and devhard (87-92 against 73-77).

## What was built
Student: D1's shape, small. Hashed embedding (8192 x 8 / 16 / 32), projection to width 32 / 48 / 64, 2 transformer
layers, 4 heads (`xxs` 85,026 params, `xs` 172,978, `s` 335,426), same pii-encode-v3 ids as D1. 3 epochs,
batch 1024, AdamW 1e-3, structure dropout 0.5, segment dropout 0.3.

Loss: cross-entropy on construction labels for every row, plus `lam` x a ranking loss on pairs of one word in two
contexts (256 pairs per step). The judge's per-word value is never a target.

| arm | pairs ordered by |
|---|---|
| `base` | none |
| `cpair` (control) | construction labels, on the candidates the judge labelled |
| `jrank` | the judge's log-odds, where they differ by >= 2 |
| `jrank --pair-filter agree` | judge pairs the labels neither contradict nor tie (judge as confidence weight) |
| `jrank --pair-filter differ` | judge pairs whose generated members have different labels |
| `jrank --real --pair-filter real` | judge pairs with a member on a real, unlabelled screen only |

## What the teacher knows (33,253 generated + 1,391 real candidates, 624 words)
- Judge per-word AUC against construction on these (ambiguous) words: 0.790.
- On same-word pairs with different labels the judge orders 76.3 % correctly, 71.4 % by >= 2 log-odds, and is
  wrong by >= 2 on 18.1 %.
- Of the judge's own confident pairs, 63.7 % are two equally labelled contexts and 7.3 % contradict the labels.
  The `agree` / `differ` filters were added after the first `jrank` run lost, to test those two groups.

## Results (trained without comms, media, orders, travel, wallet)
realdev: values leaked excluding clock times (of 63) at <= 105 of 571 harmless words hidden; word-names of 7.
devhard: recall % excluding clock times at +0.1 pt. Mean [min-max] over seeds.

| arm, size | lam | seeds | devpairs node % | realdev leaked (word-names), per seed | devhard % | held-out AUC | dev recall % @ 0.1 % FPR |
|---|---|---|---|---|---|---|---|
| floor, rules only | - | - | - | 4 (3) | 72.4 | - | - |
| base s | - | 1 | 96.3 | 2 (1) | 76.5 | 0.9509 | 67.0 |
| base xs | - | 3 | 97.5 [97.1-97.7] | 1 (0), 2 (1), 1 (0) | 75.1 [72.9-76.4] | 0.9495 [0.9478-0.9510] | 59.3 |
| base xxs | - | 3 | 97.5 [97.1-97.7] | 1 (0), 1 (0), 1 (0) | 75.7 [74.9-77.3] | 0.9364 [0.9329-0.9387] | 44.4 |
| cpair s, 80k candidates | 0.5 | 1 | 97.4 | 2 (1) | 74.7 | 0.9357 | 65.2 |
| cpair s | 0.5 | 1 | 97.0 | 2 (1) | 74.8 | 0.9342 | 64.5 |
| jrank s | 0.5 | 1 | 95.2 | 2 (1) | 74.7 | 0.9132 | 18.8 |
| jrank s + train-real | 0.5 | 1 | 95.7 | 2 (1) | 75.1 | 0.9064 | 17.4 |
| cpair xs | 0.1 | 1 | 97.5 | 1 (0) | 72.9 | 0.9463 | 60.0 |
| jrank xs | 0.1 | 1 | 95.2 | 1 (0) | 76.0 | 0.9365 | 33.0 |
| jrank xs, agree | 0.2 | 1 | 97.6 | 1 (0) | 74.9 | 0.9398 | 58.1 |
| jrank xs, differ + train-real | 0.1 | 1 | 95.2 | 3 (2) | 73.7 | 0.9336 | 31.5 |
| jrank xs, real only (train-real + train-mate) | 0.1 | 3 | 96.7 [96.5-97.0] | 2 (1), 1 (1), 2 (2) | 73.2 [72.5-74.3] | 0.9458 [0.9425-0.9488] | 53.1 |

Reading it:
- Seed spread is large on realdev (one value is 1.6 points) and devhard (3.5 points). Held-out AUC (44,608
  candidates) is the steadiest column; its seed range for `base xs` is 0.003.
- Single-seed judge arms 0.01 or more below `base xs` (0.9365, 0.9336, 0.913, 0.906) are outside that range.
  `agree` (0.9398 against `cpair` 0.9463, one seed each, different `lam`) is a weaker comparison.
- The real-screen arm is the one place construction labels say nothing. Over 3 seeds it is not better than `base`
  on any column.
- The ranking loss itself costs held-out AUC: `cpair` at lam 0.5 is 0.015 below `base s`.

## Full-data students (every family; the ones to ship)
No held-out number of their own; the held-out column is the same recipe and seed without the five families.

| run | `.ms` | ms/screen, dev1 1 thread | devpairs % | realdev (word-names), harmless | devhard % | held-out AUC (recipe) |
|---|---|---|---|---|---|---|
| all-full-base-xs-s0 (candidate) | 712,552 B | 1.5 | 97.4 | 1 (0), 105 | 76.0 | 0.9497 |
| all-full-base-xxs-s2 | 360.7 KB | 1.1 | 97.4 | 1 (0), 105 | 77.2 | 0.9329 |

All three `xxs` full seeds: 1 of 63, 0 of 7. All three `xs` full seeds: 1 (0), 2 (1), 1 (1).
ms/screen is `time_onnx.py` on dev1 (a desktop in use), median over 314 held-out screens, model only.

## Pre-registered candidate (frozen 2026-11-28 23:50 EET, before any test-set score)
- Run `all-full-base-xs-s0` (the judge is **not** in it). Rule: the size with the higher held-out AUC without the
  five (`xs`), then the full-data seed with the fewest realdev leaks, then word-names.
- Threshold (realdev, floor + 17 at core `f1b50e2`): `0.010647888295352459`.
  Dev 0.1 % FPR threshold, for reference: `0.9786539481712341`.
- `pii.ms` sha256 `1c50f18c781328f1ab1d909c4d4a526f3ba0f345fc2736a9e37a2fdcb817b50a` (712,552 bytes; MS Lite
  2.3.1 benchmark 20/20 golden inputs against ONNX). ONNX sha256
  `4f9878359b3b531ad919d1f0b9da739686c97862b33244d42a8c6983809a8fd7`.
- Files: main clone `private/models/distill/` (`pii.ms`, `pii.onnx`, `pii.json`, `golden-io.json`, `SHA256SUMS`).
- fp16 `.ms` (366,592 bytes, `pii.fp16.ms`) is **not** verified: 4/20 golden inputs within the benchmark's
  relative threshold. Rounding the weights to fp16 in PyTorch gives the same devpairs, realdev and devhard counts;
  the `.ms` file itself was not scored.

## Limits
- realdev and devhard share stock apps with the `oh_*` training families and realdev is used to pick the threshold.
  The scorer's LOAO column leaves one app out of the threshold choice only. Leave-one-app-out **training** (E2) was
  not run.
- Trained on `data-v14` (core `f1b50e2`, main `65e6dcb`, with lookup variants and the label audit); the D1 reference
  rows use `data-v13`. The thresholds and budget belong to core `f1b50e2`; after the 00:00 freeze they need a
  re-encode.
- The judge labelled 33,253 of the 80,012 sampled candidates (stopped to free the GPU); `cpair` s on all 80,012 is
  the first `cpair` row.
- The prefix-sharing judge differs slightly from the original: on 600 candidates mean |p diff| 0.009, max 0.44,
  7 yes/no flips; 2.4x faster.
- Nothing ran on a phone or emulator.

## Reproduce (4090 pod; every GPU step under `/workspace/gpuslot`)
`W=/workspace/tpl-travel`, code copied to `$W/code/{bakeoff,common,baselines,distill,model/py}` from `ml/`.
```
# data: ml-model's data-v14 (train.ids.bin sha256 548cd5af...)
python bakeoff/distill/label_fast.py sample --data /workspace/ml-model/data-v14 --candidates 80000 --per-word 600 --out $W/judge/in
HF_HOME=/workspace/ml-base/hf HF_HUB_OFFLINE=1 PYTHONPATH=. python bakeoff/distill/label_fast.py label \
  --in $W/judge/in --out $W/judge/out --max-minutes 12          # repeat while it exits 3
# real screens: ids with ml/model/js/src/ids-cli.ts at core f1b50e2; train-real's judge file is distill-v1's,
# train-mate was labelled with the same label_fast.py command
python prep.py --data /workspace/ml-model/data-v14 --judge <judged jsonl> --out $W/prep \
  --real <train-real ids prefix> /workspace/shared/distill-v1/train-real.jsonl /workspace/shared/train-real/screens.jsonl \
  --real <train-mate ids prefix> <mate judged jsonl> /workspace/shared/train-mate/screens.jsonl
# a1.npy (train_view.structure_off of train.ids.bin) is written by prep.py
./students.sh $W/prep base:xs:0:full-base base:xs:0:base "jrank:xs:0:r3-jreal:--lam 0.1 --real --pair-filter real"
python export_student.py --run $W/runs/all-full-base-xs-s0 --bundle /workspace/shared/bakeoff
# dev1
./finalize.sh <run dir>
ml/bakeoff/score.sh --name <run> --budget 105 --devpairs dp.jsonl --realdev rd.jsonl --devhard dh.jsonl \
  --heldout ho.jsonl --bytes <run>/pii.ms --onnx <run>/pii.onnx --time-python <python with onnxruntime>
python3 summarize.py out/<run>...
uvx --with numpy pytest -q test_distill_bet.py
```
Exact flags of every run are in its `config.json` (`$W/runs/<run>/`). Rounds 1 and 2 used the judge file as it stood
then (17,614 judged candidates); the first `cpair s` run used all 80,012 sampled candidates with their labels.

# Model bake-off leaderboard

Dev numbers only: the frozen test set and `eval/pairs` are not scored here (masker does that, once, for a
candidate named beforehand). Every row comes from `ml/bakeoff/score.sh`.

## Rows

All at scoring commit `f1b50e2`, realdev budget **floor + 17** harmless words (`--budget 105`).

| system | size | ms/screen (dev1) | devpairs-v2 node % [95% CI] | realdev leaked, excl. clock times (PRIMARY) | realdev leaked, all types | word-names | harmless | threshold | LOAO leaked, excl. clock times | LOAO all types (word-names) at harmless | devhard recall % excl. clock times at +0.1 pt | devhard recall % all types | held-out AUC pooled | mean of 5 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| floor (today, rules only) | - | not measured | - | 4/63 | 4/76 | 3/7 | 88/571 | none | 4/63 | 4/76 (3/7) at 88/571 | 72.4 (912/1260) | 77.1 (1172/1520) at +0/11420 | - | - |
| D1 R1c (v9) | 7.44 MB .ms | 10.3 | 97.7 [97.0, 98.3] | 2/63 | 2/76 | 2/7 | 105/571 | 0.731194794178009 | 3/63 | 3/76 (2/7) at 104/571 | 73.5 (926/1260) | 78.0 (1186/1520) at +0/11420 | 0.8694 † | 0.8779 † |
| A1 (v7, structure off) | 7.44 MB .ms | 10.4 | 50.0 [50.0, 50.0] | 4/63 | 4/76 | 3/7 | 105/571 | 0.9997852444648743 | 4/63 | 4/76 (3/7) at 107/571 | 72.8 (917/1260) | 77.4 (1177/1520) at +0/11420 | 0.8543 † | 0.8759 † |
| D1 held-out reference (data-v13 without the five) | 7.46 MB onnx | 10.8 | 97.1 [96.2, 98.0] | 2/63 | 2/76 | 1/7 | 105/571 | 0.013653790578246117 | 2/63 | 2/76 (1/7) at 112/571 | 73.0 (920/1260) | 77.6 (1180/1520) at +0/11420 | 0.9571 | 0.9594 |
| newmean-pii nano (screen) | 2.6 MB q4 onnx | not measured | 48.6 [45.4, 51.8] | 2/63 | 2/76 | 1/7 | 105/571 | 0.3062666654586792 | 2/63 | 2/76 (1/7) at 106/571 | 72.8 (917/1260) | 77.4 (1177/1520) at +10/11420 | 0.8064 | 0.8260 |
| Qwen3-8B judge (screen) | 16.38 GB bf16 | not measured | 88.3 [86.2, 90.3] | 1/63 | 1/76 | 0/7 | 105/571 | 0.9999039018762622 | 1/63 | 1/76 (0/7) at 109/571 | - | - | - | - |
| trees s100pc (GBDT, today's PiiCandidate fields) | 99.9 KB .bfgb | 1.15 ‡ | 97.7 [97.0, 98.3] | 0/63 | 0/76 | 0/7 | 105/571 | 0.04673816318999104 | 0/63 | 0/76 (0/7) at 126/571 | 87.2 (1099/1260) | 89.4 (1359/1520) at +3/11420 | 0.9685 | 0.9690 |
| trees s100nopi (GBDT) | 99.8 KB .bfgb | 1.26 ‡ | 97.7 [97.0, 98.3] | 1/63 | 1/76 | 0/7 | 105/571 | 0.0378911402451596 | 0/63 | 0/76 (0/7) at 133/571 | 91.7 (1156/1260) | 93.2 (1416/1520) at +4/11420 | 0.9738 | 0.9759 |
| trees t100b (GBDT + name prior) | 432.6 KB (.bfgb + prior) | 1.12 ‡ | 97.7 [97.0, 98.3] | 0/63 | 0/76 | 0/7 | 105/571 | 0.020857326628204397 | 0/63 | 0/76 (0/7) at 131/571 | 91.3 (1151/1260) | 92.8 (1411/1520) at +6/11420 | 0.9759 | 0.9777 |
| trees s50nopi (GBDT) | 49.9 KB | not measured | 97.7 [97.0, 98.3] | 1/63 | 1/76 | 0/7 | 105/571 | 0.08756368237067369 | 1/63 | 1/76 (0/7) at 120/571 | 91.8 (1157/1260) | 93.2 (1417/1520) at +2/11420 | 0.9676 | 0.9692 |
| distill base-xs, 173k params, labels only (candidate) | 712.6 KB | 1.5 | 97.4 [96.5, 98.1] | 1/63 | 1/76 | 0/7 | 105/571 | 0.010647888295352459 | 1/63 | 1/76 (0/7) at 104/571 | 76.0 (957/1260) | 80.1 (1217/1520) at +11/11420 | 0.9497 § | 0.9481 § |
| distill base-xxs, 85k params, labels only | 360.7 KB | 1.1 | 97.4 [96.5, 98.1] | 1/63 | 1/76 | 0/7 | 105/571 | 0.008667131885886192 | 1/63 | 1/76 (0/7) at 106/571 | 77.2 (973/1260) | 81.1 (1233/1520) at +9/11420 | 0.9329 § | 0.9337 § |
| distill B5 judge-pairs (agree), 173k params, held-out recipe | 173k params | not measured | 97.6 [96.9, 98.3] | 1/63 | 1/76 | 0/7 | 105/571 | 0.007241790648549795 | 1/63 | 1/76 (0/7) at 106/571 | 74.9 (944/1260) | 79.2 (1204/1520) at +11/11420 | 0.9398 | 0.9426 |
| BX 1024x32 byte n-grams, seed 2, packed (frozen run) ¶ | 83.8 KB .npz | 1.8 ¶ | 95.4 [94.2, 96.5] | 2/63 | 2/76 | 1/7 | 105/571 | 0.004638080485165119 | 1/63 | 1/76 (1/7) at 107/571 | 73.9 (931/1260) | 78.4 (1191/1520) at +11/11420 | 0.9625 | 0.9616 |
| BX 1024x32, seed 0 | 83.8 KB .npz | 1.8 ¶ | 97.2 [96.5, 98.0] | 1/63 | 1/76 | 1/7 | 105/571 | 0.008741751313209534 | 1/63 | 1/76 (1/7) at 122/571 | 74.2 (935/1260) | 78.6 (1195/1520) at +11/11420 | 0.9588 | 0.9603 |
| BX 1024x32, seed 1 | 83.8 KB .npz | 1.8 ¶ | 97.7 [97.0, 98.3] | 0/63 | 0/76 | 0/7 | 105/571 | 0.005947228521108627 | 0/63 | 0/76 (0/7) at 112/571 | 72.6 (915/1260) | 77.3 (1175/1520) at +11/11420 | 0.9626 | 0.9656 |

‡ Trees (`ml/bakeoff/trees/RESULTS.md`): `predict.ts` on dev1, one thread, features and trees together, over the held-out screens; the D1 times are `time_onnx.py`, model only. Their training screens are newer than data-v13 (label audit, today's templates); the D1 control on the same rows has not finished. devhard moves by up to 8 points between seeds of one tree recipe.

§ Distilled-student bet (`ml/bakeoff/distill/RESULTS.md`): these two models trained on every family, so the held-out cells are the same recipe and seed without the five. Trained on data-v14. Adding the 8B judge's pair preferences did not help. D1 times and these are `time_onnx.py` on dev1, model only.

¶ Byte-level bet (`ml/bakeoff/bytes/RESULTS.md`): no vocabulary; each of D1's 64 keys gets a vector from hashed UTF-8 byte n-grams of its value. Trained on data-v13 without the five families; picked by `ml/bakeoff/bytes/SELECTION.md` (3-seed mean of the mean of 5: 1024x32 0.9625, 2048x32 0.9616, 4096x32 0.9613). Size is `bx.packed.npz` (int8 gram table, fp16 rest); the frozen row is scored from those packed weights, the seed 0 and 1 rows from fp32 (seed 0 packed gives the same counts). ms/screen is `time_bx.py` on dev1 back to back with `time_onnx.py` on D1's held-out reference (10.3 ms then), model only, measured on seed 0 (the seeds share architecture and size), since `time_onnx.py` feeds `ids` and cannot run BX. Masker's packet is the same config trained on all data at the 00:00 freeze commit 5fd5a84 (`PREREG.md`).

† R1c and A1 were trained on older data with only the first seven families, which include `orders`, one of the five
held-out ones. The number to beat on held-out screens is the `D1 held-out reference` row: D1 4x128 with its ship
augmentations, seed 2, 3 epochs on `data-v13` minus the five families (`gpu:/workspace/bakeoff/runs/ho5-d1-s2`,
commands in `/workspace/bakeoff/ref.sh`).

## What the columns mean

- **Excluding clock times (PRIMARY) / all types** (rule from orch1, 2026-11-28, before R2 was scored): since core
  #337 clock times are readable by design. The primary column reads the labels as `ml/model/py/relabel.py` at
  `9c821a1` does: a DATE value that is only a clock time is not a value, and a date with a time keeps its date part.
  Labels are not edited. The excluded words are neither values nor harmless words, so the harmless count, the budget
  and the threshold are the same in both columns. The same applies to every system, the floor included.
- **Budget, floor + 17:** floor + model may hide at most the floor's own harmless words at the scoring commit plus 17
  (3.0 % of 571). At `f1b50e2` the floor hides 88, so 105. The threshold is the lowest one that stays within it,
  printed at full precision: pass it back with `--threshold` and you get the same counts. A floor over the budget
  prints `infeasible`. **At the 00:00 floor freeze the budget is recomputed**: run with `BAKEOFF_PIN=<freeze commit>`,
  without `--budget`, on a bundle encoded at that commit, and write the printed number into the commands.
- **LOAO (leave one app out):** for each of realdev's 13 apps the threshold is chosen on the other apps' rows only, at
  their floor count plus the same share of their harmless words (17/571, rounded down), then applied to that app. The cell adds up the 13 apps, so its harmless total can pass 105.
- **devhard** (`eval/devhard` at `70e612c`, PR #333: 660 variants of realdev's screens, 11,420 harmless words, 1,520
  values): floor + model may hide the floor's words plus floor(0.001 x 11,420) = 11. So the false-positive rate here
  is **added** harmless words / all harmless words, at most 0.1 percentage points; an absolute 0.1 % is impossible
  because the floor alone hides 15.4 % at this commit. No interpolation: the threshold is a real one. Every layout
  appears 20 times, so one harmless chrome word usually scores 20 times alike and the 11-word allowance admits none
  of it: most rows read `+0`, and the column then measures recall above the model's highest-scored harmless word.
  Read small differences as noise.
- **ms/screen:** only `time_onnx.py` on dev1, one CPU thread, median over held-out screens (`--onnx`). Anything else
  is `not measured`. dev1 is a desktop in use, so time the models you compare back to back.

## Reading it
- **The published 84.2 (newmean-nano) and 94.1 (judge) node-pair numbers are on `eval/pairs`, not devpairs-v2.**
  On devpairs-v2, with the same scorer as every bet, they get 48.6 and 88.3.
- devpairs-v2 is close to saturated for D1-shaped models (97.7; 37 of 908 node pairs have no candidate on either
  side and count 0.5, so 98.0 is the ceiling). Held-out AUC and realdev separate systems better.
- realdev has 76 values and 7 word-names: one value is 1.3 points. A model has 17 harmless words to spend. The
  `realdev leaked` threshold is picked on realdev itself (a dev set); the LOAO column is the less optimistic one.
- Baseline rows (nano, judge) on devpairs-v2 and held-out (devhard and realdev use their detections as they are): each candidate gets the highest score of a detection
  overlapping it, 0 when none.

## Protocol: how to add a row

Inputs, the same for everyone: `gpu:/workspace/shared/bakeoff/` (also on gpu2; dev1 copy in the main clone's
`private/bakeoff/`; `SHA256SUMS`). Cut by `make_bundle.py` from ml-model's `data-v13` (all families, flat lookup
variants, core `f1b50e2`).

| set | files | candidates |
|---|---|---|
| devpairs | `devpairs.{screens,meta}.jsonl`, `devpairs.ids.bin`, `pairs.jsonl` | 7,902 on 1,200 screens |
| realdev | `realdev.{screens,meta}.jsonl`, `realdev.ids.bin` | 527 on 33 screens |
| heldout | `heldout.{screens,meta}.jsonl` (meta has `label`, `family`), `heldout.ids.bin` | 44,608 on 2,509 screens |
| devhard | `devhard.{screens,meta}.jsonl`, `devhard.ids.bin` | 11,645 on 660 screens |

- **Held out: `comms`, `media`, `orders`, `travel`, `wallet`** (E2's draw). The model you report must not have trained
  on any screen of these five families: drop them from your training data. For `data-v13`, `train.keep.bin` (one
  byte per train row, 1 = keep) does it. Pairs and real negatives stay. Do not tune on held-out labels row by row.
  A bet that also ships a model trained on everything reports the held-out number of the same recipe without the
  five, and says which model the other columns come from.
- `meta.jsonl` is one candidate per line: `id` (`<screen>:<node>`), `screen`, `node`, `start`, `end` (code points),
  `word`, `template`. Score every line of devpairs and heldout (the scorer refuses gaps).
- Prediction file: one JSON line per node, `{"id", "spans": [{"start", "end", "score"}]}`. From a score array in
  meta order: `from preds import write_pred; write_pred(meta_path, scores, out_path)`. From an `ids.bin`-shaped
  ONNX model: `ml/model/py/predict.py --onnx pii.onnx --ids <bundle>/<set> --out f.jsonl`.
- realdev labels are in `eval/realdev`; realdev and devhard are for picking thresholds and runs, never for training
  (whether any generated training screen repeats a devhard value has not been checked).

```
ml/bakeoff/score.sh --name <system> --budget 105 --devpairs dp.jsonl --realdev rd.jsonl --devhard dh.jsonl \
  --heldout ho.jsonl --bytes <every file the phone ships> --onnx <model.onnx> --json row.json
```

Run it on dev1 (git + node; the first run unpacks core and eval at `f1b50e2`, and `eval/devhard`, into
`ml/bakeoff/out/`). It prints the realdev and devhard counts, the per-family AUCs and the row to paste above;
`--json` keeps every number, including each LOAO fold and its threshold. `--onnx` takes a D1-shaped model (`ids`, one
candidate per call) or a screen model (`ids`, `node`).

# Model bake-off leaderboard

Dev numbers only: the frozen test set and `eval/pairs` are not scored here (masker does that, once, for a
candidate named beforehand). Every row comes from `ml/bakeoff/score.sh`.

## Rows

| system | size | ms/screen, 1 CPU thread | devpairs-v2 node % [95% CI] | realdev leaked | word-names | harmless | threshold | held-out AUC pooled | mean of 5 |
|---|---|---|---|---|---|---|---|---|---|
| floor (today, core f1b50e2) | rules | - | - | 4/76 | 3/7 | 88/571 | - | - | - |
| D1 R1c (v9) | 7.44 MB .ms | 38 (pod, D1's shape) | 97.7 [97.0, 98.3] | 2/76 | 2/7 | 105/571 | 0.731 | 0.8694 † | 0.8779 † |
| A1 (v7, structure off) | 7.44 MB .ms | 38 (pod, D1's shape) | 50.0 [50.0, 50.0] | 4/76 | 3/7 | 105/571 | 1.000 | 0.8543 † | 0.8759 † |
| D1 held-out reference (data-v13 without the five) | 7.44 MB .ms | 38 (pod, D1's shape) | 97.1 [96.2, 98.0] | 2/76 | 1/7 | 105/571 | 0.014 | **0.9571** | **0.9594** |
| newmean-pii nano (screen) | 2.6 MB q4 onnx | 22 (pod) | 48.6 [45.4, 51.8] | 2/76 | 1/7 | 105/571 | 0.306 | 0.8064 | 0.8260 |
| Qwen3-8B judge (screen) | 16.38 GB bf16 | 708 on the 4090, not CPU | 88.3 [86.2, 90.3] | 1/76 | 0/7 | 105/571 | 1.000 | not run | not run |

† R1c and A1 were trained on older data with only the first seven families, which include `orders`, one of the five
held-out ones. The number to beat on held-out screens is the `D1 held-out reference` row: D1 4x128 with its ship
augmentations, seed 2, 3 epochs on `data-v13` minus the five families (`gpu:/workspace/bakeoff/runs/ho5-d1-s2`,
commands in `/workspace/bakeoff/ref.sh`).

## Reading it
- **The published 84.2 (newmean-nano) and 94.1 (judge) node-pair numbers are on `eval/pairs`, not devpairs-v2.**
  On devpairs-v2, with the same scorer as every bet, they get 48.6 and 88.3.
- devpairs-v2 is close to saturated for D1-shaped models (97.7; 37 of 908 node pairs have no candidate on either
  side and count 0.5, so 98.0 is the ceiling). Held-out AUC and realdev separate systems better.
- realdev has 76 values and 7 word-names: one value is 1.3 points. The floor alone hides 88 of the 105 harmless
  words allowed, so a model has 17 to spend. The threshold is picked on realdev itself (a dev set).
- Baseline rows (nano, judge) on devpairs-v2 and held-out: each candidate gets the highest score of a detection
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
- realdev labels are in `eval/realdev`; realdev is for picking thresholds and runs, never for training.

```
ml/bakeoff/score.sh --name <system> --devpairs dp.jsonl --realdev rd.jsonl --heldout ho.jsonl \
  --bytes <every file the phone ships> --ms '<ms> (<machine>)'
```

Run it on dev1 (git + node; first run unpacks core and eval at `f1b50e2` into `ml/bakeoff/out/`). It prints eval's
realdev table, the per-family AUCs and the row to paste above. ms per screen: one CPU thread, candidates one at a
time, median over held-out screens; for D1-shaped ONNX, `time_onnx.py --onnx pii.onnx --bundle <bundle>` on the pod
(shared and loaded: the same D1 file gave 82 ms at load 75 and 38 ms later, so time the
systems you compare back to back).

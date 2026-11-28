# E9: how small can the PII reviewer get

Compression sweep of today's reviewer (D1, 4 layers x 128, pii-encode-v3) and a plain TypeScript runner for the small
points. Run on 2026-11-28 (EET). Selection data only: the generated dev split, devpairs-v2 and realdev. The frozen
test set and `eval/pairs` were not read.

## Results

<!-- table:begin -->
| point | format | file bytes | params | node pairs % [95%] | held-out AUC | realdev leaked: no clock times / all types (budget floor + 17) | word names / harmless | threshold | at 0.5: leaked / all, harmless | ms per screen, Node | frontier |
|---|---|---|---|---|---|---|---|---|---|---|---|
| d1.fp32 | fp32 | 7,405,740 | 1,850,114 | 96.7 [95.7, 97.6] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.004320567008107901 | 2/63 / 2/76, 90/571 | 461.4 |  |
| d1.fp16 | fp16 | 3,705,504 | 1,850,114 | 96.7 [95.7, 97.6] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.00432537030428648 | 2/63 / 2/76, 90/571 | 461.4 | * |
| d1.q8 | int8 | 1,887,604 | 1,850,114 | 96.7 [95.7, 97.6] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.00474384892731905 | 2/63 / 2/76, 90/571 | 461.4 | * |
| v1024.fp16 | fp16 | 1,870,476 | 932,610 | 95.3 [94.1, 96.4] | 0.931 | 2/63 / 2/76 | 1/7 / 105/571 | 0.017276473343372345 | 2/63 / 2/76, 97/571 | 464.0 |  |
| d1.q4+q8 | int4 embedding, int8 rest | 1,363,292 | 1,850,114 | 96.9 [96.0, 97.7] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.003193650394678116 | 2/63 / 2/76, 90/571 | 461.4 | * |
| d1.t+q8 | ternary embedding, int8 rest | 1,048,700 | 1,850,114 | 95.6 [94.3, 96.8] | 0.935 | 2/63 / 2/76 | 1/7 / 105/571 | 0.09857485443353653 | 2/63 / 2/76, 96/571 | 461.4 |  |
| d1.q4 | int4 | 965,820 | 1,850,114 | 97.0 [96.1, 97.9] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.0029697895515710115 | 2/63 / 2/76, 90/571 | 461.4 | * |
| v1024.q8 | int8 | 955,712 | 932,610 | 95.3 [94.1, 96.4] | 0.931 | 2/63 / 2/76 | 1/7 / 105/571 | 0.01684332638978958 | 2/63 / 2/76, 97/571 | 464.0 |  |
| s64.fp16 | fp16 | 477,520 | 237,314 | 96.6 [95.7, 97.5] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.004213352221995592 | 3/63 / 3/76, 94/571 | 52.0 |  |
| d1.t | ternary | 412,792 | 1,850,114 | 97.1 [96.2, 98.0] | 0.894 | 2/63 / 2/76 | 1/7 / 105/571 | 0.2724299132823944 | 3/63 / 3/76, 94/571 | 461.4 | * |
| s32-nokd.fp16 | fp16 | 319,976 | 158,594 | 96.0 [94.9, 97.1] | 0.946 | 0/63 / 0/76 | 0/7 / 105/571 | 0.11974313110113144 | 0/63 / 0/76, 96/571 | 18.0 |  |
| s32.fp16 | fp16 | 319,976 | 158,594 | 96.3 [95.2, 97.2] | 0.947 | 2/63 / 2/76 | 1/7 / 105/571 | 0.01238127052783966 | 2/63 / 2/76, 92/571 | 18.0 |  |
| s64.q8 | int8 | 252,476 | 237,314 | 96.6 [95.6, 97.6] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.0032481770031154156 | 3/63 / 3/76, 93/571 | 52.0 |  |
| s64.q4+q8 | int4 embedding, int8 rest | 186,936 | 237,314 | 96.4 [95.4, 97.4] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.0021126833744347095 | 3/63 / 3/76, 92/571 | 52.0 |  |
| s32-nokd.q8 | int8 | 171,540 | 158,594 | 96.0 [94.9, 97.1] | 0.946 | 0/63 / 0/76 | 0/7 / 105/571 | 0.12857605516910553 | 0/63 / 0/76, 95/571 | 18.0 |  |
| s32.q8 | int8 | 171,540 | 158,594 | 96.0 [94.9, 97.0] | 0.947 | 2/63 / 2/76 | 1/7 / 105/571 | 0.011817552149295807 | 2/63 / 2/76, 92/571 | 18.0 |  |
| s64.q4 | int4 | 134,636 | 237,314 | 96.7 [95.8, 97.6] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.002337443409487605 | 3/63 / 3/76, 91/571 | 52.0 | * |
| s32-nokd.q4+q8 | int4 embedding, int8 rest | 105,988 | 158,594 | 95.8 [94.7, 96.9] | 0.946 | 0/63 / 0/76 | 0/7 / 105/571 | 0.08172796666622162 | 1/63 / 1/76, 96/571 | 18.0 | * |
| s32.q4+q8 | int4 embedding, int8 rest | 105,988 | 158,594 | 95.5 [94.3, 96.5] | 0.947 | 1/63 / 1/76 | 0/7 / 105/571 | 0.002218706766143441 | 2/63 / 2/76, 93/571 | 18.0 | * |
| s32-nokd.q4 | int4 | 92,632 | 158,594 | 95.9 [94.8, 97.0] | 0.945 | 0/63 / 0/76 | 0/7 / 105/571 | 0.09990028291940689 | 0/63 / 0/76, 97/571 | 18.0 | * |
| s32.q4 | int4 | 92,632 | 158,594 | 95.4 [94.1, 96.5] | 0.947 | 1/63 / 1/76 | 0/7 / 105/571 | 0.0024135515559464693 | 2/63 / 2/76, 93/571 | 18.0 | * |
<!-- table:end -->

How to read the columns:
- **file bytes**: the BFW1 weight file the runner loads (`bfw.py`), not a MindSpore Lite `.ms`. For scale, D1's `.ms`
  (fp32) is 7,439,536 bytes. `pareto.csv` also has the gzip size.
- **node pairs**: pairwise accuracy on the 908 node pairs of devpairs-v2 (95% bootstrap). This is the generated dev
  pairs set, not masker's `eval/pairs`, so the numbers do not compare with figures measured there.
- **held-out AUC**: the same shape and encoding trained without the families comms, media, orders, travel and wallet
  (E6's list), scored on their dev rows.
- **realdev**: floor + model at the lowest threshold that hides at most the floor's own harmless words + 17
  (88 + 17 = 105 of 571 at core `f1b50e2`). "No clock times" leaves out the 13 gold DATE values that are only a time
  (`js/src/clock.ts`; core keeps times readable by design), "all types" counts every value. The floor alone leaks 4/63
  and 4/76, with 88/571 hidden. realdev has few private values, so one leak is a large step.
- Thresholds are printed with every digit. A realdev row repeats with
  `cd <eval at f1b50e2> && npm run realdev:score -- --pred x=<point>.realdev.jsonl --budget 105 --threshold <t>`.

## Plain-code runner

`ml/model/js/src/runner.ts` reads a BFW1 file and scores one candidate with float arithmetic: no ML runtime, no
dependency, no platform import. It has not been run on a phone or compiled as ArkTS.

<!-- runner:begin -->
Equality with PyTorch (same file, float32 on the CPU), 22 weight files, 200 or 1000 devpairs candidates each (200 for the 128-wide models): largest |difference| in P(personal) 1.7e-06. The committed test allows 1e-5.

Node v24.20.0 on dev1 (16 cores, one thread used), the 30 realdev screens that have candidates (17.6 per screen on average), three passes after a warm-up:

| shape (vocab-embedding-width-layers) | ms per candidate | ms per screen, median | mean | 48 candidates (core's cap) |
|---|---|---|---|---|
| v1024-e128-d128-l4 | 26.412 | 396.36 | 463.97 | 1267.79 |
| v8192-e128-d128-l4 | 26.263 | 393.82 | 461.36 | 1260.64 |
| v4096-e32-d64-l2 | 2.962 | 44.38 | 52.03 | 142.17 |
| v4096-e32-d32-l2 | 1.027 | 15.27 | 18.04 | 49.29 |
<!-- runner:end -->

## Data, teacher and recipe
- Training data: ml-model's `data-v11r` (core `f1b50e2`, 3,180,491 rows: the 20 generator families plus 419 value-free
  stock-screen negatives x30). On gpu2 it was rebuilt from `data-v11` with `mkdata.py`; sha256 (first 16 hex) equal on
  both pods: train.ids `f53c417fde17fff6`, train.labels `96feb11a61841c38`, train.family `bdbf62c3b51f0410`,
  dev.ids `e07f349e5d73c5a5`, dev.family `7021402228dc14cb`, devpairs.ids `df9b03d888f70aa9`,
  devpairs-v2 pairs.jsonl `e04673ddca5d78a3`.
- Teacher and the D1 rows: ml-model's `v11r-d1-4x128-sd-s0`, model.pt sha256 `8e40652fbe325e04...`. Its held-out twin
  (`d1.ho`) was trained here with the same recipe.
- Students (`student.py`): structure dropout 0.5, segment dropout 0.3, AdamW (weight decay 0.01, 2% warmup then
  cosine), batch 1024, 3 epochs, learning rate 2e-3 (D1-sized shapes 5e-4). Loss 0.3 x labels + 0.7 x the teacher's
  logits at temperature 2, the teacher seeing the same augmented input; `s32-nokd` uses labels only. Held-out students
  distil from the held-out teacher, so the held-out families never reach them.
- Pruned (`p50`, `p75`, `p90`): start from D1, global magnitude mask over the matrices, 1 epoch at 2e-4.
  Quantization-aware (`*.qat`): start from the float run, 1 epoch, straight-through fake quantization.
- A smaller vocabulary folds the encoder's 8192 ids (`4 + (id - 4) mod (V - 4)`), so core's encoder is unchanged.
- Seed 0 everywhere unless a row says otherwise.
- realdev candidates: `ids-cli.ts` at `f1b50e2` on `eval/realdev/screens.jsonl` (527 candidates, control labels left
  out).
- Software on the pods: PyTorch 2.9.1+cu128, numpy 2.5.5, Python 3.12.

## Commands

```
# data (on gpu2; on the 4090 data/ is a link to /workspace/ml-model/data-v11r)
cd ml/model/py/size && python mkdata.py /workspace/e4-exfil/v11 /workspace/e9/data
# teacher: /workspace/e9/teachers/v11r-d1-4x128-sd-s0 (model.pt, config.json), copied from ml-model's runs
# trained points, one GPU slot for a list of them
/workspace/gpuslot env PY=<venv>/bin/python JOBS=1 GPU= ONLY="s64 s32" bash sweep.sh /workspace/e9
# weight files and their measurements (CPU is enough)
CUDA_VISIBLE_DEVICES= GPU= PY=<venv>/bin/python bash points.sh /workspace/e9
# on dev1: the table, results/pareto.{csv,md,svg}
./fetch-table.sh gpu:/workspace/e9 <eval dir at f1b50e2> <scratch dir>
# runner against PyTorch and ms per screen
python golden.py scores <point>.bfw <ids prefix, devpairs> <out>.f32 --n 1000
cd ml/model/js && npx tsx src/runner-cli.ts <point>.bfw <out>.f32 <out>.f32 --screens <realdev ids prefix>
# tests
cd ml/model/py/size && python -m pytest -q test_size.py        # CPU torch, numpy, pytest
cd ml/model/js && npm run ci
python golden.py fixtures ../../golden/runner                  # regenerates the runner's fixtures
```

## Large outputs (not in git)
- `gpu:/workspace/e9/runs/<point>[.ho]/{model.pt,config.json,log.txt}`
- `gpu:/workspace/e9/points/<point>.{bfw,json,realdev.jsonl}`
- gpu2's first runs also remain in `gpu2:/workspace/e9/runs/`
- The pods are rented until Sunday morning; copy what must survive to dev1 before then.

## Limits
- One seed per student, so differences of a few tenths between neighbouring points are not resolved.
- Post-training quantization here quantizes weights only; the arithmetic stays float.
- Pruned files are smaller on disk, but the runner computes with the zeros, so they are not faster.
- Dev data was used to choose; none of these rows is a test-set result.

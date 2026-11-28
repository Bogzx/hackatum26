# Bet "screen": a reviewer that reads the whole screen at once (D1-S)

A small encoder (2 layers, width 96) turns each candidate's pii-encode-v3 ids into one vector; a second 2-layer
transformer lets the screen's candidates attend to each other (node index as position); each candidate is classified
from both vectors. The ablation (`--screen-layers 0`) drops the second transformer. One call per screen (per 64
candidates). Same ids as D1, so the phone's encoder would not change; the adapter would.

## Result so far (one seed each, dev sets only)

**The idea the bet was built on did not hold.** Attention over the screen lowers the training loss (0.023 against
0.087) and raises AUC on dev screens of trained families (0.9977 against 0.9962), but on the five held-out families
the model without it is better (0.9580 against 0.9545), and it leaks one realdev value fewer. The screen attention
learns the training layouts.

What is left is a small local encoder: **773,026 parameters, 0.83 MB int8**, which scores like D1 (1.85 M
parameters) on every dev set here, at 2.5 against 10.8 ms per screen. Differences of 0.001-0.003 in held-out AUC and
of one realdev value are inside what one seed can show.

**Bet stopped 2026-11-28 20:30** (orch2 moved this worker to the paper's figures). Seeds 1 and 2, the D1 control on
the same rows (`control_data.py`) and the context-dropout variant (`--context-drop 0.5`) were queued, never got a GPU
slot, and were cancelled: **not run**.

All models below were trained without comms, media, orders, travel and wallet. Scorer: PR #312 at `45e17d3`, core and
eval `f1b50e2`, `--budget 105`.

| system | size | ms/screen (dev1) | devpairs-v2 node % [95% CI] | realdev leaked, excl. clock times (PRIMARY) | realdev leaked, all types | word-names | harmless | threshold | LOAO leaked, excl. clock times | LOAO all types (word-names) at harmless | devhard recall % excl. clock times at +0.1 pt | devhard recall % all types | held-out AUC pooled | mean of 5 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| floor (today, rules only) | - | not measured | - | 4/63 | 4/76 | 3/7 | 88/571 | none | 4/63 | 4/76 (3/7) at 88/571 | 72.4 (912/1260) | 77.1 (1172/1520) at +0/11420 | - | - |
| D1 held-out reference (data-v13 without the five) | 7.46 MB onnx | 10.8 | 97.1 [96.2, 98.0] | 2/63 | 2/76 | 1/7 | 105/571 | 0.013653790578246117 | 2/63 | 2/76 (1/7) at 112/571 | 73.0 (920/1260) | 77.6 (1180/1520) at +0/11420 | 0.9571 | 0.9594 |
| D1-S, seed 0, fp32 ONNX | 4.03 MB | 2.7 | 97.2 [96.4, 98.1] | 2/63 | 2/76 | 1/7 | 105/571 | 0.005838269367814064 | 2/63 | 2/76 (1/7) at 109/571 | 74.3 (936/1260) | 78.7 (1196/1520) at +11/11420 | 0.9545 | 0.9561 |
| D1-S, seed 0, int8 ONNX | 1.11 MB | 2.4 | 97.2 [96.4, 98.1] | 2/63 | 2/76 | 1/7 | 105/571 | 0.00531190587207675 | 2/63 | 2/76 (1/7) at 109/571 | 74.4 (938/1260) | 78.8 (1198/1520) at +11/11420 | 0.9545 | 0.9562 |
| D1-S without screen attention (ablation), seed 0, fp32 ONNX | 3.06 MB | 3.1 | 96.9 [96.0, 97.7] | 1/63 | 1/76 | 1/7 | 105/571 | 0.023368708789348602 | 1/63 | 1/76 (1/7) at 109/571 | 74.4 (938/1260) | 78.8 (1198/1520) at +11/11420 | 0.9580 | 0.9606 |
| D1-S without screen attention (ablation), seed 0, int8 ONNX | 826.1 KB | 2.5 | 97.1 [96.3, 98.0] | 1/63 | 1/76 | 1/7 | 105/571 | 0.01899554207921028 | 1/63 | 1/76 (1/7) at 109/571 | 74.6 (940/1260) | 78.9 (1200/1520) at +11/11420 | 0.9579 | 0.9606 |

Held-out AUC per family (fp32):

| model | comms | media | orders | travel | wallet |
|---|---|---|---|---|---|
| D1 held-out reference | 0.9914 | 0.9557 | 0.9716 | 0.9480 | 0.9302 |
| D1-S | 0.9914 | 0.9551 | 0.9533 | 0.9553 | 0.9255 |
| D1-S without screen attention | 0.9890 | 0.9575 | 0.9678 | 0.9497 | 0.9388 |

Not equal between D1 and the D1-S rows:
- D1-S and the ablation train on the same screens as D1 re-encoded with every negative (3.75 M rows; D1: 2.47 M, 60%
  of negatives) for 4 epochs (D1: 3).
- Part of the speed gain is batching: D1 runs one candidate per call, as the phone does today. D1 batched per screen
  was not timed.
- The ablation's graph has no `node` input, so `time_onnx.py` calls it once per candidate; its ms is the per-candidate
  time and it was not timed batched.
- int8 is onnxruntime dynamic quantisation; D1 was not quantised here (E9 covers D1's size).
- ONNX only: no MindSpore Lite conversion, no phone timing.
- devhard differences come from where D1's single allowed block of chrome words falls (see the leaderboard note).

## Commands (pod `gpu`; runs in `/workspace/bakeoff/runs`)

```
./encode_full.sh /workspace/ml-model/repo-v13 /workspace/ml-model/data-v13 /workspace/bakeoff/data-full   # core f1b50e2
/workspace/gpuslot python train.py --data /workspace/bakeoff/data-full --dev /workspace/ml-model/data-v13/dev \
  --bundle /workspace/shared/bakeoff --run /workspace/bakeoff/runs/ho5-screen2-s0 --screen-layers 2 --seed 0 --holdout
  # ablation: --screen-layers 0 --run .../ho5-screen0-s0
python export.py --run /workspace/bakeoff/runs/ho5-screen2-s0 --bundle /workspace/shared/bakeoff
ml/bakeoff/score.sh --name <name> --budget 105 --devpairs <run>/devpairs.jsonl --realdev <run>/realdev.jsonl \
  --devhard <run>/devhard.jsonl --heldout <run>/heldout.jsonl --bytes <run>/screen.onnx --onnx <run>/screen.onnx
  # int8 rows: the .int8 file names
```

Defaults: emb 64, width 96, 2 + 2 layers, 4 epochs, 1024 candidates per step (whole screens), lr 8e-4, struct-drop
0.5, seg-drop 0.3. Venv `/root/ml-model/venv` (`ml/model/py/requirements-gpu.txt`), used read-only. `train.py` and
`export.py` import `ml/bakeoff/preds.py` (PR #312). The seed-0 runs used `train.py` and `model.py` as committed in
d2a78b9; later options default to off.

sha256, D1-S: `model.pt` a9074670f0a150bf43f8539cf5f1c35582ebd9ead0912256e1afbc28dbcb54c9, `screen.onnx`
e3ea4132dc8c23a7db47f2ceb2c5f66c58fa132a4eb5a687140323221c2fbcca, `screen.int8.onnx`
f80e8c83510b14893c35921f42e42e57f84f11bef408bdc21dfad5fe76ce9793.
sha256, ablation: `model.pt` fcd833de8ee909e6aefb0b6a42a428141b33f24ceb502e9f08c6f39a43a30707, `screen.onnx`
91345f3aca21a89ff018539e2c36074dfbc1af4f14ff27faf41ba5c39d89ac1a, `screen.int8.onnx`
39ed04e17c4a1ac386de8cd312a66562a1b15284dfcee426660f48b218b76120.

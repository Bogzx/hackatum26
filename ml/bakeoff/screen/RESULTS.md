# Bet "screen": a reviewer that reads the whole screen at once (D1-S)

A small encoder (2 layers, width 96) turns each candidate's pii-encode-v3 ids into one vector; a second 2-layer
transformer lets the screen's candidates attend to each other (with the node index as position); each candidate is
classified from both vectors. 996,706 parameters (D1 4x128: 1,850,114). One call per screen instead of one per
word. Same ids as D1, so the phone's encoder does not change; the adapter would (a batch per screen, one more
input).

## Numbers (dev sets only; scored with `ml/bakeoff/score.sh`)

All three rows were trained without the families comms, media, orders, travel and wallet. Scorer of PR #312 at
`eee2e20`: core and eval `f1b50e2`, realdev budget floor + 17 = `--budget 105`.

| system | size | ms/screen (dev1, 1 thread) | devpairs-v2 node % [95% CI] | realdev leaked | word-names | harmless | threshold | LOAO leaked (word-names) at harmless | devhard recall % at +0.1 pt | held-out AUC pooled | mean of 5 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| floor | rules | - | - | 4/76 | 3/7 | 88/571 | none | 4/76 (3/7) at 88/571 | 77.1 (1172/1520) at +0/11420 | - | - |
| D1 held-out reference | 7.46 MB onnx | 10.5 | 97.1 [96.2, 98.0] | 2/76 | 1/7 | 105/571 | 0.013653790578246117 | 2/76 (1/7) at 112/571 | 77.6 (1180/1520) at +0/11420 | 0.9571 | 0.9594 |
| D1-S, seed 0, fp32 ONNX | 4.03 MB | 2.6 | 97.2 [96.4, 98.1] | 2/76 | 1/7 | 105/571 | 0.005838269367814064 | 2/76 (1/7) at 109/571 | 78.7 (1196/1520) at +11/11420 | 0.9545 | 0.9561 |
| D1-S, seed 0, int8 ONNX | 1.11 MB | 2.3 | 97.2 [96.4, 98.1] | 2/76 | 1/7 | 105/571 | 0.00531190587207675 | 2/76 (1/7) at 109/571 | 78.8 (1198/1520) at +11/11420 | 0.9545 | 0.9562 |

Held-out AUC per family (fp32): comms 0.9914, media 0.9551, orders 0.9533, travel 0.9553, wallet 0.9255.

What this says so far: **a tie with D1 on accuracy** (0.003 apart on held-out, one seed each, no seed spread yet)
at 54% of D1's fp32 size, 15% in int8, and about a quarter of the time per screen. The devhard difference (16 values)
comes from D1's allowance being used up by repeated chrome words (see the leaderboard's note); do not count it.

Not equal between the rows, so do not read more into it than that:
- D1-S trains on the same screens re-encoded with every negative (3.75 M rows; D1: 2.47 M, 60% of negatives) for 4
  epochs (D1: 3).
- The speed gain is partly D1 running one candidate per call, as the phone does today. D1 batched per screen was
  not timed.
- int8 is onnxruntime dynamic quantisation. D1 was not quantised here (E9 covers D1's size).
- ONNX only: no MindSpore Lite conversion, no phone timing.
- ms: `time_onnx.py` on dev1 (desktop in use, load 6-8), the three models timed within one minute.
- Not yet shown: that the screen attention is what pays. The ablation (`--screen-layers 0`, same data) is queued.

## Commands (pod `gpu`; code copy in `/workspace/bakeoff/x`, runs in `/workspace/bakeoff/runs`)

```
./encode_full.sh /workspace/ml-model/repo-v13 /workspace/ml-model/data-v13 /workspace/bakeoff/data-full   # core f1b50e2
/workspace/gpuslot python train.py --data /workspace/bakeoff/data-full --dev /workspace/ml-model/data-v13/dev \
  --bundle /workspace/shared/bakeoff --run /workspace/bakeoff/runs/ho5-screen2-s0 --screen-layers 2 --seed 0 --holdout
python export.py --run /workspace/bakeoff/runs/ho5-screen2-s0 --bundle /workspace/shared/bakeoff
```

Defaults: emb 64, width 96, 2 + 2 layers, 4 epochs, 1024 candidates per step (whole screens), lr 8e-4,
struct-drop 0.5, seg-drop 0.3, seed 0. Venv `/root/ml-model/venv` (`ml/model/py/requirements-gpu.txt`), read-only.
`train.py` and `export.py` import `ml/bakeoff/preds.py` (PR #312).
Score: `ml/bakeoff/score.sh --name screen --budget 105 --devpairs <run>/devpairs.jsonl --realdev <run>/realdev.jsonl
--devhard <run>/devhard.jsonl --heldout <run>/heldout.jsonl --bytes <run>/screen.onnx --onnx <run>/screen.onnx`
(`.int8` file names for the int8 row).

sha256: `model.pt` a9074670f0a150bf43f8539cf5f1c35582ebd9ead0912256e1afbc28dbcb54c9, `screen.onnx`
e3ea4132dc8c23a7db47f2ceb2c5f66c58fa132a4eb5a687140323221c2fbcca, `screen.int8.onnx`
f80e8c83510b14893c35921f42e42e57f84f11bef408bdc21dfad5fe76ce9793.

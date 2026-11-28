# E6 pre-registration: F-e6-full-v1-s0 (sealed 2026-11-28 21:48 EET, before any frozen or pairs scoring)

One candidate, scored once by masker on the frozen test set and eval/pairs. Nothing below was chosen on either set:
E6's code never reads `eval/testset`, `eval/pairs` or `.agents/reports/dumps` (selection used generated dev, devpairs-v2,
realdev and devhard only).

## What is registered
- **Run:** `F-e6-full-v1-s0`. Packet: `/home/bogdan/Repo/hackatum26/private/models/e6/F-e6-full-v1-s0/` (gitignored),
  prior at `/home/bogdan/Repo/hackatum26/private/models/e6/prior/pi-v1.json`.
- **Packet seal:** `MANIFEST.sha256` in the packet, **sha256 `55e9b9c0d284ab4c0faf6bb9f9c43744e0966598717840b762fe11f00011d392`** (the file holds the
  sha256 of every training/eval array, meta file, gate output, GATES_OK, family map, prior, pairs file, config,
  checkpoint, metrics, log, ONNX, golden I/O, .ms files and the dev outputs).
- **Code commit:** `4b725c0c287a327a9024c09f45d8a1871d19a835` (branch `ml/e6-factorized`). The pods trained with the tree
  of `fd6cb8b`; `git diff --stat fd6cb8b 4b725c0 -- ml/model/js core ml/model/py/e6_train.py ml/model/py/e6_export.py
  ml/model/py/e6_realdev.py ml/model/e6/{encode,gates,run}.sh` is empty, and the pod copies' sha256 match 4b725c0.
- **Encoding:** every array (training, dev, devpairs, realdev, devhard) was encoded at this branch's core = **main
  d13af77** (`ENCODED_AT` in the data dir reads `fd6cb8b`: same core and encoder files). Masker encodes frozen and
  pairs at this commit with `predict.sh`, so training and scoring share one core.
- **Why d13af77 and not the ML pin f1b50e2** (orch2, 2026-11-28 21:30): between the two cores the word lists and
  control labels changed; on generated dev shard s0, 20,881 of 28,079 candidates present at both (74%) have identical
  ids and 1,205 exist at only one. A model trained on f1b50e2 arrays would meet different features on frozen/pairs
  encoded here, and main's scorer refuses files whose candidates are not its core's (#381). An identical-config run
  on the f1b50e2 arrays finished at 21:22 and is **not used**.

## Config (exact)
```
G: vocab 4096 x emb 32 -> 64; 2 TransformerEncoderLayer, width 64, 4 heads, feed-forward 128, GELU, dropout 0.1,
   post-norm; learned positions [64, 64]; CLS -> 1 logit. 204,289 parameters.
logit = beta * pi_v1(word) + g(word-blind ids);  beta learned from 0.5, final 0.3929622769355774
loss  = BCE + 1.0 * softplus(1.0 - (g(c+) - g(c-))) [48,619 same-string pairs] + 1.0 * (g(c) - g(t(c)))^2 [910,816 twins]
train full-train (4,198,279 candidates), 3 epochs, batch 4096, AdamW lr 2e-3 wd 0.01, cosine, 2% warm-up,
pair/twin batch 1024, bf16 autocast, grad clip 1.0, seed 0; thresholds on dev. RTX 4090, 667 s.
```
Command (4090, `runs-d3/goF.sh`):
```
D=/workspace/d2-e6/data3 RUNS=/workspace/d2-e6/runs-d3 PRIOR=/workspace/d2-e6/prior \
FAMILIES=/workspace/d2-e6/data/template-family.json CODE=/workspace/d2-e6/repo2/ml/model/py \
PY=/root/ml-d2/venv/bin/python GPUSLOT=/usr/bin/env START_HOLD=0 \
nice -n 10 bash ml/model/e6/run.sh F-e6-full-v1-s0 --prior P/pi-v1.json --beta 0.5 --learn-beta --seed 0 \
  --pairs /workspace/d2-e6/devpairs-v2/pairs.jsonl
# = e6_train.py --data data3 --families template-family.json --epochs 3 --bs 4096 --lr 2e-3 --pair-bs 1024
#   --train full-train --indev dev --heldout none --run runs-d3/F-e6-full-v1-s0 --prior pi-v1.json --beta 0.5
#   --learn-beta --seed 0 --pairs devpairs-v2/pairs.jsonl   (lam 1, mu 1, margin 1 by default)
```
Data: `e6/data2.sh` (screens, gen2.sh per shard) then `D=data3 ENC_JS=<this checkout>/ml/model/js e6/encode.sh` and
`e6/gates.sh` (82 files x 3 gates, 0 hits; GATES_OK). Seal: `e6/seal.sh runs-d3/F-e6-full-v1-s0 packet 68`.

## Operating points (full precision)
- **Primary:** the scorer's matched mode: floor + E6 at the floor's own harmless budget + 17 on the scored set
  (realdev at main: floor 51 -> budget 68), PRIMARY column = values leaked excluding clock times.
- **Fixed threshold** from realdev at that budget, for a second fixed-point row: `0.07903525174599027` (floor + E6,
  score >= threshold masks). Realdev there: 1/63 excl. clock times (floor 3/63), 19/76 all (21/76), word-names 0/7
  (2/7), harmless 68/571 (51/571). realdev has 9 personal candidates.
- Dev-set thresholds at fixed FPR (logit units): 0.1% 2.3691325187683105, 1% -0.22979502379894257,
  5% -2.4516584873199463.

## How masker scores it (from a detached worktree at this commit)
```
git worktree add --detach <dir> <PREREG commit>
cd <dir>/ml/model/js && npm ci && cd ../../../eval && npm ci && cd ..
PK=/home/bogdan/Repo/hackatum26/private/models/e6
PY=/home/bogdan/work/blindfold-ml/.venv/bin/python bash ml/model/e6/predict.sh <frozen set dir> frozen \
  $PK/F-e6-full-v1-s0 $PK/prior/pi-v1.json <out>
PY=... bash ml/model/e6/predict.sh eval/pairs pairs $PK/F-e6-full-v1-s0 $PK/prior/pi-v1.json <out>
```
Each writes `<out>/<name>.jsonl` (one line per candidate: `{"id": "<screen>:<node>", "start", "end", "logit", "g"}`,
g = the context net alone, logit = beta * pi + g), `<out>/<name>-pred.jsonl` (the scorer's file) and
`<name>-pred.meta.json` (`encoding_core`). Checked on dev1 with realdev: the same 444 candidates as the packet,
max |logit| difference 1e-6. The set dir needs `screens.jsonl` and `nodes.jsonl` (realdev's format; E6 never reads eval/pairs, so
masker checks that pairs has the same layout). CPU is enough.

## Claims this run supports, and their scope
- Word-blind means g never receives the word's literal identity; shape (`s:`), repetition (`@self`), the field kind
  `k:` (also when the label contains the word) and `m:name` at serve time are kept (E6.md).
- No phone claim: the phone sends `encodeCandidate` ids; a word-blind adapter on the phone is future work.
- Sizes are file bytes: `g.ms` fp32 838,792 (20/20 golden), `g.onnx` 850,131; the 8-bit `.ms` (384,568) fails its
  golden check and is not claimed. The <= 0.26 MB target is not met by a measured file.

## Fail closed
`e6/gates.sh` is the only writer of `GATES_OK` (all three gates exit 0 and print one clean line per file);
`run.sh`, `sweep.sh`, `prior_only.sh` refuse to start without it and return the trainer's status; `seal.sh` stops on
any failed step. Probe: `bash ml/model/e6/test_failclosed.sh` -> 11 ok, ALL OK (a gate command exiting 7, a gate
reporting a hit with exit 0 and a short gate output each stop the pipeline; a failing trainer fails run.sh and
sweep.sh).

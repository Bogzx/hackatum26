# BX packet for masker's 02:00 round (pre-registration)

Written 2026-11-28 21:45 EET, before the freeze commit exists; the "Frozen" block at the end is filled in once,
by 01:15, and not changed after. Selection uses dev sets only (devpairs-v2, realdev, the bake-off heldout split,
eval/devhard); I never read the frozen set or eval/pairs. Masker runs the step that touches them.

## Which model
1. **Config:** 1024 buckets x dim 32 (picked 23:53, see the end of `SELECTION.md`), by `SELECTION.md` (3-seed mean of the held-out mean-of-5 AUC, packed file at most 200 KB), from the
   `ho5-*` rows in `RESULTS.md`.
2. **Weights:** that config trained on **all** data-v13 train rows (all 26 families, real negatives x30), seed 0,
   3 epochs, batch 8192, lr 4e-3, structure dropout 0.5, segment dropout 0.3 (`bx.py train` defaults otherwise).
   - **A (primary):** keys and labels re-encoded at the **00:00 freeze commit** (`encode.sh`, which also checks every
     row's keys against that commit's ids-cli ids), then trained.
   - **B (fallback, only if A is not shipped by 00:50):** the same recipe trained at f1b50e2 (`full-<config>-s0`),
     applied unchanged to keys made at the freeze commit (BX has no vocabulary: a key it never saw gets its vector
     from its bytes). If B is not trained either, the held-out-five run of the config (seed 0) is used, said so.
3. **Shipped file:** `bx.packed.npz` (int8 gram table + fp16 rest). `bx.onnx` in the model dir is built from exactly
   those weights (dequantized) so the CLI needs only numpy + onnxruntime.

## Threshold
On realdev at the freeze commit: predictions with `predict.sh` (below), scored with
`BAKEOFF_PIN=<freeze commit> ml/bakeoff/score.sh --realdev <pred>` (budget = that commit's floor harmless count
+ 17, which the scorer computes; the number goes into the command as `--budget N`). The threshold is the scorer's
printed full-precision value (`repr`), passed back with `--threshold` to confirm the counts.

## The command masker runs (from a detached worktree)
```
git worktree add --detach /tmp/freeze <freeze commit>       # core + eval + ml/model at the freeze
(cd /tmp/freeze/ml/model/js && npm ci)
git worktree add --detach /tmp/bx <commit holding ml/bakeoff/bytes>   # this PR's head, or main after merge
BX_PY=<python with numpy + onnxruntime> /tmp/bx/ml/bakeoff/bytes/predict.sh /tmp/freeze \
  /tmp/freeze/eval/testset/screens.jsonl /tmp/freeze/eval/testset/nodes.jsonl <model dir> bx.testset.jsonl
# eval/pairs: the same with its screens.jsonl / nodes.jsonl (or the file masker's pairs scorer takes)
```
`predict.sh` encodes with the freeze checkout's core (`ids-cli.ts` for the candidates, `keys-cli.ts` from the bx
worktree for the same rows' keys), runs `bx_predict.py`, and prints the core commit and the output's sha256.
Masker's scorer then takes the file as any other `--pred`, at the threshold below.

## Frozen (filled in once, 2026-11-29 00:15 EET; not changed after)
- run id: `freeze-5fd5a84-full-b1024-d32-s0` (path **A**; trained 00:04-00:08 on gpu2, 3 epochs, 235 s)
- config / seed / data encoding commit: 1024 buckets x dim 32, 2 layers, 4 heads, all data-v13 train rows (26
  families, real negatives x30), seed 0, batch 8192, lr 4e-3, struct-drop 0.5, seg-drop 0.3; keys and labels
  re-encoded at the freeze commit **F = 5fd5a8476e76f70a8775f3eb2869878ca70e232f** (`freeze.sh F encode`: 3,030,651
  train rows, every row's keys = F's ids-cli ids)
- model dir: dev1 `/home/bogdan/Repo/hackatum26-bytes/ml/bakeoff/bytes/out/ship/freeze-5fd5a84-full-b1024-d32-s0/`,
  pod copy `gpu:/workspace/shared/bakeoff-bytes/freeze-5fd5a84-full-b1024-d32-s0/` (both checked with
  `sha256sum -c SHA256SUMS`). SHA256SUMS:
  ```
  2b4426a42a03b6fa56cbf88dee6158accd263857316976e5011c3ef3d5fb188f  bx.packed.npz   (83,788 bytes)
  0a77bb40ae702e8737ae1f01383bf6d33dd21c4344373ded9f6374d4ced0055c  bx.onnx         (dequantized packed weights)
  725a6b9a76bf31c5ed8b99776e8ca0ae78bbfaa8c712c54388130f5b0ec6eb7f  config.json
  ```
- realdev at F (`eval` realdev:score in a detached worktree at F): the floor hides 51/571 harmless words, so
  **budget 68** (`--budget 68`); threshold **0.00262344884686172** (the "floor + BX (matched)" row, full precision).
  Passed back with `--threshold 0.00262344884686172`: floor + BX leaks 1/63 values excl. clock times, 19/76 all
  types, 19/56 nodes, 1/7 word-names, 68/571 harmless hidden (floor alone: 3/63, 21/76, 21/56, 2/7, 51/571).
  realdev pred file sha256 c34727ee622e32079ded19a9b01f80e5f88c638f689a2c53cff4f57e673ad8a4.
- Fallback B (`full-bx-b1024-d32-s0`, f1b50e2 data) was not needed; for the record its threshold at F at budget 68 is
  0.002230098471045494 (same counts).
- Frozen set and eval/pairs predictions: produced by masker with the command above (model dir = this one, root =
  a worktree at F); `predict.sh` prints each file's sha256 and the core commit (must be 5fd5a84...).

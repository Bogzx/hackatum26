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

## Frozen (filled in once, by 01:15)
- run id: PENDING
- config / seed / data encoding commit: PENDING
- model dir: PENDING (gpu and dev1 copies), SHA256SUMS: PENDING
- realdev at the freeze commit: budget PENDING, threshold PENDING (full precision), counts PENDING

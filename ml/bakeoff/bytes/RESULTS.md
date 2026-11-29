# BX: a byte-level reviewer (bake-off bet "grammar", 2026-11-28)

**Question:** can a model with no vocabulary and no tokenizer, a few hundred KB in size, match D1 (7.44 MB) at
telling which allow-listed word on a screen is personal?

**Model.** BX reads the same 64 pii-encode-v3 keys D1 reads (`ml/model/ENCODING.md`: the floor's masked view, so it
never sees a word the floor hides, only its shape). Instead of hashing each whole key to one of 8192 embedding rows,
it splits a key into its slot kind (the prefix: `c`, `t`, `tu`, `n`, `r`, `f`, `g`, ...; 23 kinds) and its value, and
gives the value a vector from the hashed UTF-8 byte n-grams of `\x02 value \x03` (1 to 5 bytes, plus the whole value;
FNV-1a, at most 48 grams). Slot vector = (sum of gram rows) / sqrt(count) + prefix row, LayerNorm, + position; then a
2-layer transformer (width 32, 4 heads, FFN 64) and a CLS head. A word it never saw still gets a vector from its
bytes, in any script. Training as D1's ship recipe: structure dropout 0.5, segment dropout 0.3, 3 epochs, AdamW,
cosine schedule; batch 8192, lr 4e-3.

**Files:** `keys-cli.ts` (screens -> the 64 keys per candidate, before hashing; product code only), `bx.py` (prep,
train, export, predict, golden), `grams.ts` + `grams-check.ts` + `grams-golden.json` (the phone's half of the
featurizer in the ArkTS subset, checked against bx.py), `time_bx.py` (the bake-off's timing protocol for BX's
inputs), `compare.py` (same dev rows for several runs), `row.sh` (export + score one run), `run.sh` (one pod run).
Selection rule, written before the sweep was scored: `SELECTION.md`.

## Rows (ml/bakeoff/score.sh, scoring commit f1b50e2, budget floor + 17 = `--budget 105`)

| system | size | ms/screen (dev1) | devpairs-v2 node % [95% CI] | realdev leaked, excl. clock times (PRIMARY) | realdev leaked, all types | word-names | harmless | threshold | LOAO leaked, excl. clock times | LOAO all types (word-names) at harmless | devhard recall % excl. clock times at +0.1 pt | devhard recall % all types | held-out AUC pooled | mean of 5 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| floor (today, rules only) | - | not measured | - | 4/63 | 4/76 | 3/7 | 88/571 | none | 4/63 | 4/76 (3/7) at 88/571 | 72.4 (912/1260) | 77.1 (1172/1520) at +0/11420 | - | - |
| D1 held-out reference (LEADERBOARD.md) | 7.46 MB onnx | 10.8 (10.3 ‡) | 97.1 [96.2, 98.0] | 2/63 | 2/76 | 1/7 | 105/571 | 0.013653790578246117 | 2/63 | 2/76 (1/7) at 112/571 | 73.0 (920/1260) | 77.6 (1180/1520) at +0/11420 | 0.9571 | 0.9594 |
| ho5-bx-b1024-d32-s0 | 83.8 KB | 1.8 ‡ | 97.2 [96.5, 98.0] | 1/63 | 1/76 | 1/7 | 105/571 | 0.008741751313209534 | 1/63 | 1/76 (1/7) at 122/571 | 74.2 (935/1260) | 78.6 (1195/1520) at +11/11420 | 0.9588 | 0.9603 |
| ho5-bx-b1024-d32-s1 | 83.8 KB | not measured | 97.7 [97.0, 98.3] | 0/63 | 0/76 | 0/7 | 105/571 | 0.005947228521108627 | 0/63 | 0/76 (0/7) at 112/571 | 72.6 (915/1260) | 77.3 (1175/1520) at +11/11420 | 0.9626 | 0.9656 |
| ho5-bx-b1024-d32-s2 | 83.8 KB | not measured | 95.4 [94.2, 96.5] | 2/63 | 2/76 | 1/7 | 105/571 | 0.004515810403972864 | 1/63 | 1/76 (1/7) at 107/571 | 73.9 (931/1260) | 78.4 (1191/1520) at +11/11420 | 0.9626 | 0.9617 |
| ho5-bx-b2048-d24-s0 | 86.1 KB | 1.7 ‡ | 96.8 [95.9, 97.7] | 2/63 | 2/76 | 2/7 | 105/571 | 0.0008825461845844984 | 2/63 | 2/76 (2/7) at 108/571 | 72.8 (917/1260) | 77.4 (1177/1520) at +11/11420 | 0.9634 | 0.9616 |
| ho5-bx-b2048-d24-s1 | 86.1 KB | not measured | 94.8 [93.5, 96.0] | 3/63 | 3/76 | 2/7 | 105/571 | 0.0018161943880841136 | 2/63 | 2/76 (2/7) at 112/571 | 73.2 (922/1260) | 77.8 (1182/1520) at +11/11420 | 0.9667 | 0.9636 |
| ho5-bx-b2048-d24-s2 | 86.1 KB | not measured | 94.6 [93.3, 95.8] | 3/63 | 3/76 | 2/7 | 105/571 | 0.0025151430163532495 | 2/63 | 2/76 (2/7) at 128/571 | 74.0 (932/1260) | 78.4 (1192/1520) at +11/11420 | 0.9572 | 0.9547 |
| ho5-bx-b2048-d24-bs2k-s0 | 86.1 KB | not measured | 95.6 [94.5, 96.7] | 2/63 | 2/76 | 2/7 | 105/571 | 0.0010755212279036641 | 2/63 | 2/76 (2/7) at 115/571 | 72.5 (914/1260) | 77.2 (1174/1520) at +7/11420 | 0.9630 | 0.9620 |
| ho5-bx-b2048-d24-bs2k-s1 | 86.1 KB | not measured | 97.6 [96.9, 98.2] | 3/63 | 3/76 | 2/7 | 105/571 | 0.0018337229266762733 | 3/63 | 3/76 (2/7) at 128/571 | 72.8 (917/1260) | 77.4 (1177/1520) at +3/11420 | 0.9633 | 0.9573 |
| ho5-bx-b2048-d32-s0 | 118.6 KB | 1.8 ‡ | 96.1 [95.1, 97.1] | 2/63 | 2/76 | 2/7 | 105/571 | 0.0021265875548124313 | 2/63 | 2/76 (2/7) at 111/571 | 73.7 (928/1260) | 78.2 (1188/1520) at +11/11420 | 0.9684 | 0.9628 |
| ho5-bx-b2048-d32-s1 | 118.6 KB | not measured | 96.8 [95.9, 97.6] | 1/63 | 1/76 | 1/7 | 105/571 | 0.0022998126223683357 | 1/63 | 1/76 (1/7) at 114/571 | 72.9 (918/1260) | 77.5 (1178/1520) at +10/11420 | 0.9657 | 0.9632 |
| ho5-bx-b2048-d32-s2 | 118.6 KB | not measured | 90.7 [88.9, 92.5] | 2/63 | 2/76 | 2/7 | 105/571 | 0.009412385523319244 | 2/63 | 2/76 (2/7) at 113/571 | 72.5 (913/1260) | 77.2 (1173/1520) at +10/11420 | 0.9640 | 0.9588 |
| ho5-bx-b4096-d32-s0 | 188.2 KB | 1.8 ‡ | 96.4 [95.4, 97.3] | 2/63 | 2/76 | 2/7 | 105/571 | 0.0008605467155575752 | 2/63 | 2/76 (2/7) at 121/571 | 73.3 (924/1260) | 77.9 (1184/1520) at +7/11420 | 0.9654 | 0.9593 |
| ho5-bx-b4096-d32-s1 | 188.2 KB | not measured | 96.0 [94.9, 97.0] | 1/63 | 1/76 | 1/7 | 105/571 | 0.0007591575267724693 | 1/63 | 1/76 (1/7) at 108/571 | 73.0 (920/1260) | 77.6 (1180/1520) at +7/11420 | 0.9673 | 0.9645 |
| ho5-bx-b4096-d32-s2 | 188.2 KB | not measured | 94.3 [92.9, 95.6] | 1/63 | 1/76 | 1/7 | 105/571 | 0.0007787210633978248 | 1/63 | 1/76 (1/7) at 119/571 | 73.3 (924/1260) | 77.9 (1184/1520) at +11/11420 | 0.9657 | 0.9601 |
| ho5-bx-b8192-d64-s0 | 695.2 KB | not measured | 96.5 [95.4, 97.4] | 2/63 | 2/76 | 2/7 | 105/571 | 0.00016860789037309587 | 2/63 | 2/76 (2/7) at 113/571 | 72.5 (913/1260) | 77.2 (1173/1520) at +11/11420 | 0.9630 | 0.9580 |
| ho5-bx-whole-b4096-d32-s0 | 188.2 KB | not measured | 94.9 [93.6, 96.1] | 2/63 | 2/76 | 2/7 | 105/571 | 0.012248998507857323 | 2/63 | 2/76 (2/7) at 109/571 | 73.1 (921/1260) | 77.7 (1181/1520) at +11/11420 | 0.9524 | 0.9557 |
| ho5-bx-ngrams-b4096-d32-s0 | 188.2 KB | not measured | 96.3 [95.3, 97.2] | 2/63 | 2/76 | 2/7 | 105/571 | 0.0008018631488084793 | 2/63 | 2/76 (2/7) at 115/571 | 73.3 (923/1260) | 77.8 (1183/1520) at +4/11420 | 0.9629 | 0.9567 |
| ho5-bx-cd3-b4096-d32-s0 | 188.2 KB | not measured | 96.9 [96.0, 97.7] | 2/63 | 2/76 | 2/7 | 105/571 | 0.0032933924812823534 | 2/63 | 2/76 (2/7) at 119/571 | 72.6 (915/1260) | 77.3 (1175/1520) at +11/11420 | 0.9602 | 0.9502 |
| ho5-bx-cd5-b4096-d32-s0 | 188.2 KB | not measured | 97.0 [96.1, 97.9] | 2/63 | 2/76 | 2/7 | 105/571 | 0.006026900373399258 | 2/63 | 2/76 (2/7) at 115/571 | 72.9 (919/1260) | 77.6 (1179/1520) at +4/11420 | 0.9629 | 0.9529 |

## Pick (`SELECTION.md`, 3-seed mean of the held-out mean of 5)

| config | packed | seeds 0 / 1 / 2 (mean of 5) | 3-seed mean | devpairs node % per seed |
|---|---|---|---|---|
| **1024x32** | 83.8 KB | 0.9603 / 0.9656 / 0.9617 | **0.9625** | 97.2 / 97.7 / 95.4 |
| 2048x32 | 118.6 KB | 0.9628 / 0.9632 / 0.9588 | 0.9616 | 96.1 / 96.8 / 90.7 |
| 4096x32 | 188.2 KB | 0.9593 / 0.9645 / 0.9601 | 0.9613 | 96.4 / 96.0 / 94.3 |
| 2048x24 | 86.1 KB | 0.9616 / 0.9636 / 0.9547 | 0.9600 | 96.8 / 94.8 / 94.6 |

The pick is 1024x32, the smallest config. Against D1's held-out reference (one run; 7.46 MB, 0.9594 mean of 5, devpairs
97.1, realdev 2/63): about 1/90 of the size, 0.003 higher on the held-out families averaged over three seeds,
devpairs level for two seeds of three, and 1.8 vs 10.3 ms per screen on dev1. The bake-off's frozen run is the
median seed, `ho5-bx-b1024-d32-s2` (threshold 0.004515810403972864 at `--budget 105`, f1b50e2). The masker packet
(below) is the same config trained on all the data at the freeze commit, as `PREREG.md` says.

## For masker: scoring the frozen BX run on a set I never read

The packet (run id, model dir, SHA256SUMS, realdev budget and full-precision threshold at the 00:00 freeze commit
F = 5fd5a84) is the "Frozen" block of `PREREG.md`, and the command masker runs is in the same file: `predict.sh`
encodes the set with F's core from a detached worktree at F, then `bx_predict.py` (numpy + onnxruntime) scores it.
At F on realdev, floor + BX at budget 68 (threshold 0.00262344884686172) leaks 1/63 values excl. clock times
(floor alone 3/63), 19/76 all types (21/76), 1/7 word-names (2/7).

## Frozen sets (scored once by masker at F 5fd5a84, eval/gates/small-models.md), 2026-11-29

Masker scored the packet run `freeze-5fd5a84-full-b1024-d32-s0` once, at 02:07-02:08 EET, with the scorer at F
`5fd5a8476e76f70a8775f3eb2869878ca70e232f` (`bx.packed.npz` sha256 checked, `predict.sh` from 29ce6e3, every call
printed core 5fd5a84; BX writes no meta, so it was scored with `--candidates`). Numbers copied from
`eval/gates/small-models.md` on main (merged in #530, e87b352; lines 15-67). One scoring, one seed, thresholds set on realdev.
The frozen floor at F: 11/160 values leaked excl. clock times (30/179 all types), 6/26 common-word names, 57/584
harmless hidden.

| system | threshold | leaked, excl. clock times | all types | free-text | common-word names | harmless hidden |
|---|---|---|---|---|---|---|
| floor | - | 11/160 | 30/179 | 11/79 | 6/26 | 57/584 |
| **floor + BX, registered primary (realdev floor + 17)** | **0.00262344884686172** | **3/160** | 22/179 | 3/79 | 2/26 | 87/584 |
| floor + BX, realdev floor budget (descriptive) | 0.9889461398124695 | 9/160 | 28/179 | 9/79 | 5/26 | 58/584 |

Matched on the frozen set itself (descriptive): at 57 harmless (the floor's) 9/160 (t = 0.9936224818229675); at 74
(floor + 17) 5/160 (t = 0.008648894727230072).

The realdev budget does not carry over: the primary threshold hides 87 harmless words on the frozen set, 30 more than
the floor and 13 more than the floor + 17.

Leaks at the primary, excl. clock times: NAME Will Young, May Green; SENSITIVE "parole officer".

Pairs set (`eval/pairs`; pairwise accuracy is order-only, % [95% CI]):

| system | all | node (545) | word (105) |
|---|---|---|---|
| floor | 54.2 [53.2, 55.2] | 52.0 [51.3, 52.8] | 65.2 [61.0, 70.0] |
| BX alone | 57.1 [55.7, 58.6] | 57.0 [55.6, 58.4] | 57.6 [54.3, 61.4] |
| floor + BX (primary threshold) | 65.7 [63.7, 67.5] | 64.9 [62.8, 66.9] | 70.0 [65.2, 74.8] |

BX sees only core's candidates, the words the floor leaves readable; a pair where neither member has one ties at 0.5.

## Commands

Data (pod `gpu`, copy of ml-model's `repo-v13` = core f1b50e2 + ml/model and eval at a6fa933, under
`/workspace/bakeoff-bytes/repo`; `keys-cli.ts` copied into `repo/ml/bakeoff/bytes/`):
```
cd /workspace/bakeoff-bytes/repo/ml/model/js
# jobs.txt: one line per data-v13 shard, same arguments as pod-data.sh's ids-cli.ts calls
#   train-k: --keep-neg 0.6 --seed k (k = 0..31); dev-k (0..7); realneg; realdev; devpairs
xargs -P 42 -L 1 nice -n 10 npx tsx ../../bakeoff/bytes/keys-cli.ts < jobs.txt
python bx.py prep --keys keys --v13 /workspace/ml-model/data-v13 --out prep   # asserts every row = data-v13's ids
python bx.py heldout --prep prep --bundle /workspace/shared/bakeoff            # asserts = the bundle's heldout ids
```
prep checks every one of the 3,398,862 rows (train incl. 30x real negatives, dev, devpairs, realdev, realneg)
against data-v13's 64 ids: 0 differ. So labels, meta and families are data-v13's. 36,653 distinct keys.

Train (gpu2 via `/workspace/gpuslot`; ~3 min per epoch while the card is shared):
```
./run.sh ho5-bx-b2048-d32-s0 --keep /workspace/shared/bakeoff/train.keep.bin --bundle /workspace/shared/bakeoff \
  --bs 8192 --lr 4e-3 --epochs 3 --buckets 2048 --seed 0
```
Score (dev1): `ml/bakeoff/bytes/row.sh gpu2 ho5-bx-b2048-d32-s0 105`. Timing (dev1, back to back with D1's held-out
reference through `ml/bakeoff/time_onnx.py`): `python time_bx.py --run <run> --prep <prep> --bundle <bundle>`.
Phone-side featurizer check: `npx tsx grams-check.ts` (315 keys, 0 mismatches; breaking the 3-byte UTF-8 case or
the n-gram length tag makes it fail).

## Notes on the rows

- **Size** = `bx.packed.npz`: the gram table as int8 with one fp16 scale per row, every other weight fp16 (numpy
  npz, uncompressed). The rows above score the fp32 weights; `row.sh <pod> <run> 105 --packed` scores every set from
  the packed weights on CPU. For 1024x32 s0 it gives the same row (devpairs 97.2, realdev 1/76 and 1/7, devhard 78.6,
  held-out 0.9588 / 0.9603; threshold 0.009096389636397362). The frozen row is the packed one.
- **‡ ms/screen:** `time_bx.py` on dev1, the protocol of `ml/bakeoff/time_onnx.py` (one thread, every candidate
  alone, sum per screen, median over the same 314 held-out screens), run back to back with `time_onnx.py` on D1's
  held-out reference: D1 10.3 to 10.4 ms, BX 1.7 to 1.8 ms. Model time only, as for D1; hashing the keys' grams
  in Python inside the loop adds about 6 ms (measured on the pod: 5.2 -> 11.1 ms). `time_onnx.py` itself cannot
  time BX (it feeds `ids`), so the scorer prints "not measured".
- **Seeds:** held-out AUC is stable across seeds (4096x32: pooled 0.9654 / 0.9673 / 0.9657), devpairs is not
  (2048x32: 96.1 / 96.8 / **90.7**). Node pairs need the context segments; at batch 8192 / lr 4e-3 some seeds learn
  them less well. Batch 2048 / lr 2e-3 (2048x24, `bs2k` rows, two seeds; the third never ran) does not fix it
  (95.6 / 97.6) and has a lower mean of 5 (0.9620 / 0.9573).
- **What the bytes buy (ablation, same architecture and size):** `whole` = only a hash of the whole value per key
  (a hashed word id, as D1 has): devpairs 94.9, held-out 0.9524 / 0.9557. `ngrams` = n-grams without the
  whole-value gram: 96.3, 0.9629 / 0.9567. Both together (BX): 96.4, 0.9654 / 0.9593.
- **Capacity does not help held-out:** 8192x64 (695 KB) 0.9630 / 0.9580, below 4096x32.
- **Candidate-word dropout** (`--cand-drop`, blank the candidate's own `c:` key in a share of training rows) raises
  devpairs (0.3: 96.9, 0.5: 97.0) and lowers held-out (0.9602 / 0.9502, 0.9629 / 0.9529).

### Same dev rows, BX against D1's held-out reference (`compare.py`, data-v13 dev)

Threshold set on each slice's own negatives. "unseen-word positives": positives whose word is one of split.json's
unseen residue words (never a positive in training), against all negatives of the slice.

| run | slice | AUC | recall @ FPR 0.1% | recall @ FPR 1% |
|---|---|---|---|---|
| d1-ho5-ref | in-family (54744 pos) | 0.9976 | 80.2% | 96.0% |
| d1-ho5-ref | in-family, unseen-word positives (2297 pos) | 0.9687 | 47.2% | 62.9% |
| d1-ho5-ref | held-out families (9171 pos) | 0.9580 | 8.0% | 25.8% |
| d1-ho5-ref | held-out, unseen-word positives (299 pos) | 0.8130 | 1.7% | 11.0% |
| ho5-bx-b4096-d32-s0 | in-family (54744 pos) | 0.9939 | 69.3% | 93.1% |
| ho5-bx-b4096-d32-s0 | in-family, unseen-word positives (2297 pos) | 0.8989 | 21.5% | 35.2% |
| ho5-bx-b4096-d32-s0 | held-out families (9171 pos) | 0.9657 | 4.4% | 32.8% |
| ho5-bx-b4096-d32-s0 | held-out, unseen-word positives (299 pos) | 0.8114 | 0.7% | 7.4% |
| ho5-bx-b4096-d32-s1 | in-family (54744 pos) | 0.9915 | 66.4% | 92.1% |
| ho5-bx-b4096-d32-s1 | in-family, unseen-word positives (2297 pos) | 0.8457 | 13.1% | 26.4% |
| ho5-bx-b4096-d32-s1 | held-out families (9171 pos) | 0.9679 | 8.1% | 32.1% |
| ho5-bx-b4096-d32-s1 | held-out, unseen-word positives (299 pos) | 0.7764 | 0.3% | 4.7% |
| ho5-bx-b4096-d32-s2 | in-family (54744 pos) | 0.9914 | 67.2% | 92.4% |
| ho5-bx-b4096-d32-s2 | in-family, unseen-word positives (2297 pos) | 0.8509 | 19.8% | 32.1% |
| ho5-bx-b4096-d32-s2 | held-out families (9171 pos) | 0.9655 | 8.0% | 29.1% |
| ho5-bx-b4096-d32-s2 | held-out, unseen-word positives (299 pos) | 0.8277 | 0.0% | 8.0% |
| ho5-bx-b2048-d32-s0 | in-family (54744 pos) | 0.9899 | 61.9% | 91.1% |
| ho5-bx-b2048-d32-s0 | in-family, unseen-word positives (2297 pos) | 0.8234 | 20.8% | 35.0% |
| ho5-bx-b2048-d32-s0 | held-out families (9171 pos) | 0.9684 | 6.0% | 36.6% |
| ho5-bx-b2048-d32-s0 | held-out, unseen-word positives (299 pos) | 0.7829 | 0.7% | 11.0% |
| ho5-bx-b2048-d24-s0 | in-family (54744 pos) | 0.9886 | 64.0% | 90.3% |
| ho5-bx-b2048-d24-s0 | in-family, unseen-word positives (2297 pos) | 0.7924 | 12.4% | 24.8% |
| ho5-bx-b2048-d24-s0 | held-out families (9171 pos) | 0.9633 | 9.6% | 34.9% |
| ho5-bx-b2048-d24-s0 | held-out, unseen-word positives (299 pos) | 0.7568 | 0.3% | 3.7% |
| ho5-bx-whole-b4096-d32-s0 | in-family (54744 pos) | 0.9808 | 60.8% | 88.7% |
| ho5-bx-whole-b4096-d32-s0 | in-family, unseen-word positives (2297 pos) | 0.6460 | 5.8% | 11.2% |
| ho5-bx-whole-b4096-d32-s0 | held-out families (9171 pos) | 0.9527 | 6.4% | 29.8% |
| ho5-bx-whole-b4096-d32-s0 | held-out, unseen-word positives (299 pos) | 0.6363 | 0.0% | 5.4% |
| ho5-bx-ngrams-b4096-d32-s0 | in-family (54744 pos) | 0.9939 | 66.8% | 92.4% |
| ho5-bx-ngrams-b4096-d32-s0 | in-family, unseen-word positives (2297 pos) | 0.9017 | 16.2% | 27.9% |
| ho5-bx-ngrams-b4096-d32-s0 | held-out families (9171 pos) | 0.9630 | 4.1% | 25.4% |
| ho5-bx-ngrams-b4096-d32-s0 | held-out, unseen-word positives (299 pos) | 0.8111 | 1.0% | 4.3% |
| ho5-bx-cd5-b4096-d32-s0 | in-family (54744 pos) | 0.9939 | 66.2% | 90.8% |
| ho5-bx-cd5-b4096-d32-s0 | in-family, unseen-word positives (2297 pos) | 0.9167 | 29.8% | 47.5% |
| ho5-bx-cd5-b4096-d32-s0 | held-out families (9171 pos) | 0.9639 | 3.2% | 32.5% |
| ho5-bx-cd5-b4096-d32-s0 | held-out, unseen-word positives (299 pos) | 0.8416 | 0.3% | 6.4% |
| ho5-bx-b8192-d64-s0 | in-family (54744 pos) | 0.9961 | 79.1% | 95.5% |
| ho5-bx-b8192-d64-s0 | in-family, unseen-word positives (2297 pos) | 0.9328 | 38.9% | 51.5% |
| ho5-bx-b8192-d64-s0 | held-out families (9171 pos) | 0.9639 | 2.4% | 25.0% |
| ho5-bx-b8192-d64-s0 | held-out, unseen-word positives (299 pos) | 0.8443 | 0.0% | 5.7% |

Reading: on the five families no model trained on, every byte-gram config beats D1 on AUC (0.963 to 0.968 vs 0.958;
the whole-word ablation does not: 0.953), and 6 of those 8 beat it on recall at 1% FPR (29 to 37% vs 25.8%; n-grams
only and 8192x64: 25%). At 0.1% FPR they are level or behind (2 to 10% vs 8.0%). On the families it trained on, D1 is ahead (AUC 0.9976 vs
0.989 to 0.994; recall at 0.1% FPR 80% vs 62 to 69%), and clearly ahead on words never seen as positives (0.969 vs
0.79 to 0.93): BX knows a seen-harmless common word ("silver") mostly by its bytes and needs the context more than it
uses it. The byte n-grams are what lift unseen words (whole-word hash only: 0.646; with n-grams: 0.899).

### Unseen language: trained without Polish, scored on Polish dev rows (the bet's own claim; it does not hold)

D1 (4x128, D1's ship augmentations) and BX (2048x32) trained on data-v13 train rows whose screen is not Polish
(2,522,256 of 2,942,150; all families, real negatives kept; `data-nopl/train.keep-nopl.bin`, from the train meta's
`lang`), seed 2 for both and BX also seed 0, scored by `compare.py --heldout-lang pl` on all data-v13 dev rows. For reference, the two
held-out-five runs that did train on Polish.

| run | slice | AUC | recall @ FPR 0.1% | recall @ FPR 1% |
|---|---|---|---|---|
| nopl-d1-s2 | other languages (52004 pos) | 0.9967 | 78.2% | 95.4% |
| nopl-d1-s2 | lang=pl (11911 pos) | 0.9616 | 32.2% | 56.3% |
| nopl-bx-b2048-d32-s2 | other languages (52004 pos) | 0.9903 | 43.0% | 81.7% |
| nopl-bx-b2048-d32-s2 | lang=pl (11911 pos) | 0.9104 | 9.9% | 34.5% |
| nopl-bx-b2048-d32-s0 | other languages (52004 pos) | 0.9913 | 55.3% | 89.9% |
| nopl-bx-b2048-d32-s0 | lang=pl (11911 pos) | 0.9213 | 23.1% | 51.6% |
| d1-ho5-ref-with-pl | other languages (52004 pos) | 0.9937 | 43.5% | 87.8% |
| d1-ho5-ref-with-pl | lang=pl (11911 pos) | 0.9931 | 47.5% | 85.4% |
| bx-ho5-b2048-d32-s0-with-pl | other languages (52004 pos) | 0.9871 | 33.2% | 83.2% |
| bx-ho5-b2048-d32-s0-with-pl | lang=pl (11911 pos) | 0.9872 | 46.4% | 78.3% |

devpairs-v2 node %: D1 without Polish 97.1, BX without Polish 92.3 (s2) and 90.3 (s0).

Reading: BX does **not** carry over to an unseen language better than D1; it carries over worse (Polish AUC 0.910 vs
0.962, recall at 1% FPR 34% vs 56%). Not tested, a guess: BX leans on the candidate's own bytes more than D1 does
(the in-family unseen-word gap above points the same way), and Polish bytes are far from English and German ones.
BX seed 0 (0.921 on Polish) confirms it is not a weak seed. D1: one seed.

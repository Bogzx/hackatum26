# Gate 2 record: R2 at the floor freeze (2026-11-29 02:05 EET)

Verdict: **FAIL**. At its manifest threshold, floor + R2 leaks exactly what the floor leaks on the frozen set: 11 of
160 values with clock times excluded, and the same 11 values. G3 and the "fewer leaks than the floor" bar both fail.
G2 is met, but only because the floor alone meets its limits. R2 is not shipped as the trained detector.

One candidate, R2, at ONE manifest threshold, scored once on the frozen set and the pairs set by masker. The scoring
was independent of ml-model, which made the prediction files and never scored either set. The other rows of the
02:00 round are in [b10.md](b10.md), [formula.md](formula.md) and [small-models.md](small-models.md). E6 was
scored early, once, at 21:50 ([e6.md](e6.md)) and is not re-scored here.

## What was scored

| Item | Value |
|---|---|
| Gate commit F | `5fd5a8476e76f70a8775f3eb2869878ca70e232f` (origin/main at 23:59, CI green, sent by orch1 at 00:00); detached worktree, scored 02:05 EET |
| Files | `private/gate2-F/` (ml-model, `ml/model/gate-preds.sh` run from a detached worktree at F; `CORE_COMMIT` = F, `DIRTY` empty). Scored from a read-only copy that is byte-identical to the source |
| SHA256SUMS | sha256 `4f0650027a280b7fbd69af42d5d88ca144f3e8356206b43be732782da1f7457d`; `sha256sum -c` 19 of 19 OK on the source and on the copy, checked at 02:05 |
| Parity | `PARITY` holds 6 lines: the first 3 come from a dry run at c4d6def, the last 3 from the run at F. **Only the last 3 are used**: testset 782, pairs 13,953, realdev 565 candidates, all `ok` (core candidateSet minus controlLabels, core encodeCandidate) |
| R2 model | `private/models/r2/` (final-pre-s0, seed 0 of 3, median dev AUC): `pii.ms` `8421b71eb95a984bffc8cada124a4786a8abe89fde4f73fafb829cac8709f5e0` (7,439,536 B), `pii.json` `dbdb4613e04c47e8332476ee1832c4abf014167758f984cc4d5c4f138800274e`, `pii.onnx` `fecd21c4a406c12e461551ee445186a870544989db3cbd41e9d7aab36a83f00d` (the prediction files come from the ONNX twin) |
| Threshold | **0.9980196952819824**, from `pii.json` (the matched realdev budget at F, 51 harmless; `r2-threshold.json`). Scored at exactly this value |
| Prediction files | frozen `r2/testset.jsonl` `fb7c29790fea1f0621d3e96da609364243c4b29fa756f4517bbf2f1135eb587c`, pairs `r2/pairs.jsonl` `7284f063ba1b5d83ea616972c8134f95daac2beee6ecc3507b1c3b962cba1505`, realdev `r2/realdev.jsonl` `b02d2e654ac8621958b5a1d7783033d41b1eac3ce92e104cc1c6b5927efd0674`; R1b `1f0587a7...` (frozen), `e401322a...` (pairs); R0 `761b9f1c...` (frozen), `a5073a07...` (pairs) |
| R0 file scored | ml-model's `private/gate2-F/r0/testset.jsonl`, sha256 `761b9f1c58139dd929ceea41d40996931feae2d986d738fd137617fb71c3a21b`, made at F with `ml/model/gate-preds.sh`. The 83/584 for floor + R0 in docs/EVAL.md, the paper and `freeze-5fd5a84.md` comes from the other R0 file, `fd822c91fdb2c97b5de868cf2904c62d16de2eda218b4270aa0a2c032b25a9d9` (masker's `r0d-frozen.jsonl`, 2026-11-28 17:49): same leaks (5/160, 0/26), and this file hides 3 more harmless words (86 vs 83). At the floor's 57, floor + R0 = the floor (11/160) with either file |
| Candidate check | R2 and R1b were scored with `--candidates` (#381) and accepted. R1b's frozen and pairs files are byte-identical to masker's own re-encode at F (final re-score, `freeze-5fd5a84.md`). R0 holds only its rule hits, not one score per candidate, so it is scored without the check |

## Commands

From `eval/` in a detached worktree at F, with `G=<read-only copy of private/gate2-F>`:

```
npm run testset:score -- --types free-text --candidates --threshold 0.9980196952819824 --leaks \
  --pred r2=$G/r2/testset.jsonl --pred r1b=$G/r1b/testset.jsonl
npm run testset:score -- --types free-text --leaks --pred r0=$G/r0/testset.jsonl
npm run testset:score -- --types free-text --candidates --budget 86 --threshold 0.9980196952819824 \
  --pred r2=$G/r2/testset.jsonl --pred r1b=$G/r1b/testset.jsonl
npm run testset:score -- --types free-text --budget 86 --pred r0=$G/r0/testset.jsonl
npm run pairs:score -- --pred r2=$G/r2/pairs.jsonl --pred r1b=$G/r1b/pairs.jsonl --pred r0=$G/r0/pairs.jsonl \
  --threshold r2=0.9980196952819824 --threshold r1b=0.9980196952819824
npm run realdev:score -- --types free-text --candidates --threshold 0.9980196952819824 --pred r2=$G/r2/realdev.jsonl
```

## Frozen set at F (179 values, 160 excluding clock-time-only DATE values, 26 common-word names, 584 harmless words)

The primary column is values leaked with clock times excluded (orch1, 2026-11-28, D77); all types is next to it.
The floor's own budget at F is 57 harmless words.

| System | Operating point | Leaked, excl. clock times | Leaked, all types | Free-text | Common-word names | Harmless hidden |
|---|---|---|---|---|---|---|
| floor | - | 11/160 | 30/179 | 11/79 | 6/26 | 57/584 |
| **floor + R2** | **t = 0.9980196952819824 (manifest)** | **11/160** | 30/179 | 11/79 | 6/26 | 58/584 |
| floor + R2 | matched at 57, t = 0.9992948770523071 | 11/160 | 30/179 | 11/79 | 6/26 | 57/584 |
| floor + R2 | matched at 86 (this R0 file's budget; 83 for the other file), t = 0.00023273940314538777 (reported, not deciding) | 3/160 | 22/179 | 3/79 | 2/26 | 86/584 |
| floor + R1b | t = 0.9980196952819824 | 7/160 | 26/179 | 7/79 | 5/26 | 64/584 |
| floor + R1b | matched at 57 | none (= floor) 11/160 | 30/179 | 11/79 | 6/26 | 57/584 |
| floor + R1b | matched at 86, t = 0.09388195723295212 | 6/160 | 25/179 | 6/79 | 4/26 | 86/584 |
| floor + R0 | t = 0.5 (every R0 span scores 1) | 5/160 | 24/179 | 5/79 | 0/26 | 86/584 |
| floor + R0 | matched at 57 | none (= floor) 11/160 | 30/179 | 11/79 | 6/26 | 57/584 |

Floor + R2 at the manifest threshold leaves the floor's 11 non-clock leaks unchanged: NAME Will Young, Grace Field,
Mark Rich, May Green, Sunny Day, Mrs Price; SENSITIVE "HIV test", "couples therapy", "parole officer"; ID "AB 12 34 56
C"; ADDRESS "Mannerheimintie 12 B 7, 00100 Helsinki". It hides one harmless word more than the floor.

## Pairs set at F (650 pairs; pairwise accuracy, 95% bootstrap interval)

| System | Threshold | all | node (545) | word (105) | L | R | S | unseen |
|---|---|---|---|---|---|---|---|---|
| floor | - | 54.2 [53.2, 55.2] | 52.0 [51.3, 52.8] | 65.2 [61.0, 70.0] | 55.2 | 50.0 | 50.0 | 50.0 |
| **R2 alone** | 0.9980196952819824 | 55.8 [54.4, 57.2] | **56.1 [54.5, 57.6]** | 54.8 [51.0, 58.6] | 57.6 | 58.1 | 50.0 | 50.0 |
| floor + R2 | 0.9980196952819824 | 65.7 [63.7, 67.6] | 64.9 [62.8, 66.9] | 70.0 [65.2, 74.8] | 66.2 | 69.5 | 54.8 | 50.8 |
| R1b alone | 0.9980196952819824 | 55.2 [53.8, 56.6] | 55.3 [53.8, 56.8] | 54.8 [51.0, 59.0] | 54.8 | 57.6 | 52.4 | 50.0 |
| R0 alone | 0.5 | 51.4 [50.8, 52.1] | 51.6 [50.9, 52.3] | 50.5 [50.0, 51.4] | 53.3 | 50.7 | 50.0 | 50.0 |

Pairwise accuracy depends only on the order of scores, so the threshold column does not change these numbers.

## Realdev at F (dev set; it selected the threshold, so it is not evidence)

floor 21/76 all types, 3/63 excl. clock times, 2/7 word names, 51/571; floor + R2 at 0.9980196952819824: 20/76, 2/63,
1/7, 51/571. This matches ml-model's hand-over.

## The bar and each verdict

The bar is the one in `docs/EVAL.md` at F ("The bar for the trained on-device model", fixed 2026-11-28 15:15 EET). Its
limits are unchanged, its floor rows are re-measured at F, and the primary view is excl. clock times (orch1, D77). The
hand-over adds the orch1/orch2 bar "fewer leaks than the floor at the floor's own harmless budget".

| Check | Required | R2 | Verdict |
|---|---|---|---|
| G2, floor + model at the floor's budget (57) | at most 11 values and at most 6/26 common-word names | 11/160, 6/26 (matched at 57; at the manifest threshold 11/160, 6/26 with 58 hidden) | met, but the floor alone also meets it (11, 6), so this check no longer separates a model from the rules |
| G3, against floor + R0 at the same budget | at least 3 fewer than floor + R0 (11 at 57), so at most 8 | 11/160 | **FAIL** |
| orch1/orch2 bar, floor's own budget | fewer leaks than the floor (11) | 11/160 | **FAIL** (tie) |
| Reported: at this R0 file's own budget (86; the other R0 file's is 83) | none (floor + R0: 5/160, 0/26) | 3/160, 2/26 | reported |
| G6, pairs, model alone, node pairs (informational) | at least 89.1 | 56.1 [54.5, 57.6] | **FAIL** (informational) |
| Pairs, above text-only | above R0's 51.6 [50.9, 52.3], interval clear of 50 | 56.1 [54.5, 57.6] | pass |
| Pairs, against newmean-pii nano | report vs 84.2 [81.3, 87.3] | 56.1 | below |

The bar asks for the mean of 3 seeds on pairs; one seed (s0, the shipped one) was scored.

## Notes

- R2 sees only core's candidates, the words the floor leaves readable. In a pair where neither member has a
  candidate, "alone" ties at 0.5. R1b and E6 were scored under the same condition.
- At the manifest threshold R2 hides a word only when its score is >= 0.998. On the frozen set that adds 1 harmless
  word and no value. All of R2's gain shows only at larger budgets (3/160 at 86, this R0 file's budget), and the bar does not score there.

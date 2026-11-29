# E9: how small can the PII reviewer get

Compression sweep of today's reviewer (D1, 4 layers x 128, pii-encode-v3) and a plain TypeScript runner for the small
points. Run on 2026-11-28 (EET). Selection data only: the generated dev split, devpairs-v2 and realdev. The frozen
test set and `eval/pairs` were not read.

## What the sweep says

All dev numbers below are scored at core `f1b50e2` (the encodings the models were trained on). The floor has moved
since: at the freeze commit `5fd5a84` it leaks 21/76 realdev values (3/63 without clock-time-only spans) with 51/571
harmless hidden, so the leak columns here are not comparable with that. `PREREG.md` has the numbers at the freeze commit.

- Post-training int4 on the embedding and int8 elsewhere cost D1 nothing measurable (7.4 MB fp32 to 1.36 MB, AUC .955
  both). Full int4 gives 966 kB with node accuracy 97.0 and AUC .955.
- Small students: s64 at int4 is 135 kB (node 96.7, AUC .952), s32 is 93 kB, within about 0.3 to 1 AUC point of D1.
  Quantisation-aware training takes s64 to 64 kB (node 95.7, AUC .952) and s32 to 45 kB (node 96.9, AUC .943).
- A vocabulary of 1024 at D1 shape loses about 2.4 AUC points. s16v1k at int4 is 14.6 kB (AUC .888, 3/63 leaked,
  0.5 ms per screen). s32v1k (node 89) is worse than the smaller s16v1k (94.7); one seed each, not explained.
- Post-training ternary hurts D1 (AUC .894); ternary with QAT recovers it (.951).
- Distillation: over seeds 0 to 2, s32 with the teacher has mean held-out AUC .9445 and node 95.1; without it .9415 and
  95.5. No clear difference.
- Realdev leak counts swing between 0 and 3 across seeds of the same recipe, so they cannot rank points.
- Magnitude pruning at 50, 75 and 90 percent (per matrix) keeps AUC .955, .953, .937. Sizes stay large because the
  weights are stored dense.
- The D1 int4 QAT point was dropped on purpose (its slot went to the seeds). No E6 checkpoints were given, so there are
  no E6 points.
- `npm run ci` in `ml/model/js` fails at typecheck in `src/rd-threshold-cli.ts` (not touched here); the size tests pass.
- The pre-registered pick (rule, candidate and thresholds) is in `PREREG.md`.

## Frozen sets (scored once by masker at F 5fd5a84, eval/gates/small-models.md), 2026-11-29

Model `s32-s2.q4` (92,632 bytes, sha256 `b1c17fcdcb8f8294e196975c6a8101cfa464e508c23d8b854bb876701242c6e2`), scored
once by masker on 2026-11-29 02:07-02:08 EET with PR #488 commit 68dc6b4. Thresholds are from realdev at F (the
registered primary is the floor budget). Numbers are copied from the record, not recomputed. The frozen floor at F is
11/160 excl. clock times (30/179 all types), 6/26 common-word names, 57/584 harmless hidden. Frozen test set:
504 candidates; pairs: 608.

| Row | Threshold | Leaked, excl. clock times | All types | Free-text | Common-word names | Harmless hidden |
|---|---|---|---|---|---|---|
| floor | - | 11/160 | 30/179 | 11/79 | 6/26 | 57/584 |
| **floor + E9 (primary, floor budget)** | **0.9951185266429342** | **8/160** | 27/179 | 8/79 | 4/26 | 58/584 |
| floor + E9 (floor + 17) | 0.020867286172992622 | 5/160 | 24/179 | 5/79 | 2/26 | 82/584 |

Matched on the frozen set itself (descriptive; the fixed thresholds above come from realdev, while the thresholds below are selected on the frozen set):

| Budget | Leaked, excl. clock times | Threshold |
|---|---|---|
| matched at 57 (floor) | 8/160 | 0.9991485707412024 |
| matched at 74 (floor + 17) | 6/160 | 0.17033078626722584 |

Non-clock leaks at the primary threshold: NAME Will Young, Mark Rich, May Green, Mrs Price; SENSITIVE "HIV test",
"couples therapy", "parole officer"; ID "AB 12 34 56 C".

Pairs set (pairwise accuracy is order-only; candidates are the words the floor leaves readable, and a pair with no
candidate on either side ties at 0.5):

| Row | all | node (545) | word (105) | L | R | S | unseen |
|---|---|---|---|---|---|---|---|
| floor | 54.2 [53.2, 55.2] | 52.0 [51.3, 52.8] | 65.2 [61.0, 70.0] | 55.2 | 50.0 | 50.0 | 50.0 |
| E9 alone | 54.6 [53.2, 56.1] | 55.3 [53.8, 56.9] | 51.0 [46.7, 54.8] | 54.8 | 57.6 | 52.4 | 50.0 |
| floor + E9 | 61.8 [59.8, 63.8] | 61.0 [58.8, 63.1] | 66.2 [61.0, 71.4] | 56.7 | 68.1 | 56.4 | 50.8 |

A realdev budget does not carry over exactly: the floor budget hides 58 harmless words on the frozen set (floor 57), and
floor + 17 hides 82 (74 would be the matched budget). These rows are paper results only and play no part in Gate 2.

## Results

<!-- table:begin -->
| point | format | file bytes | params | node pairs % [95%] | held-out AUC | realdev leaked: no clock times / all types (budget floor + 17) | word names / harmless | threshold | at 0.5: leaked / all, harmless | ms per screen, Node | frontier |
|---|---|---|---|---|---|---|---|---|---|---|---|
| d1.fp32 | fp32 | 7,405,740 | 1,850,114 | 96.7 [95.7, 97.6] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.004320567008107901 | 2/63 / 2/76, 90/571 | 461.4 |  |
| d1.fp16 | fp16 | 3,705,504 | 1,850,114 | 96.7 [95.7, 97.6] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.00432537030428648 | 2/63 / 2/76, 90/571 | 461.4 |  |
| v4096.fp16 | fp16 | 2,656,928 | 1,325,826 | 96.6 [95.6, 97.5] | 0.958 | 1/63 / 1/76 | 0/7 / 105/571 | 0.00812498852610588 | 2/63 / 2/76, 95/571 | 461.0 |  |
| e32.fp16 | fp16 | 2,140,896 | 1,067,778 | 96.9 [96.0, 97.8] | 0.953 | 2/63 / 2/76 | 1/7 / 105/571 | 0.0033678850159049034 | 2/63 / 2/76, 91/571 | 470.0 |  |
| p50.s16 | pruned, fp16 | 2,100,644 | 1,850,114 | 96.3 [95.1, 97.2] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.0025295563973486423 | 2/63 / 2/76, 92/571 | 461.4 |  |
| d1.q8 | int8 | 1,887,604 | 1,850,114 | 96.7 [95.7, 97.6] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.00474384892731905 | 2/63 / 2/76, 90/571 | 461.4 |  |
| e16.fp16 | fp16 | 1,874,652 | 934,658 | 96.9 [96.0, 97.7] | 0.957 | 2/63 / 2/76 | 1/7 / 105/571 | 0.01075764000415802 | 2/63 / 2/76, 95/571 | 470.0 |  |
| v1024.fp16 | fp16 | 1,870,476 | 932,610 | 95.3 [94.1, 96.4] | 0.931 | 2/63 / 2/76 | 1/7 / 105/571 | 0.017276473343372345 | 2/63 / 2/76, 97/571 | 464.0 |  |
| d1.q4+q8 | int4 embedding, int8 rest | 1,363,292 | 1,850,114 | 96.9 [96.0, 97.7] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.003193650394678116 | 2/63 / 2/76, 90/571 | 461.4 |  |
| v4096.q8 | int8 | 1,355,096 | 1,325,826 | 96.6 [95.6, 97.5] | 0.958 | 1/63 / 1/76 | 0/7 / 105/571 | 0.008732406422495842 | 2/63 / 2/76, 95/571 | 461.0 |  |
| p50.s8 | pruned, int8 | 1,200,376 | 1,850,114 | 96.3 [95.1, 97.2] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.0025180650409311056 | 2/63 / 2/76, 92/571 | 461.4 |  |
| p75.s16 | pruned, fp16 | 1,182,980 | 1,850,114 | 96.4 [95.3, 97.4] | 0.953 | 2/63 / 2/76 | 1/7 / 105/571 | 0.007572093512862921 | 2/63 / 2/76, 95/571 | 461.4 |  |
| e32.q8 | int8 | 1,105,560 | 1,067,778 | 96.9 [96.0, 97.8] | 0.953 | 2/63 / 2/76 | 1/7 / 105/571 | 0.003123954404145479 | 2/63 / 2/76, 91/571 | 470.0 |  |
| v4096.q4+q8 | int4 embedding, int8 rest | 1,092,940 | 1,325,826 | 96.8 [95.8, 97.7] | 0.959 | 1/63 / 1/76 | 0/7 / 105/571 | 0.015139022842049599 | 3/63 / 3/76, 95/571 | 461.0 | * |
| d1.t+q8 | ternary embedding, int8 rest | 1,048,700 | 1,850,114 | 95.6 [94.3, 96.8] | 0.935 | 2/63 / 2/76 | 1/7 / 105/571 | 0.09857485443353653 | 2/63 / 2/76, 96/571 | 461.4 |  |
| e32.q4+q8 | int4 embedding, int8 rest | 974,484 | 1,067,778 | 96.9 [96.0, 97.8] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.0030934365931898355 | 2/63 / 2/76, 92/571 | 470.0 |  |
| e16.q8 | int8 | 972,432 | 934,658 | 96.9 [96.0, 97.7] | 0.956 | 2/63 / 2/76 | 1/7 / 105/571 | 0.010495329275727272 | 2/63 / 2/76, 95/571 | 470.0 |  |
| d1.q4 | int4 | 965,820 | 1,850,114 | 97.0 [96.1, 97.9] | 0.955 | 1/63 / 1/76 | 1/7 / 105/571 | 0.0029697895515710115 | 2/63 / 2/76, 90/571 | 461.4 |  |
| v1024.q8 | int8 | 955,712 | 932,610 | 95.3 [94.1, 96.4] | 0.931 | 2/63 / 2/76 | 1/7 / 105/571 | 0.01684332638978958 | 2/63 / 2/76, 97/571 | 464.0 |  |
| e16.q4+q8 | int4 embedding, int8 rest | 906,896 | 934,658 | 97.0 [96.1, 97.9] | 0.957 | 2/63 / 2/76 | 1/7 / 105/571 | 0.017698507755994797 | 2/63 / 2/76, 95/571 | 470.0 |  |
| v1024.q4+q8 | int4 embedding, int8 rest | 890,180 | 932,610 | 94.9 [93.7, 96.1] | 0.931 | 2/63 / 2/76 | 1/7 / 105/571 | 0.011912856251001358 | 2/63 / 2/76, 96/571 | 464.0 |  |
| p75.s8 | pruned, int8 | 741,532 | 1,850,114 | 96.4 [95.3, 97.4] | 0.953 | 2/63 / 2/76 | 1/7 / 105/571 | 0.008863484486937523 | 2/63 / 2/76, 95/571 | 461.4 |  |
| v4096.q4 | int4 | 695,484 | 1,325,826 | 96.7 [95.8, 97.6] | 0.958 | 2/63 / 2/76 | 1/7 / 105/571 | 0.016153205186128616 | 3/63 / 3/76, 95/571 | 461.0 | * |
| p90.s16 | pruned, fp16 | 632,404 | 1,850,114 | 97.0 [96.1, 97.9] | 0.937 | 3/63 / 3/76 | 2/7 / 105/571 | 0.049337323755025864 | 3/63 / 3/76, 94/571 | 461.4 |  |
| e32.q4 | int4 | 574,988 | 1,067,778 | 97.0 [96.1, 97.9] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.004287656396627426 | 2/63 / 2/76, 91/571 | 470.0 |  |
| e16.q4 | int4 | 508,424 | 934,658 | 97.1 [96.3, 97.9] | 0.957 | 2/63 / 2/76 | 1/7 / 105/571 | 0.008824536576867104 | 2/63 / 2/76, 94/571 | 470.0 | * |
| v1024.q4 | int4 | 492,728 | 932,610 | 95.2 [94.0, 96.3] | 0.931 | 2/63 / 2/76 | 1/7 / 105/571 | 0.005988461896777153 | 2/63 / 2/76, 95/571 | 464.0 |  |
| s64.fp16 | fp16 | 477,520 | 237,314 | 96.6 [95.7, 97.5] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.004213352221995592 | 3/63 / 3/76, 94/571 | 52.0 |  |
| p90.s8 | pruned, int8 | 466,276 | 1,850,114 | 97.0 [96.1, 97.9] | 0.937 | 3/63 / 3/76 | 2/7 / 105/571 | 0.04998266324400902 | 3/63 / 3/76, 93/571 | 461.4 | * |
| d1-t.qat | ternary, trained for it | 412,792 | 1,850,114 | 96.0 [94.9, 97.1] | 0.951 | 2/63 / 2/76 | 1/7 / 105/571 | 0.0012413740623742342 | 2/63 / 2/76, 92/571 | 461.4 |  |
| d1.t | ternary | 412,792 | 1,850,114 | 97.1 [96.2, 98.0] | 0.894 | 2/63 / 2/76 | 1/7 / 105/571 | 0.2724299132823944 | 3/63 / 3/76, 94/571 | 461.4 | * |
| s32-nokd.fp16 | fp16 | 319,976 | 158,594 | 96.0 [94.9, 97.1] | 0.946 | 0/63 / 0/76 | 0/7 / 105/571 | 0.11974313110113144 | 0/63 / 0/76, 96/571 | 18.0 |  |
| s32.fp16 | fp16 | 319,976 | 158,594 | 96.3 [95.2, 97.2] | 0.947 | 2/63 / 2/76 | 1/7 / 105/571 | 0.01238127052783966 | 2/63 / 2/76, 92/571 | 18.0 |  |
| s64.q8 | int8 | 252,476 | 237,314 | 96.6 [95.6, 97.6] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.0032481770031154156 | 3/63 / 3/76, 93/571 | 52.0 |  |
| s64.q4+q8 | int4 embedding, int8 rest | 186,936 | 237,314 | 96.4 [95.4, 97.4] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.0021126833744347095 | 3/63 / 3/76, 92/571 | 52.0 |  |
| s32-nokd.q8 | int8 | 171,540 | 158,594 | 96.0 [94.9, 97.1] | 0.946 | 0/63 / 0/76 | 0/7 / 105/571 | 0.12857605516910553 | 0/63 / 0/76, 95/571 | 18.0 |  |
| s32.q8 | int8 | 171,540 | 158,594 | 96.0 [94.9, 97.0] | 0.947 | 2/63 / 2/76 | 1/7 / 105/571 | 0.011817552149295807 | 2/63 / 2/76, 92/571 | 18.0 |  |
| s32l1.fp16 | fp16 | 163,436 | 80,866 | 93.8 [92.3, 95.3] | 0.929 | 2/63 / 2/76 | 1/7 / 105/571 | 0.009198125451803207 | 2/63 / 2/76, 97/571 | 1.9 |  |
| s64.q4 | int4 | 134,636 | 237,314 | 96.7 [95.8, 97.6] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.002337443409487605 | 3/63 / 3/76, 91/571 | 52.0 | * |
| s32-nokd.q4+q8 | int4 embedding, int8 rest | 105,988 | 158,594 | 95.8 [94.7, 96.9] | 0.946 | 0/63 / 0/76 | 0/7 / 105/571 | 0.08172796666622162 | 1/63 / 1/76, 96/571 | 18.0 | * |
| s32.q4+q8 | int4 embedding, int8 rest | 105,988 | 158,594 | 95.5 [94.3, 96.5] | 0.947 | 1/63 / 1/76 | 0/7 / 105/571 | 0.002218706766143441 | 2/63 / 2/76, 93/571 | 18.0 |  |
| s32-nokd.q4 | int4 | 92,632 | 158,594 | 95.9 [94.8, 97.0] | 0.945 | 0/63 / 0/76 | 0/7 / 105/571 | 0.09990028291940689 | 0/63 / 0/76, 97/571 | 18.0 | * |
| s32-q4.qat | int4, trained for it | 92,632 | 158,594 | 94.5 [93.1, 95.8] | 0.944 | 1/63 / 1/76 | 0/7 / 105/571 | 0.0011993794469162822 | 2/63 / 2/76, 92/571 | 18.0 |  |
| s32.q4 | int4 | 92,632 | 158,594 | 95.4 [94.1, 96.5] | 0.947 | 1/63 / 1/76 | 0/7 / 105/571 | 0.0024135515559464693 | 2/63 / 2/76, 93/571 | 18.0 |  |
| s32l1.q8 | int8 | 91,792 | 80,866 | 93.7 [92.2, 95.2] | 0.929 | 2/63 / 2/76 | 1/7 / 105/571 | 0.009572754614055157 | 2/63 / 2/76, 96/571 | 1.9 |  |
| s32v1k.fp16 | fp16 | 65,116 | 31,714 | 89.2 [87.3, 91.1] | 0.903 | 3/63 / 3/76 | 2/7 / 105/571 | 0.1208278015255928 | 3/63 / 3/76, 96/571 | 1.9 |  |
| s64-t.qat | ternary, trained for it | 63,932 | 237,314 | 95.7 [94.5, 96.9] | 0.952 | 2/63 / 2/76 | 1/7 / 105/571 | 0.004421439953148365 | 2/63 / 2/76, 97/571 | 52.0 | * |
| s32l1.q4+q8 | int4 embedding, int8 rest | 59,028 | 80,866 | 93.7 [92.2, 95.1] | 0.926 | 2/63 / 2/76 | 1/7 / 105/571 | 0.012053552083671093 | 2/63 / 2/76, 98/571 | 1.9 |  |
| s32l1.q4 | int4 | 51,568 | 80,866 | 92.3 [90.7, 93.9] | 0.928 | 2/63 / 2/76 | 1/7 / 105/571 | 0.011892452836036682 | 3/63 / 3/76, 96/571 | 1.9 |  |
| s32-t.qat | ternary, trained for it | 45,304 | 158,594 | 96.9 [96.0, 97.8] | 0.943 | 2/63 / 2/76 | 1/7 / 105/571 | 0.0590873621404171 | 2/63 / 2/76, 99/571 | 18.0 | * |
| s16v1k.fp16 | fp16 | 43,048 | 20,722 | 94.7 [93.3, 96.0] | 0.892 | 3/63 / 3/76 | 2/7 / 105/571 | 0.28422433137893677 | 3/63 / 3/76, 94/571 | 0.5 |  |
| s32v1k.q8 | int8 | 36,496 | 31,714 | 89.3 [87.3, 91.2] | 0.903 | 3/63 / 3/76 | 2/7 / 105/571 | 0.1353568732738495 | 3/63 / 3/76, 96/571 | 1.9 |  |
| s32v1k.q4+q8 | int4 embedding, int8 rest | 28,308 | 31,714 | 89.3 [87.4, 91.3] | 0.904 | 3/63 / 3/76 | 2/7 / 105/571 | 0.15540137887001038 | 3/63 / 3/76, 96/571 | 1.9 | * |
| s16v1k.q8 | int8 | 24,860 | 20,722 | 94.7 [93.3, 96.0] | 0.892 | 3/63 / 3/76 | 2/7 / 105/571 | 0.25324469804763794 | 3/63 / 3/76, 94/571 | 0.5 | * |
| s32v1k.q4 | int4 | 20,848 | 31,714 | 89.5 [87.7, 91.4] | 0.904 | 3/63 / 3/76 | 2/7 / 105/571 | 0.060065072029829025 | 4/63 / 4/76, 95/571 | 1.9 | * |
| s16v1k.q4+q8 | int4 embedding, int8 rest | 16,672 | 20,722 | 94.1 [92.6, 95.3] | 0.888 | 3/63 / 3/76 | 2/7 / 105/571 | 0.053718749433755875 | 3/63 / 3/76, 94/571 | 0.5 |  |
| s16v1k.q4 | int4 | 14,600 | 20,722 | 94.2 [92.7, 95.4] | 0.888 | 3/63 / 3/76 | 2/7 / 105/571 | 0.08843467384576797 | 3/63 / 3/76, 93/571 | 0.5 | * |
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

## Seeds
The smallest students, trained again with other seeds (same data and recipe). The main table holds seed 0.

<!-- seeds:begin -->
| point | seeds | held-out AUC: mean (each seed) | node pairs %: mean (each) | realdev leaked of 63, floor + 17 (each) |
|---|---|---|---|---|
| s32-nokd.fp16 | 0, 1, 2 | 0.9434 (0.9460, 0.9433, 0.9410) | 95.6 (96.0, 95.3, 95.6) | 0, 3, 3 |
| s32-nokd.q4 | 0, 1, 2 | 0.9415 (0.9449, 0.9434, 0.9363) | 95.5 (95.9, 95.8, 94.8) | 0, 2, 3 |
| s32-nokd.q4+q8 | 0, 1, 2 | 0.9427 (0.9456, 0.9440, 0.9384) | 95.4 (95.8, 95.4, 95.0) | 0, 2, 3 |
| s32-nokd.q8 | 0, 1, 2 | 0.9434 (0.9460, 0.9432, 0.9410) | 95.6 (96.0, 95.3, 95.5) | 0, 3, 3 |
| s32.fp16 | 0, 1, 2 | 0.9454 (0.9469, 0.9448, 0.9445) | 95.3 (96.3, 94.9, 94.7) | 2, 3, 2 |
| s32.q4 | 0, 1, 2 | 0.9445 (0.9471, 0.9410, 0.9455) | 95.1 (95.4, 95.0, 94.9) | 1, 2, 2 |
| s32.q4+q8 | 0, 1, 2 | 0.9448 (0.9474, 0.9411, 0.9458) | 95.1 (95.5, 95.4, 94.5) | 1, 2, 2 |
| s32.q8 | 0, 1, 2 | 0.9454 (0.9468, 0.9448, 0.9446) | 95.2 (96.0, 94.8, 94.7) | 2, 3, 2 |
<!-- seeds:end -->

## Plain-code runner

`ml/model/js/src/runner.ts` reads a BFW1 file and scores one candidate with float arithmetic: no ML runtime, no
dependency, no platform import. It has not been run on a phone or compiled as ArkTS.

<!-- runner:begin -->
Equality with PyTorch (same file, float32 on the CPU), 73 weight files, 200 or 1000 devpairs candidates each (200 for the 128-wide models): largest |difference| in P(personal) 2.4e-06. The committed test allows 1e-5.

Node v24.20.0 on dev1 (16 cores, one thread used), the 30 realdev screens that have candidates (17.6 per screen on average), three passes after a warm-up:

| shape (vocab-embedding-width-layers) | ms per candidate | ms per screen, median | mean | 48 candidates (core's cap) |
|---|---|---|---|---|
| v8192-e32-d128-l4 | 26.758 | 400.89 | 470.04 | 1284.36 |
| v8192-e16-d128-l4 | 26.753 | 400.44 | 469.96 | 1284.14 |
| v1024-e128-d128-l4 | 26.412 | 396.36 | 463.97 | 1267.79 |
| v8192-e128-d128-l4 | 26.263 | 393.82 | 461.36 | 1260.64 |
| v4096-e128-d128-l4 | 26.242 | 394.32 | 460.98 | 1259.6 |
| v4096-e32-d64-l2 | 2.962 | 44.38 | 52.03 | 142.17 |
| v4096-e32-d32-l2 | 1.027 | 15.27 | 18.04 | 49.29 |
| v1024-e16-d32-l1 | 0.105 | 1.56 | 1.85 | 5.06 |
| v4096-e16-d32-l1 | 0.105 | 1.56 | 1.85 | 5.04 |
| v1024-e16-d16-l1 | 0.028 | 0.41 | 0.48 | 1.32 |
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
- Pruned (`p50`, `p75`, `p90`): start from D1, a magnitude mask that removes the same share of every matrix, 1 epoch
  at 2e-4. A first version used one threshold over all matrices; it emptied the layers and the head, every point
  scored at chance (AUC 0.500), and those runs were discarded (`test_size.py` covers it).
  Quantization-aware (`*.qat`): start from the float run, 1 epoch, straight-through fake quantization.
- A smaller vocabulary folds the encoder's 8192 ids (`4 + (id - 4) mod (V - 4)`), so core's encoder is unchanged.
- Seed 0 in the main table; seeds 1 and 2 of `s32` and `s32-nokd` are in the seeds table and `results/seeds.csv`.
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
- Runs, `<point>[.ho]/{model.pt,config.json,log.txt}`: `gpu2:/workspace/e9/runs/` (most points and the seeds) and
  `gpu:/workspace/e9/runs/` (`v1024`, `v4096`, `e16`).
- `<point>.{bfw,json,realdev.jsonl}`: `gpu2:/workspace/e9/points/` and `gpu:/workspace/e9/points/`; points were measured
  on the 4090 pod's CPU, on gpu2 and on dev1 (re-measured points agree to about 1e-8 in AUC).
- The pods are rented until Sunday morning; copy what must survive to dev1 before then.

## Limits
- One seed per point except the 32-wide students (seeds table), so small differences between neighbouring points
  are not resolved.
- Post-training quantization here quantizes weights only; the arithmetic stays float.
- Pruned files are smaller on disk, but the runner computes with the zeros, so they are not faster.
- Dev data was used to choose; none of these rows is a test-set result.

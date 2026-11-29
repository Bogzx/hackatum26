# Score record: the House Rules rule (ml/formula) on E6's frozen-set scores, 2026-11-29 02:06 EET

Result on the pre-registered primary endpoint: **success by one value**. Matched at the same budget of 57 harmless
words, floor + the rule leaks **8 of 160** values with clock times excluded; floor + E6 as trained leaks **9 of 160**.
The PREREG counts strictly fewer as success. A difference of one value is within the noise stated in `docs/EVAL.md`.

This is a paper result; it plays no part in Gate 2's verdict. Scored once by masker, after R2, E6 and the B10 rows.

## Timing and exposure (required statement, orch1 D576)

The constants were published at **22:26:49 EET** (commit f7f3553; PR #465 at 22:27). E6's frozen-set and pairs
aggregates had been shared at **21:53 EET**, before that. The constants were fitted on development data only:
devhard leave-one-app-out, realdev as a check, the recorded agent sessions (replay) for r_kappa, and eval/train-real.
E6's per-candidate frozen and pairs files were never read in fitting. The details are in `ml/formula/PREREG.md`,
"Timing and exposure", at ff9acbd (on main).

## What was scored

| Item | Value |
|---|---|
| Scoring core | `a8fa3d9c95b94963c6ba61dffb39feaf093dc672`, the core E6's frozen and pairs candidates were encoded and scored at; detached worktree |
| Formula code + constants | `5ce4aa19ef8209203b4f2986659aea55eb5a9273`, `git archive ... ml/formula` copied over that checkout |
| constants.json sha256 | `59669e013d488acacc071bf8bccfccaaffd946ffa42179817b2ae2b110a1ad35` (= the PREREG's; `prereg.sh` also checks it) |
| Inputs | E6's per-candidate files `.agents/e6-outputs/frozen.jsonl` `ee0fc346f489ac7dd1ec034316ebadb53f46798062899bdf858869b5062e4a49`, `pairs.jsonl` `28eeebc566675d48f84a64bc246bc44b2509a3d58027efd3d74b7a7bef5fdee2` (= `e6.md`); `prereg.sh` accepted core, hashes, constants and coverage (504 and 608 candidates) |
| Both systems built from that one input | floor + E6 = sigmoid(logit) (the control); floor + the rule = sigmoid(s*) |
| Prediction files | frozen `e6.jsonl` `829d4a17e61470cc462fb19776560bf9015de4561dbd2d9c93aaad49ac219361`, `formula.jsonl` `e81e0f07b3fb81c73946dec23ad9227c2facd34869e943cfcb7e5815ba3a877e`; pairs `e6.jsonl` `1e046431004cd4380d9c27c03bdf2325b54fe508e8ea6e60540601e539a373d9`, `formula.jsonl` `9736c4f670042f07db19a1f901c7d32f9bfe9420cf54c7049ea6274c5b893e31` |
| Budget | B = 57 of 584, the floor's own count on the frozen set at a8fa3d9 (`e6.md`); each system matched to B separately |

## Commands

These are `ml/formula/PREREG.md` "The command", word for word, with WT=/home/bogdan/Repo/hackatum26-formula-score
and OUT=/home/bogdan/Repo/hackatum26-formula-score-out:

```
git -C /home/bogdan/Repo/hackatum26 worktree add --detach "$WT" a8fa3d9c95b94963c6ba61dffb39feaf093dc672
git -C /home/bogdan/Repo/hackatum26 archive 5ce4aa19ef8209203b4f2986659aea55eb5a9273 ml/formula | tar -x -C "$WT"
(cd "$WT/eval" && npm ci)
bash "$WT/ml/formula/prereg.sh" "$WT/eval/testset" frozen /home/bogdan/Repo/hackatum26/.agents/e6-outputs/frozen.jsonl "$OUT/frozen"
(cd "$WT/eval" && npx tsx src/testset/cli.ts --budget 57 --types free-text --leaks \
  --pred e6="$OUT/frozen/pred/e6.jsonl" --pred formula="$OUT/frozen/pred/formula.jsonl")
bash "$WT/ml/formula/prereg.sh" "$WT/eval/pairs" pairs /home/bogdan/Repo/hackatum26/.agents/e6-outputs/pairs.jsonl "$OUT/pairs"
(cd "$WT/eval" && npx tsx src/pairs/cli.ts --pred e6="$OUT/pairs/pred/e6.jsonl" --pred formula="$OUT/pairs/pred/formula.jsonl")
```

The CLI at a8fa3d9 prints matched thresholds to 3 decimals. The full-precision values come from a separate run of
the same `atBudget` on the same files at budget 57, which read no other input.

## Frozen set (160 values excl. clock times, 179 all types, 79 free-text, 26 common-word names, 584 harmless)

| System | Operating point | Leaked, excl. clock times (primary) | All types | Free-text | Common-word names | Harmless hidden |
|---|---|---|---|---|---|---|
| floor | - | 11/160 | 30/179 | 11/79 | 6/26 | 57/584 |
| floor + E6 (control) | **matched at 57, t = 0.9083531145135755** | **9/160** | 28/179 | 9/79 | 4/26 | 57/584 |
| floor + the rule | **matched at 57, t = 0.9788579504119117** | **8/160** | 27/179 | 8/79 | 3/26 | 57/584 |
| floor + E6 | t = 0.5 (descriptive) | 8/160 | 27/179 | 8/79 | 3/26 | 59/584 |
| floor + the rule | t = 0.5 (descriptive) | 7/160 | 26/179 | 7/79 | 2/26 | 74/584 |

At the matched points, the rule hides NAME Mark Rich, which E6 leaks. Every other leak is the same in both: NAME Will
Young, May Green, Mrs Price; SENSITIVE "HIV test", "couples therapy", "parole officer"; ID "AB 12 34 56 C"; the
Mannerheimintie address.

## Pairs set (descriptive)

| System | all | node (545) | word (105) | L | R | S | unseen |
|---|---|---|---|---|---|---|---|
| floor | 54.2 [53.2, 55.2] | 52.0 [51.3, 52.8] | 65.2 [61.0, 70.0] | 55.2 | 50.0 | 50.0 | 50.0 |
| E6 alone | 56.6 [55.2, 58.0] | 56.6 [55.1, 58.1] | 56.7 [53.3, 60.5] | 57.6 | 58.6 | 51.6 | 50.0 |
| the rule alone | 56.6 [55.2, 58.0] | 56.6 [55.1, 58.1] | 56.7 [53.3, 60.5] | 57.6 | 58.6 | 51.6 | 50.0 |
| floor + E6 / floor + the rule | 65.1 [62.9, 66.9] | 64.1 [62.1, 66.1] | 70.0 [65.2, 74.8] | 63.8 | 69.5 | 55.6 | 51.6 |

Pairwise accuracy is identical for the two systems. Accuracy at t = 0.5 with both members right (node pairs): the
rule alone 6.2, E6 alone 2.9 (sigmoid(logit) at 0.5 hides less than the rule does). As the PREREG says, the row tests the complete refitted rule against E6 as trained.
It does not isolate the slot-specific weights.

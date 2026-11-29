# Bake-off bet: gradient-boosted trees (worker tpl-comms)

LightGBM on CPU over hand-built features of one candidate word and its screen. Status 2026-11-29: dev numbers above
were selected on dev only; the frozen set and `eval/pairs` were scored once by masker at F (last section). Nothing here
has run on a phone, and there is no ArkTS port.

## Result

All rows come from `ml/bakeoff/score.sh` at core `f1b50e2`, `--budget 105`. Seed 0 is the row; the range over seeds
0-2 is in the last column. "LOAO model" retrains without the app's `oh_*` family and its real screens (App Store,
Settings, Files, Contacts) and scores those apps' realdev screens with that model.

| system | ships | realdev leaked (excl. clock) at 105/571 | LOAO model | held-out 5 AUC (seeds) | devhard recall % at +0.1 pt (seeds) |
|---|---|---|---|---|---|
| D1 held-out reference (leaderboard) | 7.46 MB | 2/63 | not run | 0.9571 | 73.0 |
| **trees-s100pc** (candidate) | 99.9 KB | 0/63 | 0/63 | 0.9685 (0.965-0.969) | 87.2 (87.2-92.1) |
| trees-s100core | 99.8 KB | 0/63 | 0/63 | 0.9682 | 89.8 (84.3-89.8) |
| trees-s100nopi | 99.8 KB | 1/63 | 1/63 | 0.9738 (0.972-0.974) | 91.7 (84.4-91.7) |
| trees-s100nosib | 99.9 KB | 1/63 | 1/63 | 0.9724 | 87.9 (84.8-89.9) |
| trees-t100b (needs `pi.json`, 333 KB) | 432.6 KB | 0/63 | 0/63 | 0.9759 | 91.3 |
| trees-s50nopi | 49.9 KB | 1/63 | 1/63 | 0.9676 | 91.8 |
| trees-s25nopi | 24.8 KB | 1/63 | not run | 0.9599 | 88.3 |

- **s100pc** reads only fields core's `PiiCandidate` carries today (`core/src/ports.ts`), has no name-prior table, and
  is the whole thing that ships besides the feature code. One limit: its neighbour columns assume the detector knows
  which of the neighbour texts came before the candidate's node; `PiiCandidate.neighbours` is one list, so a port
  must either derive that at a screen's first and last nodes or core must say it.
- **s100core** is not what its name suggested: it still uses a hashed bag of the whole screen's words and hint words,
  which `PiiCandidate` does not carry. s100pc is the variant without them.
- Word-names leaked on realdev: 0/7 in every tree row. realdev has 63 values in the primary view, so 0 against 2 is
  two values, with the threshold picked on realdev itself.
- devpairs-v2 node pairs: 97.7 [97.0, 98.3] for every tree row, the same as D1. The set is saturated and separates
  nothing here.
- **devhard moves by up to 8 points between seeds of one recipe.** Its 20 copies per layout mean one chrome word
  decides the threshold. Read gaps under 8 points as noise; the gap to D1's 73.0 is larger on every seed.

### Recall at 0.1% false positives (north star)

Held-out families, threshold set on the held-out harmless words themselves (`recall.py`: what the ranking can do):

| system | AUC | recall at 0.1% FPR | at 0.5% | at 1% |
|---|---|---|---|---|
| D1 held-out reference | 0.9571 | 8.3 | 18.2 | 26.1 |
| s100pc seeds 0 / 1 / 2 | 0.9685 / 0.9652 / 0.9680 | 11.0 / 6.8 / 5.8 | 30.3 / 26.6 / 32.6 | 43.3 / 40.0 / 44.5 |
| s100core | 0.9682 | 10.3 | 30.1 | 42.4 |
| s100nopi | 0.9738 | 14.5 | 35.2 | 49.3 |
| t100b | 0.9759 | 10.8 | 33.4 | 48.1 |

**At 0.1% FPR on unseen families nothing is good**, and s100pc is not better than D1 there. It is better from 0.5%
up. A threshold carried over from seen families does not hold 0.1% on unseen ones: the trees land at 2.4-3.6% FPR.

### Leave-one-app-out on the apps' generated families

Each cell: AUC (recall / FPR %) on the left-out `oh_*` family's dev rows, at the threshold giving 0.1% FPR on the
families the model saw.

| config | no-store | no-settings | no-files | no-contacts |
|---|---|---|---|---|
| s100pc | 0.9917 (72.1 / 0.58) | 0.9886 (40.2 / 0.04) | 0.9917 (30.3 / 0.15) | 0.9897 (66.8 / 0.83) |
| s100nopi | 0.9951 (82.8 / 0.65) | 0.9896 (44.0 / 0.08) | 0.9907 (42.5 / 0.19) | 0.9940 (77.1 / 0.61) |
| s100nosib | 0.9951 (84.1 / 0.71) | 0.9898 (45.2 / 0.00) | 0.9885 (41.3 / 0.23) | 0.9945 (79.5 / 0.68) |
| t100b | 0.9966 (85.9 / 0.63) | 0.9895 (43.6 / 0.09) | 0.9906 (41.0 / 0.22) | 0.9928 (72.5 / 0.74) |

### Time and size

Single thread on dev1 (desktop in use), `predict.ts` over the bundle's 2509 held-out screens, features and trees
together: **median 1.15 ms per screen**, p90 2.0 (s100pc). The leaderboard's D1 time is 10.8 ms from `time_onnx.py`,
which times the model without its encoder, so the two are not measured the same way. This is TypeScript in Node, not
ArkTS on the phone.

Size is the `.bfgb` file: whole trees, 6 bytes per split plus 2 per category, 4 per leaf (float16). The reader in
`model.ts` gives the same scores as LightGBM to within 2e-4; `predict.ts --check` against the Python path on the same
screens: 7.5e-5.

## B3: does a word repeat in its slot of the sibling rows?

`siblings.ts`: the same (role, ordinal) path under sibling rows, or on a flat screen the same column and height; 15
columns (does the word repeat, at the same token position, how many distinct texts, masked share, ...).

Alone, no model (`b3.py`, "repeated in at least half the rows" = chrome):

| split | rows needed | candidates covered | AUC (varies = personal) | harmless called chrome | values called chrome |
|---|---|---|---|---|---|
| dev (generated) | 1 peer | 470,732 / 591,967 | 0.595 | 10.4% | 0.7% |
| dev | 2 peers | 378,551 / 591,967 | 0.606 | 10.5% | 0.7% |
| devpairs | 2 peers | 2,895 / 7,902 | 0.732 | 48.3% | 1.7% |
| realdev | 2 peers | 132 / 527 | no value among them | 3.0% | - |

Trees on the sibling columns only (`sibonly`): dev AUC 0.761, devpairs node 56.3, realdev nothing at the budget.

**Verdict: B3 does not win. No core change for it.** With against without, 100 KB, no prior: held-out AUC 0.9738
(three seeds 0.9715-0.9738) vs 0.9724 (one seed); devhard mean over three seeds 87.4 vs 87.5; leave-one-app-out
synthetic recall is lower with it in three of four apps and 1.2 points higher in one. It is a precise but
narrow signal: a repeated word is almost always chrome (1.3% personal on dev), but on realdev's real screens it
applies to 3% of the harmless words, and the other columns already know what it knows.

## Ablations (400 trees, 31 leaves, about 800 KB, seed 0)

| config | what is left out | held-out 5 AUC (shared set) | devhard |
|---|---|---|---|
| full | - | 0.9743 | - |
| nosib | sibling columns | 0.9734 | - |
| noword | the candidate's word identity | 0.9748 | - |
| nopi | every name-prior column | 0.9741 | - |
| nobags | hashed bags | 0.9756 | - |
| d1view | tree, geometry, sibling, same-string, screen, hint columns | 0.9733 | - |
| vocab | (2047 category bins instead of 255) | 0.9747 | - |

All within 0.0023 of each other: no single feature group carries the held-out result. On held-out families 100 KB
(t100b 0.9759) loses nothing against 800 KB (0.9743). On in-distribution dev it does: recall at 0.1% FPR 93.3 against
95.8, and 96.6 for 1500 trees (4.9 MB).

Gain share in s100pc: the tokens around the candidate 33%, the candidate itself 25% (its word identity 13%, its
shape 9%), the neighbour nodes 14%, the screen title 10%, node counts 10% (`metrics.json`, `importance_groups`).

## Is devhard's gain memorised values?

No. `devhard_seen.py` splits devhard's NAME and ORG spans by whether the exact value is labelled anywhere in the
training screens: only 10 of 600 are. On the 590 that are not, s100pc catches 89.7% and the D1 held-out reference
18.3% (each at its own devhard threshold). The training data does share single words with devhard's values: the
`testset:overlap --dir devhard` gate flags 99 of 145 train chunks, because the generator and devhard both build names
from common words. devhard is not one of the three gates, and the other bets' data was not checked either.

## Trees or data?

`ctrl_d1.sh` trained D1 (same recipe, seed 2, one run per variant) on exactly the rows the trees see: same screens, same
negative sampling, ho5 without the five held-out families, all with every family. Scored with `ml/bakeoff/score.sh` at
the pin f1b50e2, budget 105. One seed of D1 against three of the trees, so differences under about a point of AUC are
noise.

| system | held-out AUC (pooled) | recall at 0.1% / 0.5% / 1% FPR | devhard recall, excl. clock times | realdev leaked, excl. clock times |
|---|---|---|---|---|
| D1 reference (data-v13) | 0.9571 | 8.3 / 18.2 / 26.1 | 73.0 | 2/63 |
| D1 control (tree rows) | 0.9604 | 5.3 / 23.7 / 35.5 | 72.5 | 1/63 |
| s100pc (trees), seed 0 | 0.9685 | 11.0 / 30.3 / 43.3 | 87.2 | 0/63 |

Training D1 on the trees' rows moves it by +0.003 AUC and -0.5 devhard points, so the data is not what separates the
two. On the same rows the trees are ahead by +0.008 AUC, +15 devhard points and about 7 points of recall at 1% FPR on
the held-out families. The gap to D1 is the model, not the data. At 0.1% FPR on unseen families the control is below
the old reference and the trees are 3 points above it, which one seed cannot separate. The trees' devhard figure
varies by up to 8 points across seeds (87.2 / 92.1 / 91.5), so "ahead by 15" is firm against D1 but not a ranking of
tree seeds.

## Seeds of s100pc

Same data and parameters, only `--seed` changes. Pin f1b50e2, budget 105, scored by `score.sh`.

| seed | realdev leaked, excl. clock times | realdev leaked, all types | held-out AUC | devhard recall % |
|---|---|---|---|---|
| 0 (registered) | 0/63 | 0/76 | 0.9685 | 87.2 |
| 1 | 0/63 | 0/76 | 0.9652 | 92.1 |
| 2 | 0/63 | 0/76 | 0.9680 | 91.5 |

Realdev is 0/63 on all three seeds, so unlike E9 it does not rest on one lucky seed. Three seeds is still a small
sample, and the budget here is the pin's (105 harmless words, which is floor+17 at that commit). At the freeze commit
the floor is lower (the dry run leaked 2/63 at the floor budget and 0/63 at floor+17), so the freeze numbers in
`PREREG.md` are the ones that count. The registered model stays seed 0.

## Recipe

Screens (`data.sh screens`): `gen.py`, 300k train steps in 32 shards (seeds 101-132) and 30k dev steps in 8 shards
(seeds 201-208, `--allow-unseen`), split seed 1234; `lookup.py --rate 0.3` flat variants (seed = shard); overlap
filter and the three gates (testset, pairs, realdev): 145 files each, 0 failing, 0 screens dropped. `ml/`, `eval/` at
`65e6dcb` (all families, #298, #299), `core/` at the lane's pin `f1b50e2`.

Features (`data.sh features`): train negatives kept at 0.6 (seed = shard): 3,878,281 train candidates, 591,967 dev;
the 26 value-free stock screens of train-real, 419 candidates, repeated 30 times in training. Int16 matrix, 550
columns. SHA256 `train.x.bin` b26cf3bbc1ddf979..., `dev.x.bin` 2618c5c3fda1cf2b... (full list in `<data>/SHA256SUMS`).
Name prior: `gpu:/workspace/shared/prior/pi.json` (r3-prior; derived from CC BY-SA data, not committed). A model
without the prior still needs no file; the extractor reads it only for the dropped columns.

```
# on the pod, a copy of the repo in /root/tpl-comms/repo (core from f1b50e2, ml/ and eval/ from main)
uv venv /root/tpl-comms/venv && uv pip install --python /root/tpl-comms/venv/bin/python -r ml/bakeoff/trees/requirements.txt
ml/bakeoff/trees/data.sh screens  /root/tpl-comms/data
ml/bakeoff/trees/data.sh features /root/tpl-comms/data
cd ml/bakeoff/trees
PC="tree_,geo_,sib_,same_,screen_,hint_,bag_screen,bag_label,cand_pi,node_other_pi,*_pi,*_dy,*_same_parent,*b2_role,*b1_role,*a1_role,*a2_role,*b2_clickable,*b1_clickable,*a1_clickable,*a2_clickable"
B="--leaves 15 --rounds 900 --lr 0.2 --max-cat 4 --max-kb 100"           # s100*
python gbdt.py --data /root/tpl-comms/data --run <runs>/s100pc-all   $B --drop "$PC" --seed 0
python gbdt.py ... --run <runs>/s100pc-held5 ... --holdout-family comms,media,orders,travel,wallet
python gbdt.py ... --run <runs>/s100pc-no-files ... --holdout-family oh_files --holdout-app com.ohos.filemanager
../trees/preds.sh <runs> s100pc <preds>                                  # bundle predictions, product path
# on dev1
ml/bakeoff/trees/row.sh <preds>/s100pc trees-s100pc 105 <runs>/s100pc-all/model.bfgb
```
`s100nopi` drops `cand_pi,node_other_pi,*_pi`; `s100nosib` adds `sib_`; `t100b` drops nothing; `s50nopi`/`s25nopi`
use `--max-kb 50`/`25`. Ablations: `--leaves 31 --rounds 400 --drop <columns>`. LightGBM 4.7.0, `deterministic=True`.

Training takes 3-6 minutes per run on 24 threads and about 15 GB of memory. The pod's container limit (143 GB) is
shared: eight runs at once hit it and the kernel killed one of them.

Tests (not part of `make ci`):
```
ml/model/js/node_modules/.bin/tsx --test ml/bakeoff/trees/trees.test.ts      # 5 passed
cd ml/bakeoff/trees && python -m pytest -q test_gbdt.py                      # 5 passed (pod venv)
```

## Pre-registered model, as frozen

`s100pc`, seed 0, rebuilt at the floor freeze F `5fd5a8476e76f70a8775f3eb2869878ca70e232f`: `model.bfgb` sha256
`513f97e553101de0ea22a2d4ef55a150b5c1674fe90d3bd14ab55ab1f425aff8` (99,806 B). Thresholds set on realdev at F, full
precision: floor budget (51/571) `0.8829465312219478` (primary), floor + 17 (68) `0.04800339247267528`. Recipe and
hashes: `PREREG.md`.

## Frozen sets (scored once by masker at F 5fd5a84, eval/gates/small-models.md)

2026-11-29, scored by masker with `gate.sh` and the scorer at F; the numbers are copied from that record. The floor at F
leaks 11/160 excl. clock times (30/179 all types), 6/26 common-word names, 57/584 harmless hidden.

| Model | Threshold | Leaked, excl. clock times | All types | Free-text | Common-word names | Harmless hidden |
|---|---|---|---|---|---|---|
| floor | - | 11/160 | 30/179 | 11/79 | 6/26 | 57/584 |
| **floor + trees** | **0.8829465312219478 (primary)** | **9/160** | 28/179 | 9/79 | 4/26 | 57/584 |
| floor + trees | 0.04800339247267528 | 4/160 | 23/179 | 4/79 | 1/26 | 95/584 |

Matched on the frozen set itself (descriptive; the thresholds above come from realdev):

| Model | matched at 57 (floor) | matched at 74 (floor + 17) |
|---|---|---|
| floor + trees | 8/160 (t = 0.8061277525550362) | 5/160 (t = 0.14812968071844676) |

A realdev budget does not carry over to the frozen set: the floor + 17 threshold hides 95 harmless words there.

Non-clock leaks at the primary threshold: NAME Will Young, Mark Rich, May Green, Mrs Price; SENSITIVE "HIV test",
"couples therapy", "parole officer"; ID "AB 12 34 56 C"; the Mannerheimintie address.

Pairs set (pairwise accuracy is order-only; the model alone and floor + model at the primary threshold):

| Model | all | node (545) | word (105) | L | R | S | unseen |
|---|---|---|---|---|---|---|---|
| floor | 54.2 [53.2, 55.2] | 52.0 [51.3, 52.8] | 65.2 [61.0, 70.0] | 55.2 | 50.0 | 50.0 | 50.0 |
| trees alone | 56.8 [55.4, 58.2] | 56.4 [54.9, 57.9] | 58.6 [55.2, 62.4] | 57.1 | 58.1 | 52.4 | 50.0 |
| floor + trees | 66.0 [64.0, 67.9] | 65.2 [63.2, 67.2] | 70.0 [65.2, 74.8] | 65.7 | 70.0 | 56.4 | 53.2 |

The model sees only core's candidates, the words the floor leaves readable; a pair where neither member has a candidate
ties at 0.5. Masker's prediction hashes: testset `b61ab8e37faed4b2d82fe9a2fb4cfc19b72e19c27c73572aab5875ae8eb129fa`,
pairs `9d0ee7e6916fce4561da95071a792322c8959966ee7282519bc1696a0786f0a8`.

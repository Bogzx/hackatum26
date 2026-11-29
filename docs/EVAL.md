# Evaluation: how well House Rules masks a screen, and how to check it

House Rules is the on-device layer that strips personal data from what an AI agent sees. This page covers the offline
evaluation of its masking: given a phone screen, which private values does it
hide and which harmless words does it hide by mistake. Every number here comes from files in this repository and
one command each. The live agent runs (task success, and what reached the cloud with Blindfold on and off) are a
separate evaluation in [`eval/RESULTS.md`](../eval/RESULTS.md).

Two frozen sets are used:

- **The test set** (`eval/testset/`): 308 text nodes from 55 real Oniro screens with 179 private values, labelled
  per text by the masker agent, an AI coding agent that also wrote the rules being scored, with no person checking the
  labels. It measures how many values leak and how much harmless text is hidden.
- **The pairs set** (`eval/pairs/`): 650 pairs of one string that is private on one screen and harmless on another.
  It measures whether a detector uses the screen around a string, not just the string itself.

All values in both sets are synthetic. None names a real person, account or business.

## What is measured, and why

**Values leaked.** A private value leaks when any of its letters or digits stays visible after masking. One
visible character is enough, because a partly masked IBAN or name can still identify someone. We report three
counts:

- all 179 values;
- the 79 free-text values (names, organisations, IDs, addresses, secrets, sensitive phrases), which no pattern rule
  can find on its own. This is the only fair subset for a detector that does not look for numbers;
- the 26 names made of ordinary words ("Bill Mark", "Rose Hall"), the hardest case for a masker that lets common
  words through.

**Harmless words hidden.** Every word on the screen that is not part of a private value counts as harmless (584 of
them). A word counts as hidden if any character of it is masked. Hiding too much breaks the agent: it can no
longer read button labels, settings or the task it was given.

**Matched over-masking.** A detector can always leak less by hiding more. To compare systems fairly we pick, for
each one, the lowest threshold at which it hides no more harmless words than today's rules do, and report its
leaks there. "Floor + model" means the product setting: the rules run first, and the model can only add masking on
top.

**Pairwise accuracy (pairs set).** Each pair has one string S. On screen A, S is private (a contact, a payment
counterparty, the subject of a note); on screen B, S is harmless (a button, a theme, an app name, a list of
invented names). A pair counts as right when the detector gives S a higher score on A than on B, and a tie counts
as half. In a **node pair** the scored text is exactly S on both screens, so a system that reads only the text
gets the same input twice and scores exactly 50% by construction. Anything above 50% comes from the screen around
the string. Results are split by what decides the pair: **L** a field label next to it, **R** its row or
neighbouring texts, **S** only the wider screen (the title, nodes further away). A **word pair** has S inside a
longer text on the private side ("Transfer, Penny Gold"), so text alone can separate those pairs.

## How the sets were built and frozen

| | Test set | Pairs set |
|---|---|---|
| Directory | `eval/testset/` | `eval/pairs/` |
| Size | 308 nodes, 55 screens, 10 apps, 179 private values, 584 harmless words | 650 pairs (1300 nodes): 545 node pairs, 105 word pairs; node pairs L 210, R 210, S 125; 125 in the unseen-name split |
| Screens | real emulator dumps of our two fixture apps and eight stock Oniro apps | the same dumps, with a value written into one real node |
| Labels | per text by the masker agent (an AI coding agent that also wrote the rules being scored), against written rules; no person checked them | by construction from the slot the value was put in |
| Method | [`eval/testset/METHOD.md`](../eval/testset/METHOD.md), [`README.md`](../eval/testset/README.md) | [`eval/pairs/README.md`](../eval/pairs/README.md) |
| Frozen | 2026-11-28, PR #123 | 2026-11-28, PR #155 |
| `nodes.jsonl` sha256 | `56c5c57f1520ff050d7540a90e18c323b3d106b73e394e29282940778ebdec6c` | `da2d13f518874b3488a89f8fabafcc893eed27fd07ad5f1c3689605da6ebf912` |

Both sets were frozen before any model was trained or tuned on them. A test checks that the files match their
builder and the sha256 above (`eval/test/testset.test.ts`, `eval/test/pairs.test.ts`). A later change to the
masker's word list cannot change a frozen file (`eval/test/frozen-flags.test.ts`).

**Disjointness.** No value of either set may appear in any training data, generator list or prompt. The check:

```bash
cd eval
npm run testset:overlap -- <training file>...
npm run pairs:overlap -- <training file>...
```

Each command lists the identifying values a file holds and exits 1 if there is any. Matching ignores case and the
separators inside numbers. Single common words such as "Hope" are not checked, because any text holds them. The
match is a substring match, so hits need a look by hand ("Rosa" also matches "Rosario").

## Reproducing the numbers

From a clean clone, with Node 24:

```bash
cd eval && npm ci

# Today's rules (the floor) on the test set, with the free-text column:
npm run testset:score -- --types free-text

# The floor on the pairs set:
npm run pairs:score

# Any system, from its prediction files (format below):
npm run testset:board -- <dir of prediction files> --types free-text --thresholds-json thresholds.json
npm run pairs:score -- --dir <dir of prediction files on eval/pairs>
npm run pairs:score -- --pred <name>=<file> --threshold <name>=<t>
```

`testset:board` prints the full table: every system alone and as floor + model, at threshold 0.5 and at matched
over-masking. `--thresholds-json` writes each chosen threshold at full precision, so the same operating point can
be used on another set. `pairs:score` prints pairwise accuracy with a 95% bootstrap interval over pairs (1000
resamples, fixed seed), and accuracy at the system's own threshold. The floor rows need nothing but the clone.
Scoring makes no model calls, needs no GPU and no network.

**Prediction files.** One JSON line per scored node, `{"id": "<screen>:<node>", "spans": [{"start", "end",
"score"}]}`, with offsets in Unicode code points, plus an optional `<name>.meta.json` with `"size"` (and
`"threshold"` for the pairs scorer). The baseline files were produced by `ml/baselines` (`ml/README.md` has the
environment and the commands: `python -m baselines.run --system <key> --context <span|screen|label> --testset
<eval/testset or eval/pairs> --out <dir>`). They need a GPU to regenerate (we used one RTX 4090). Producing them
and scoring them are separate steps on purpose: the scorer is the same TypeScript code for every system.

## Results on main

The floor is the rules-only masker. All rows below were re-scored at the feature freeze, commit `5fd5a84`
(2026-11-29 00:15 EET, log `.agents/reports/final-rescore-5fd5a84.log`); `core/src` and `eval/src` are unchanged since.
The baseline prediction files are the ones from `ml/baselines/preds/` (#305), each system run once on each frozen set
at about 12:00-15:30 EET on 2026-11-28 and re-scored as they are. R0's prediction files were regenerated from the code
(`ml/model/js/src/r0-cli.ts`, names from `ml/model/py/name_list.py` with Faker 40.63.0, 9405 names after `d22eeeb`).
R1b was re-encoded at `5fd5a84` (504 test-set candidates) and scored with `--candidates`.

Clock times: since #337 the floor keeps clock times readable, so "all types" counts them as leaks (19 values on the
test set). "Excl. clock times" cuts each date value's clock times out and leaves 160 values; it is the view the model
bars use. A baseline that hides clock times scores better on "all types" for that reason only.

### The shipped model: floor + E9 through the exported `pii.ms`

E9 (2 layers, 32 wide, 4-bit weights, 1.18 MB `pii.ms`) was a paper row (`eval/gates/small-models.md`) with the
threshold 0.9951185266429342, fixed on realdev before the frozen set was scored. It ships at the owner's request
(2026-11-29 07:15), not through Gate 2. Scored at `5fd5a84` through the exported `.ms` (MindSpore Lite 2.3.1 on the
host), with core's encoder and `--candidates`:

| Set | System | Excl. clock times | All types | Free-text | Common-word names | Harmless hidden |
|---|---|---|---|---|---|---|
| frozen | floor | 11/160 | 30/179 | 11/79 | 6/26 | 57/584 |
| frozen | floor + E9 | 8/160 | 27/179 | 8/79 | 4/26 | 58/584 |
| realdev | floor | 3/63 | 21/76 | 3/40 | 2/7 | 51/571 |
| realdev | floor + E9 | 3/63 | 21/76 | 3/40 | 2/7 | 51/571 |

The `.ms` gives the same frozen verdicts as the model's own runner on all 504 candidates; on realdev one candidate
("Dawn Rivers") flips (score 0.99511874 against threshold 0.99511853, float rounding), and the floor already hides it,
so the counts do not change. The gain is 3 values of 160, from labels written by an AI agent that no person checked.
What it still misses on the frozen set: Will Young, Mark Rich, May Green, Mrs Price, "HIV test", "couples therapy",
"parole officer" and "AB 12 34 56 C". On the emulator the model loads in 5 ms and a screen takes a median of 75 ms
(max 89), about 2.8 ms per candidate, while the scripted goldens run. The phone's scores equal the exported `.ms` on
86 of 86 candidates, including the 24 nearest the threshold (largest difference 9.5e-5). One realdev candidate sits
2.8e-8 from the threshold: the phone and the `.ms` hide it, the ONNX file does not. Goldens 1, 3, 7 and 9 pass
scripted with the model, 0 private values in the recordings.

### The floor over time (test set)

| Commit | Change | Values leaked | Harmless words hidden |
|---|---|---|---|
| at the freeze | | 22/179 | 81/584 |
| `286feb8` | names made of common words in running text are masked, and stay masked | 12/179 | 87/584 |
| `505dd1b` | task words, small task numbers and keypad keys stay readable | 12/179 | 79/584 |
| `a6ca133` | small numbers on screen stay readable where they are a quantity, badge or count | 12/179 | 78/584 |
| `d18b98f` | later word-list and rule changes, such as app labels and stock screen words, keep more of the screen readable | 12/179 | 59/584 |
| `5fd5a84` (freeze) | clock times stay readable (#337), later rule changes (#361) | 30/179 = 11/160 excl. clock times | 57/584 (9.8%) |

The freeze's 30 leaks are 19 clock-time-only dates and 11 other values, all free text: 6 names (Will Young, Grace Field,
Mark Rich, May Green, Sunny Day, Mrs Price), 3 sensitive phrases, 1 ID and 1 address.

### Test set, floor + model at matched over-masking (at most 57 harmless words hidden)

| System | Size | Values leaked (179) | Excl. clock times (160) | Free-text leaked (79) | Common-word names leaked (26) |
|---|---|---|---|---|---|
| floor (rules only) | rules | 30 | 11 | 11 | 6 |
| floor + GLiNER2, label context | 1.23 GB | 24 | 5 | 5 | 2 |
| floor + GLiNER-PII large, label context | 1.76 GB | 26 | 7 | 7 | 3 |
| floor + GLiNER-PII large, span alone | 1.76 GB | 26 | 7 | 7 | 3 |
| floor + GLiNER2, whole screen | 1.23 GB | 26 | 7 | 7 | 5 |
| floor + GLiNER-PII large, whole screen | 1.76 GB | 28 | 9 | 9 | 5 |
| floor + GLiNER-PII edge, label context | 180.7 MB | 29 | 10 | 10 | 5 |
| floor + GLiNER2, span alone | 1.23 GB | 29 | 10 | 10 | 6 |
| floor + newmean-pii large, span alone | 20.7 MB | 29 | 10 | 10 | 6 |
| floor + R0, R1b (the trained 7.4 MB model, see below), Qwen3-8B judge (any context) | 0-16.38 GB | 30 | 11 | 11 | 6 |
| floor + Presidio, spaCy, PrivacyGuard, DistilBERT-NER, GLiNER-PII edge (span, screen), newmean-pii nano (span, screen), newmean-pii large (screen) | 0.3-501 MB | 30 | 11 | 11 | 6 |

At matched over-masking a system only gets credit for what it catches without hiding more than the rules do.
Several strong detectors add nothing there, because their confident spans are on harmless words too. R0 and R1b hit
nothing they are allowed to keep at this budget, so they tie the floor. With a fixed threshold of 0.5 instead, floor +
Qwen3-8B judge (whole screen) leaks 13 of 179 (0 of 160 excl. clock times) but hides 221 of 584 harmless words (3.88
times the floor's 57), and floor + GLiNER2 (span) leaks 22 (3 of 160) for 81 hidden. Run `testset:board` for every row
and both operating points.

### Test set, at R0's operating point (at most 83 harmless words hidden)

R0 gives every hit a score of 1.0, so it has one operating point: floor + R0 leaks 24 of 179 (5 of 160 excl. clock
times, 0 of 26 common-word names) and hides 83 of 584 harmless words, 26 more than the floor. At the floor's budget
(57) it has to drop all of its own hits, which is why it ties the floor in the table above. Compared at its own budget
(`npm run testset:board -- <dir> --budget 83`; this table was run on `5fd5a84`'s code, which is still `main`'s):

| System | Size | Values leaked (179) | Excl. clock times (160) | Common-word names leaked (26) | Harmless hidden |
|---|---|---|---|---|---|
| floor + R0 | rules | 24 | 5 | 0 | 83 |
| floor + GLiNER-PII large, whole screen | 1.76 GB | 22 | 3 | 0 | 83 |
| floor + GLiNER-PII large, span alone | 1.76 GB | 22 | 3 | 0 | 83 |
| floor + GLiNER2, label context | 1.23 GB | 20 | 3 | 1 | 83 |
| floor + GLiNER2, whole screen | 1.23 GB | 22 | 3 | 1 | 83 |
| floor + GLiNER2, span alone | 1.23 GB | 22 | 3 | 1 | 83 |
| floor + R1b (trained model) | 7.4 MB | 25 | 6 | 4 | 83 |

### Pairs set, pairwise accuracy (system alone)

Node pairs with the 95% interval; L, R, S and unseen are node pairs only.

| System | Size | Node pairs (545) | L (210) | R (210) | S (125) | Unseen (125) | Word pairs (105) |
|---|---|---|---|---|---|---|---|
| Qwen3-8B judge, whole screen | 16.38 GB | 94.1 [92.3, 96.0] | 93.3 | 99.5 | 86.4 | 92.8 | 88.6 |
| newmean-pii nano, whole screen | 2.6 MB | 84.2 [81.3, 87.3] | 81.9 | 99.0 | 63.2 | 83.2 | 4.8 |
| Qwen3-8B judge, label + neighbours | 16.38 GB | 84.1 [81.4, 86.6] | 84.3 | 100.0 | 57.2 | 85.2 | 84.8 |
| newmean-pii large, whole screen | 20.7 MB | 78.7 [75.4, 82.2] | 95.7 | 97.6 | 18.4 | 74.4 | 83.8 |
| GLiNER-PII large, whole screen | 1.76 GB | 71.7 [68.2, 75.2] | 79.0 | 79.5 | 46.0 | 73.2 | 79.5 |
| GLiNER2, whole screen | 1.23 GB | 65.3 [61.5, 69.1] | 73.1 | 68.8 | 46.4 | 69.2 | 29.5 |
| DistilBERT-NER, whole screen | 260.8 MB | 60.5 [57.6, 63.6] | 51.0 | 76.7 | 49.2 | 56.4 | 66.2 |
| Presidio, whole screen | 445.1 MB | 56.0 [54.3, 57.5] | 54.5 | 60.5 | 50.8 | 54.8 | 55.7 |
| PrivacyGuard, whole screen | 0.3 MB | 52.5 [51.7, 53.5] | 56.9 | 49.5 | 50.0 | 50.0 | 50.0 |
| R0 (hand rules), alone or on the floor | rules | 51.6 [50.9, 52.3] | 53.3 | 50.7 | 50.0 | 50.0 | 50.5 |
| floor (rules only) | rules | 52.0 [51.3, 52.8] | 55.2 | 50.0 | 50.0 | 50.0 | 65.2 |
| GLiNER, GLiNER2, newmean, PrivacyGuard: span alone | | 50.0 [50.0, 50.0] | 50.0 | 50.0 | 50.0 | 50.0 | 30.5-85.7 |
| R1b, the trained on-device model | 7.4 MB | 55.3 [53.8, 56.8] | 54.8 | 57.6 | 52.4 | 50.0 | 54.8 |

The text-only rows land at exactly 50.0 on node pairs, as the design says they must; that is a check that the set
is built right. The Qwen3-8B judge row is the reference for the claim we test, fixed before any result: a small
on-device model comes "close" if its node-pair accuracy is within 5 points of that row, with overlapping 95%
intervals, mean of 3 seeds. A judge run labelled "span" carried the app's bundle name in its prompt, so it was not
text-only (65.4 on node pairs) and is left out of the table above.

## The bar for the trained on-device model (22:00 go/no-go)

Fixed on 2026-11-28 at 15:15 EET, before the model's scored run, from the numbers above (main `a6ca133`). The model
is scored once, the way the phone runs it: core's candidates and encoder, the exported ONNX file, then this
scorer (`scripts/ml/score-frozen.sh MODEL.onnx <name>` for the test set). If the floor moves before 22:00, the
floor rows are re-measured on the scored commit and the comparisons below use those numbers.

The floor has moved since: at the freeze (`5fd5a84`) it leaks 30 of 179 (11 of 160 excl. clock times) and hides 57 of
584. At that budget floor + R0 is still the floor; at its own budget (83) floor + R0 leaks 5 of 160 and 0 of 26
common-word names, and five baselines reach 3 of 160 there. The best baseline at 57 leaks 5 of 160 (GLiNER2, label
context). The checks below keep their wording and numbers from 15:15; a scored run reads 78 and 104 as the floor's
and R0's budgets on its own commit. The one scored run of the trained model, R1b (threshold 0.6233, fixed before
scoring), read at `5fd5a84`: floor + R1b leaks 26 of 179 (7 of 160 excl. clock times, 5 of 26 names) and hides 78 of
584; at the floor's budget of 57 no R1b threshold beats the floor; pairs node accuracy 55.3 [53.8, 56.8].

The checks are the ones fixed before training (G2, G3 and G6 in the project's go/no-go table), applied to
the numbers of 15:15 (the floor then leaked 12 of 179 and 7 of 26 names; the freeze values are above). Test set,
floor + model:

1. **G2, at the floor's budget** (matched over-masking, at most 78 of 584 harmless words hidden): at most 11 of
   179 values leaked and at most 6 of 26 common-word names. These limits were set when the floor leaked 22 and
   13; the floor now leaks 12 and 7, so G2 asks for only one value fewer than the rules.
2. **G3, against floor + R0 at the same budget**: at least 3 fewer leaks than floor + R0. At 78 hidden, floor + R0
   is the floor (12), so the model must leak at most 9 of 179. For reference, the best baseline here leaks 6
   (GLiNER2, label context, 1.23 GB).
3. **Reported, not deciding: at R0's own budget** (`--budget 104`): floor + R0 leaks 5 of 179 and 0 of 26
   common-word names. Four baselines reach 3 of 179 there.

Pairs set, model alone, mean of 3 seeds:

4. **G6, "close" to the 8B judge** (informational, not a ship blocker): node-pair accuracy at least 89.1, that
   is within 5 points of the Qwen3-8B judge's 94.1 [92.3, 96.0], with overlapping 95% intervals.
5. **Above text-only:** node-pair accuracy above R0's 51.6 [50.9, 52.3], with its interval clear of 50.0.
6. **Against the small-model baseline:** newmean-pii nano (2.6 MB, whole screen) scores 84.2 [81.3, 87.3]. Report
   whether the model's interval lies above, overlaps or lies below it, and the L, R, S and word-pair columns next
   to it (newmean-nano gets 4.8 on word pairs and 63.2 on S).

A difference of one or two values on the test set is within noise (see Limits); the pairs set's intervals carry
their own uncertainty.

## Limits

- **Size.** The test set has 179 private values, and the counts that separate the top systems are small (6 vs 8
  leaks). One value more or less moves a row by 0.6 points. The pairs set's intervals show its uncertainty; the
  test set's counts have none attached.
- **Synthetic values on real screens.** The screens are real Oniro trees, but every private value was written by
  us. Real users' data is messier, and the screens come from 10 apps.
- **Languages.** The masker's common-word lists are English, German and Polish. Values are mostly in those
  languages; the pairs set's unseen split adds names that are ordinary words in Spanish, Finnish, Turkish,
  Japanese and Slavic languages. Other languages are untested.
- **Who labelled it.** The labels and the pairs' slots were written by the masker agent, an AI coding agent that also
  wrote the rules being scored, under written rules that anyone can contest in the READMEs. No person checked the
  labels and there is no agreement figure. The pairs' L/R/S ranges are a judgement per slot.
- **What a pairwise score does not show.** It is a ranking measure: it says whether a detector scores the private
  instance higher, not whether either one is masked. A system can rank every pair right and still mask nothing at
  its threshold. The "accuracy at threshold" column of `pairs:score` covers that: at threshold 0.5 no system gets
  more than half of the node pairs fully right so far (best 49.9%, newmean-pii large on the whole screen). The pairs set also has few harmless R slots and draws most S pairs from one note screen.
- **The floor is a moving target.** It is recomputed from the rules at each commit, so a floor row only means
  something next to its commit.
- **Model rows are one run each.** The baselines were run once per system on each frozen set, not tuned on them.
  Seeds and repeated runs apply to the trained model only.

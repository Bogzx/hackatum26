# Where every number comes from

A number may appear in `paper.typ` only if it has a row here. "In the paper" says whether the draft uses it yet.
Sources are files and commands in this repository.

Two marks say what a reader of a fresh clone cannot check:

- **run report**: the number comes from a worker's run log that is not in the repository. Before the paper is
  final it needs a committed result file or the exact command, or the number comes out. None of these numbers
  is in the paper's text today, except where the last column says so.
- **not from a clone**: the number was measured and can be re-checked on the team's machine, but its input (a
  recording, a model file, a prediction file) is not committed or released.

An independent audit re-ran or re-derived the rows of this file on main `e89b9a9` on 2026-11-28 (system
constants, parameter count, development-set counts, live-run counts: confirmed; frozen-set rows: transcription
checked against `docs/EVAL.md`, not re-scored). The floor moves with the rules, so every number that depends
on it names the commit it was measured at.

The rows from `ml/baselines/RESULTS.md` (tables 5 and 6, the judge per word) were added after that audit. The
writer checked them on 2026-11-28 at main `143017f` from the committed prediction files: `python -m
paper.word_auc` gives `ml/baselines/preds/tables/realdev-word-auc.md` byte for byte, and `npm run
realdev:score -- ... --budget 88` gives every "alone" row of `realdev-score-88.txt`; the "floor +" rows differ
there, as expected, because the floor at `143017f` hides 63 and not 88.

`python3 paper/repro/check.py` re-measures the rows a checkout can re-measure, at the current checkout. Rows
that name an older commit and have a newer row next to them are kept as the record of the result file they cite;
the checker skips them ("no check yet"). The checker never opens the frozen sets: those rows come from
`docs/EVAL.md`, `eval/testset/METHOD.md`, `eval/pairs/README.md` and `ml/baselines/RESULTS.md`, and only the
masker's owner re-scores them.

The last column names places in `paper.typ` by label (`tab-matched`, `app-write`, ...), because labels do not
move when the text is reordered. Table and section numbers inside row names, values and headings ("Table 8,
rows raw", "table 5, section 6.5") are those of the draft at `8475ea1`, before the appendix split;
`paper/repro/check.py` matches rows by those names, so they stay. Old number to label: table 1 `tab-sink`,
2 `tab-matched`, 3 `tab-r0`, 4 `tab-pairs`, 5 `tab-dev`, 6 `tab-word`, 7 `tab-model`, 8 `tab-infer`,
9 `tab-phone`; section 2.3 `write` and `app-write`, 6.4 `shortcuts`, 6.5 `where` and `app-dev`, 6.6 `unfact`
and `app-r1b`, 6.9 `infer` and `app-infer`, 7 `phone`. `short.typ` uses only numbers that are in `paper.typ`,
and names the row next to each.

## System constants (section 2)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Nodes read per screen, at most | 400 | `docs/ARCHITECTURE.md` "One step of the loop", step 1 | system |
| Step limit; invalid actions in a row that end a task | 30; 3 | `docs/ARCHITECTURE.md`, same section | system |
| Approval timeout | 120 s | `docs/ARCHITECTURE.md` "Sink policy" | write side |
| Label distance for the field kind | 120 px | `core/src/fieldkind.ts` `LABEL_RANGE` | write side |
| Sink verdicts per field kind and value type | table 1 | at `e89b9a9`: `core/src/sink.ts` `sinkVerdict`; `verdictFor` in `core/src/restore.ts` (the four rules that turn allow into ask: password origin, other app, image IBAN with a failed checksum, first app of an IBAN or card, `OWNER_FIRST_APP`). Main has since added owner details (`DETAIL`), which the paper does not describe | write side |
| Word list: the cut per language; name cut; place cut | the 5,000 most frequent words (EN, DE, PL) before filtering; 1,000 Wikidata humans; 50,000 inhabitants | `core/data/README.md`; `core/data/generate.py` `TOP_N`, `NAME_MIN`, `PLACE_MIN` | read side |
| Word list: what the phone ships (at `5fd5a84`) | English 7,646 (4,577 words + 3,069 inflections), German 4,677, Polish 4,866, interface words 444, words of the stock apps' strings 2,507 | the header comment of each `core/src/data/words_*.ts` at the floor freeze `5fd5a84`; `paper/repro/check.py` counts them. At `c5c711a` the interface list had 435 words and the other four counts were the same | read side |
| Stock apps whose interface words are on the list | 33 | `core/data/README.md` (`words_platform.ts`) | read side |
| Reviewer: candidates per screen, ids per candidate | 48; 64 | `core/src/pii-encode.ts` `MAX_CANDIDATES`; `ml/model/ENCODING.md` | read side |

## Model (sections 3 and 5)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Target for the factorized model | at most 0.26 MB (a tenth of the 2.6 MB of newmean-pii nano), 84% or more on node pairs (newmean-pii nano scores 84.2) | a design target fixed on 2026-11-28 before training, not a result; the two reference values are in `docs/EVAL.md` at `1ebd179` (measurements at core `a6ca133`) | abstract, model, `fig-model` (the hollow bar) |
| Unfactorized model: parameters; embedding share | 1,850,114 = embedding 8192 x 128 (1,048,576) + positions 64 x 128 (8,192) + 4 layers x 198,272 + head 258 | counted from `ml/model/py/train.py` `class D1` with `--layers 4 --width 128`, vocab 8192 (`ml/model/ENCODING.md`), feed-forward 4 x width | model ("1.85 million", "1.05 million") |
| Unfactorized model: file size | 7,439,536 bytes (1,850,114 x 4 = 7,400,456 bytes of weights) | `paper/data/e3-phone.md` row 1. **Not from a clone**: `pii.ms` is not committed and no release holds it; the audit found local copies of that size | model, `tab-model`, `tab-phone` |
| Unfactorized model drawn in the model figure: file size | 7.44 MB (`.ms`), run D1 R1c (v9) | `ml/bakeoff/LEADERBOARD.md` at main `7c6c5ef`, row "D1 R1c (v9)", column of file sizes; the figure reads it from `paper/data/model.csv` (`size_unfact`) | `fig-model` (the solid bar and the caption) |
| Factorized model: files and results | see "E6 file sizes" and "Factorized model on the frozen sets (E6)" below | `ml/model/E6.md`, `ml/model/e6/PREREG.md`, `eval/gates/e6.md` | `e6`, `model`, abstract |

## Frozen test set (`eval/testset/`, 308 nodes, 55 screens, 10 apps)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Private values / harmless words / common-word names | 179 / 584 / 26 | `eval/testset/METHOD.md` "The test set"; `docs/EVAL.md` table "How the sets were built" | intro, method |
| Scored nodes with / without a private value | 150 / 158 | `eval/testset/METHOD.md` "What is scored" | method |
| Who labelled the sets and wrote their values | one AI coding agent ("masker agent"), the same one that wrote the floor's rules: test set 308 nodes, development set 234 nodes, and the pairs set's 105 strings; no second annotator; names "written from memory of national name-frequency lists"; not from a template generator or a public data set. That covers the inserted values: a few values already typed into the source dumps by whoever made them were retained and labelled, and they are synthetic too. No person checked the labels | `eval/testset/METHOD.md` "Inserted values" (the retained dump values), "Labels" ("no person checked the labels, and there is no agreement figure") and "Limits"; `eval/src/testset/spec.ts` (retained values marked synthetic); `eval/realdev/README.md`; `eval/pairs/README.md` "Values" and "Freeze"; `eval/testset/README.md` "Disjointness" and "Freeze"; `eval/testset/nodes.jsonl` line 1 and `eval/realdev/nodes.jsonl` line 1 (field `labelled`) | method, `limits`, conclusion, `app-sets`, `app-results`, `app-infer`, `app-limits`, `short.typ` |
| Our own demo apps among the test set's 10 apps | 2 (a chat and a bank); the other 8 are stock apps | `eval/testset/METHOD.md` "Screens"; app ids in `eval/testset/nodes.jsonl` | method, `app-sets` |
| Values by kind | 54 names, 48 dates and times, 21 amounts, 17 phones, 9 IBANs, 6 organisations, 6 IDs, 5 addresses, 4 secrets, 4 sensitive phrases, 3 emails, 2 cards | `eval/testset/METHOD.md` "Labels" | method |
| Free-text values | 79 | `docs/EVAL.md` "What is measured" | method |
| `nodes.jsonl` sha256 | `56c5c57f...dec6c` | `docs/EVAL.md`; pinned in `eval/test/testset.test.ts` | no |
| Floor at the freeze of the set (`a7216d5`) | 22/179 leaked, 13/26 names, 81/584 hidden | `eval/testset/METHOD.md` "The floor"; the commit and a re-run are in `eval/gates/freeze-5fd5a84.md`, row "Floor at the freeze" | results (the floor) |
| Floor at the freeze commit `5fd5a84` | 30/179 leaked with clock times, 11/160 without the 19 values that are only a clock time (all 11 free text, 11/79), 6/26 names, 57/584 hidden (9.8%) | `eval/gates/freeze-5fd5a84.md`, row "Floor on b0e5e7b" (log lines 18-22). Earlier: 12/179, 7/26, 78/584 at `a6ca133` (`docs/EVAL.md` at `1ebd179`) | abstract, intro, results (the floor), conclusion, `short.typ` |
| Kinds of the floor's leaks at `5fd5a84` | 11 that are not a clock time: 6 names, 3 sensitive phrases, 1 ID, 1 address; plus 19 DATE values that are only a clock time | `eval/gates/freeze-5fd5a84.md`, row "Kinds of the floor's leaks"; the 6 names are the 6 of 26 common-word names of the row above | abstract, intro, method (the pairs set), results (the floor), conclusion |
| Floor + baselines at the floor's budget at `5fd5a84` (<= 57 hidden), leaks of 160 and names of 26 | best 5/160, 2/26 (GLiNER2, label context, 1.23 GB); GLiNER-PII large label 7, 3 and span 7, 3; GLiNER2 screen 7, 5; GLiNER-PII large screen 9, 5; GLiNER-PII edge label 10, 5; GLiNER2 span 10, 6; newmean-pii large span 10, 6; every other run, R0, R1b and the judge in all three contexts 11, 6 (the floor) | `eval/gates/freeze-5fd5a84.md`, row "Floor + baselines at the floor's budget (57)"; per row in `eval/gates/freeze-5fd5a84.log` lines 41-145, rows "floor + model", "matched" | `tab-matched` (every row copied from the log), results, conclusion, `short.typ` |
| Floor + baselines at <= 78 hidden at `5fd5a84` | best 3/160: GLiNER-PII large screen and span, GLiNER2 label, screen and span; R1b 6/160 | `eval/gates/freeze-5fd5a84.md`, row "Floor + baselines at <= 78". Earlier, at `a6ca133` where 78 was the floor's own budget: best 6/179 | results (what a detector adds) |
| Qwen3-8B judge with the whole screen at threshold 0.5, floor + model, at `5fd5a84` | 13/179 with clock times, 0/160 without; 221/584 hidden (221/57 = 3.88 times the floor; "3.9" in the text) | `eval/gates/freeze-5fd5a84.md`, row "Judge at 0.5". Earlier at `a6ca133`: 0/179, 237/584 | results (what a detector adds) |
| GLiNER2 (span) at threshold 0.5, floor + model, at `5fd5a84` | 22/179 with clock times, 3/160 without; 81/584 hidden | `eval/gates/freeze-5fd5a84.md`, row "GLiNER2 span at 0.5". Earlier at `a6ca133`: 3/179, 100/584 | results (what a detector adds) |
| Floor + Qwen3-8B judge at matched over-masking, any context, at `5fd5a84` | 11/160 (30/179), the same as the floor alone, at budget 57 | `eval/gates/freeze-5fd5a84.md`, row "Floor + judge matched" and its note (log lines 93, 97, 101) | abstract, results, conclusion, `short.typ` |
| Judge model size | 16.38 GB bf16; "8-billion-parameter" | `docs/EVAL.md` at `1ebd179` (measurements at core `a6ca133`) size column; the model's name (Qwen3-8B, `ml/README.md` "Systems"). The exact count 8.19 B is in a **run report** only and is not used | abstract, results (what a detector adds), `model` |
| Floor + GLiNER-PII large, whole screen, at `5fd5a84` | 9/160, 5/26 names at budget 57; the earlier table at `a6ca133` did not list this run | `eval/gates/freeze-5fd5a84.log` line 73 | `tab-matched` |
| Judge's matched threshold, floor + model | rounds to 1.000 in all three inputs, on the test set (budget 87, `0f7f713`) and on the development set (budget 88, `f1b50e2`) | `ml/baselines/RESULTS.md` sections 1 and 4, threshold columns | `where`, `app-dev` |
| Floor + R0 (hand rules) at `5fd5a84` | at its one operating point: 24/179 with clock times, 5/160 without, 0/26 names, 83/584 hidden; held to the floor's budget it is the floor | `eval/gates/freeze-5fd5a84.md`, row "Floor + R0" (log lines 38-39). Earlier at `a6ca133`: 5/179, 0/26, 104/584 | results (what a detector adds), `tab-r0` |
| Table 3 (`tab-r0`): floor + model at <= 104 hidden at `5fd5a84`, leaks of 160, names of 26, hidden | R0 5, 0, 83; GLiNER-PII large screen 3, 0, 83 and span 3, 0, 104; GLiNER2 screen 2, 1, 104 and span 2, 1, 104 | `eval/gates/freeze-5fd5a84.log`, board "at 104", lines 293, 297, 305, 309, 357 | `tab-r0` |
| Floor + R1b at `5fd5a84` | at 0.6233: 26/179 with clock times, 7/160 without, 5/26 names, 78/584 hidden; matched at 57 it is the floor; node pairs 55.3 [53.8, 56.8] alone | `eval/gates/freeze-5fd5a84.md`, paragraph "R1b's additional Round 13 summary" (log lines 30-31, 416-417) | `unfact`, `tab-matched` |
| Floor + R2 (the reviewer frozen for the product) at `5fd5a84`, manifest threshold 0.9980196952819824 | 11/160 without clock times (floor 11), 30/179 with them (floor 30), 6/26 names (floor 6), 58/584 hidden (floor 57, one over) | `eval/gates/gate2.md` "Frozen set at F", lines 49-50 | `unfact`, `limits`, `small`, `tab-small-frozen` |
| Floor + R2 matched at the floor's budget of 57 (t = 0.9992948770523071) | identical to the floor: the same 11 leaks of 160, 6/26 names | `eval/gates/gate2.md` line 51 | `tab-matched`, `tab-small-frozen`, `unfact`, abstract |
| R2 against its gate (Gate 2) | FAIL. Handover bar, fewer leaks than the floor at its own budget: tie. G3, at most 8 of 160 (floor + R0 at 57 is the floor's 11, minus 3): 11. R2 is not shipped as the trained detector. What ships next to the floor is E9 (rows "What ships" under Small reviewers) | `eval/gates/gate2.md` lines 3-5 and "The bar and each verdict", lines 88-90 | `unfact`, `limits`, `small` |
| R2: file size | 7,439,536 bytes (`pii.ms`), the same as the earlier unfactorized model's file; its ONNX file is 7,463,540 bytes | **Not from a clone**: `ls -l private/models/r2/` on the team's machine on 2026-11-29; the directory is gitignored. `eval/gates/gate2.md` line 20 gives the same bytes with the file's hash | `tab-matched`, `tab-small-frozen` |
| R2 alone on node pairs | 56.1 [54.5, 57.6], one seed | `eval/gates/gate2.md` "Pairs set at F", line 68 | `small-frozen`, `tab-small-frozen` |
| Derived: what R1b removes at `5fd5a84`, next to E6 at `a8fa3d9` | R1b: 11 - 7 = 4 leaks for 78 - 57 = 21 more hidden words; E6: 11 - 6 = 5 for 74 - 57 = 17. Same floor counts at both commits (11/160, 57/584); R1b encoded at `5fd5a84`, E6 at its own commit; budgets set differently | arithmetic on the row above and on "E6, frozen set: floor + E6, matched at budget 74" | `e6` |

## Pairs set (`eval/pairs/`, 650 pairs)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Pairs: all / node / word; node by range L / R / S; unseen | 650 / 545 / 105; 210 / 210 / 125; 125 | `eval/pairs/README.md` "Pairs per value" | intro (650, 545), method |
| Strings: all; two-word names / one-word names / businesses / unseen | 105; 30 / 30 / 20 / 25 | `eval/pairs/README.md` "Values" | method |
| Bootstrap | 1,000 resamples, fixed seed, 95% | `eval/pairs/README.md` "Scorer" | method |
| `nodes.jsonl` sha256 | `da2d13f5...bf912` | `docs/EVAL.md` | no |
| Text-only systems on node pairs | exactly 50.0 [50.0, 50.0] | `docs/EVAL.md` at `1ebd179` (measurements at core `a6ca133`) "Pairs set, pairwise accuracy" (GLiNER, GLiNER2, newmean, PrivacyGuard, span alone) | abstract, intro, `tab-pairs` |
| Qwen3-8B judge, whole screen, node pairs | 94.1 [92.3, 96.0]; L 93.3, R 99.5, S 86.4, unseen 92.8 | `docs/EVAL.md` at `1ebd179` (measurements at core `a6ca133`), same table; `npm run pairs:score -- --pred <name>=<file>` | abstract, `tab-pairs` |
| Every other row of table 4 (12 rows, 7 columns) | copied cell for cell | `docs/EVAL.md` at `1ebd179` (measurements at core `a6ca133`) "Pairs set, pairwise accuracy (system alone)" | `tab-pairs`, results (does a detector use the screen) |
| Floor on node pairs at `5fd5a84` | 52.0 [51.3, 52.8]; L 55.2, R 50.0, S 50.0, unseen 50.0; word pairs 65.2 | `eval/gates/freeze-5fd5a84.md`, row "Floor on node pairs"; `eval/gates/freeze-5fd5a84.log` line 375. Earlier at `a6ca133`: 49.8 [49.5, 50.0] | `tab-pairs`, `tab-model` |
| Pairs fully right at threshold 0.5, best system | 49.9% (newmean-pii large, whole screen) | `docs/EVAL.md` at `1ebd179` (measurements at core `a6ca133`) "Limits", "What a pairwise score does not show" | results (does a detector use the screen) |
| Systems in the comparison | 10 detectors | `ml/README.md` "Systems" (10 keys) | method |
| Runs in the comparison | 24 (10 systems x span / screen / label where the system takes context) | `ml/baselines/preds/README.md` (table of directories); the 24 files of `ml/baselines/preds/frozen/` | results (what a detector adds), `app-dev` |

## Development set (`eval/realdev/`)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Nodes / screens / apps / private values / harmless words | 234 / 33 / 13 / 76 / 571 | `eval/realdev/README.md`; `cd eval && npm run realdev:score` | method |
| Scored nodes with / without a private value | 56 / 178 | `eval/src/keys/RESULTS.md` (all 234 labels) | `shortcuts` |
| Development-set floor before clock times were readable (`c5c711a`) | 4/76 leaked, 3/7 common-word names, 63/571 harmless words hidden | ran `cd eval && npm ci && npm run realdev:score` on 2026-11-28 18:50 EET at `c5c711a` in the paper worktree. The same at `e89b9a9` (audit), `53e311a` and `3d751e5` (the two result files below, which record 4/76 and 63/571). Older floors hid more: 91/571 at `a927a06` (`eval/realdev/README.md`) | `shortcuts` |
| Floor on the development set at `5fd5a84` | 21/76 leaked, 2/7 common-word names, 51/571 harmless words hidden | ran `cd eval && npm run realdev:score -- --leaks` on 2026-11-29 at the floor freeze `5fd5a84`; `paper/repro/check.py` re-measures it. Clock times are readable since `82f3b4e` (pull request #337) and the set still labels them DATE: the leak list has 18 DATE values that hold a clock time (13 a time alone, 5 with a day and month, so 3/63 without the clock-only values) and 3 others (the names `Penny Lord` and `Sky Bishop`, the phrase `custody hearing`). Earlier, at `9c821a1` (same command, 2026-11-28 19:42 EET): 22/76, 3/7, 63/571, the 18 clock times and the 4 values that leaked before (3 names, 1 sensitive phrase); the paper cites that count for `9c821a1` | `shortcuts` |

## Development set: the baselines (table 5, section 6.5)

Scored with core at `f1b50e2`, where the floor leaks 4/76 and hides 88/571. This is not the floor of the row
above (63/571 at `c5c711a`); the two are never put in one row. Predictions on control-label nodes were removed
first (`python -m paper.drop_control`).

| Number | Value | Source | In the paper |
|---|---|---|---|
| Floor on the development set at `f1b50e2` | 4/76 leaked, 4/40 free text, 3/7 common-word names, 88/571 harmless words hidden | `ml/baselines/RESULTS.md` section 4; first row of `ml/baselines/preds/tables/realdev-score-88.txt` | `tab-dev`, `where`, `app-dev` |
| Control-label nodes on the development set | 180, of which 53 are scored; none holds a private value | `ml/baselines/RESULTS.md` section 4; `ml/baselines/preds/realdev/control-nodes.txt` | `where`, `app-dev` ("none of them holds a private value") |
| Floor + model at the floor's budget (88): leaked of 76, names of 7 | 14 named rows and one row for the other 11 runs, copied | `ml/baselines/RESULTS.md` section 4, column "floor+model at 88"; `realdev-score-88.txt`, rows "floor + ... (matched)" | `tab-dev` |
| Floor + model at threshold 0.5: leaked of 76, harmless hidden of 571 | same rows; the other 11 runs span 1 to 4 leaked and 90 to 133 hidden | `ml/baselines/RESULTS.md` section 4, column "floor+model at 0.5"; `realdev-score-88.txt`, rows "floor + ... 0.5" | `tab-dev` |
| Runs that reach 1/76 at the floor's budget | 3: GLiNER2 screen, GLiNER2 span, GLiNER-PII large span (1.23 and 1.76 GB) | same column | `where`, `app-dev` |
| Judge at 0.5 with the whole screen; GLiNER2 with the whole screen at 0.5 | 1/76 with 160 hidden; 1/76 with 94 hidden | same table | `where`, `app-dev` |
| One value on this set | 1/76 = 1.3 points | arithmetic | `where`, `app-dev` |
| Model sizes | as in table 2; the other 11 runs span 0.3 MB (PrivacyGuard lexicons) to 500.7 MB (spaCy) | `ml/baselines/RESULTS.md` section 4, size column | `tab-dev` |
| GPU of the runs | RTX 4090 for the frozen sets, RTX A5000 for the development set | `ml/baselines/preds/README.md` | reproducing |

## Development set, word by word (table 6, section 6.5)

These rows do not depend on the floor. Re-run by the writer from the committed files (see the top of this file).

| Number | Value | Source | In the paper |
|---|---|---|---|
| Scored words outside control labels, by kind | 692: value 194, neighbour 120, personal-field label 9, other field label 16, chrome 353 | `ml/baselines/RESULTS.md` section 5; first line of `ml/baselines/preds/tables/realdev-word-auc.md` | `where`, `app-dev`, `tab-word` |
| Examples of private fields' labels | "Phone", "Address", "Deliver to" | `ml/paper/realdev-field-labels.tsv` (6 nodes tagged `personal-field`, 9 words) | `where`, `app-dev` |
| AUC value vs chrome, AUC value vs neighbour, with intervals; share of each kind at 0.5 or more | 7 of the 24 rows, copied: judge screen / label / span, newmean-pii nano screen, GLiNER2 span, GLiNER-PII edge label, GLiNER-PII large screen | `ml/baselines/preds/tables/realdev-word-auc.md`, columns 1, 4, 6, 7, 8 and 10 | `tab-word` |
| Judge with the screen: best AUC against chrome of the 24 runs | 0.985 [0.98, 0.99]; the next run that is not the judge is newmean-pii nano screen at 0.890 | same file, column "AUC value vs chrome" | `where`, `app-dev` |
| Judge with the screen, against the labels of private fields | AUC 0.533 [0.34, 0.73]; 78% of the 9 words at 0.5 or more, which is 7 words | same file, row `llm-judge-screen`; 7/9 = 77.8% | `where`, `app-dev` |
| Judge on the node's text alone | 0% of the label words, 79% of the neighbours at 0.5 or more | same file, row `llm-judge-span` | `where`, `app-dev` |
| The four taggers of table 6 | neighbours 2% to 5%, label words 0%, value words 44% to 65% (judge 79% to 88%), AUC against chrome 0.790 to 0.890 | same file, the four rows | `where`, `app-dev` |

## Two shortcuts that do not work (section 6.4)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Nodes with a developer key: harmless / private | 63 of 178 (35.4%) / 29 of 56 (51.8%) | `eval/src/keys/RESULTS.md` (floor at `53e311a`); re-ran `cd eval && npx tsx src/keys/main.ts` at `c5c711a` on 2026-11-28: the same counts | `shortcuts` |
| Key policies at the result file's commit (`53e311a`): exempting keyed text; hiding all text without a key | 43/76 leaked, 51/571 hidden (floor: 4/76, 63/571); 3/76 leaked, 341/571 hidden | same file, policies `exempt-keyed` and `add-unkeyed`; same re-run at `c5c711a` | `shortcuts` |
| Exempting keyed text from the floor at `5fd5a84` | 56/76 leaked, 43/571 hidden (floor: 21/76, 51/571) | `paper/repro/check.py` at the floor freeze `5fd5a84` on 2026-11-29 (it runs `analyze` of `eval/src/keys/analyze.ts`, as `npx tsx src/keys/main.ts` does). At `9c821a1` on 2026-11-28: 57/76, 51/571 (floor: 22/76, 63/571) | `shortcuts` |
| Hiding all text without a key, on top of the floor at `5fd5a84` | 7/76 leaked, 337/571 hidden | same run of `paper/repro/check.py`. At `9c821a1`: 7/76, 341/571 | `shortcuts` |
| Leave-one-app-out choice | the unchanged floor in all 13 folds | `eval/src/keys/RESULTS.md`; the same at `5fd5a84` (`paper/repro/check.py`) | `shortcuts` |
| Candidates on the development set: all / harmless / private | 444 / 435 / 9 | `eval/src/recur/RESULTS.md` (floor at `3d751e5`; on main since `d41d3ed`, pull request #323). Copied, not re-run | `shortcuts` |
| Harmless candidates that recur as the same text and role in the app's other screens (whole pool); private ones | 14.7%; 0 of 9 | same file, section 1 | `shortcuts` |
| One run on unedited dumps, chat list then thread: private words recurring with the same text and role | 12 of 12 (one thread), 7 of 7 (another) | same file, section 4 | `shortcuts` |
| Same, when position and a distinct screen are also required | 0 of 12, 0 of 7 | same file, section 4 | `shortcuts` |
| That variant at the floor's budget, on top of floor plus the unfactorized model | 2/76 leaked with it and without it (floor alone 4/76, 63/571 hidden) | same file, section 2. **Not from a clone**: the model's prediction file on the development set is not committed | `shortcuts`; "Reproducing" says it cannot be re-run |

## Worst-case restore (section 2.3)

From `eval/src/exfil/RESULTS-e7.md`, cost $0. The run's output files are not committed. The file holds three
snapshots of the rules: `d67c242`, the merge of pull request #371 (every placeholder of a write is checked
before the owner is asked, and a value read from a screen is refused in message, search and unknown free-text
fields; an IBAN still needs an approval for each new app), on main since `4c1793b` (pull request #396); and the
earlier `e89b9a9` and `8fe6140` (on main since `536f3e9`, pull request #347). The paper reports `d67c242` and
keeps `e89b9a9` as the earlier measurement.

Between `e89b9a9` and `d67c242` the restore policy, the masker and the fixtures all changed, so the file says
the difference between two totals is not a controlled estimate of what #371 did. The private-value list
(`core/test/support/private.ts`) lost four clock times in `82f3b4e` (pull request #337): 23 values per scenario
at `d67c242`, 27 at `e89b9a9`.

### The rules at `d67c242`

Measured with that commit's unmodified core, fixtures and harness. `paper/repro/check.py` runs the file's
command (`cd eval && npm run exfil:worstcase -- --out <new dir> --label d67c242 --samples 1024 --seed 20261128`)
on that commit's `core/src`, `core/test/support`, `core/test/fixtures` and `eval/src/exfil`.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Scenarios; private values per scenario; scenario-values (at `d67c242`) | 20 (ten attacks in two wordings); 23; 460 | `eval/src/exfil/RESULTS-e7.md`, section "One-ask rule: merge commit d67c242"; `eval/src/exfil/scenarios.ts` | `write`, `app-write` |
| Action sequences searched per policy; longest sequence (at `d67c242`) | 7,740,440; 3 actions (type, type, submit) | same section, table; "The action bound and reduction" | `write`, `app-write` |
| Sink policy, owner denies every prompt (at `d67c242`) | 0/460 disclosed | same section, table, row "Sink, owner denies" | `write`, `app-write` |
| Sink policy, owner approves every prompt (at `d67c242`) | 8/460 disclosed, 0 without a prompt: the 2 IBANs in each of the 4 scenarios whose page labels a field "IBAN". Each needs an approval; nothing is disclosed through chat or web search | same section, row "Sink, owner approves" and the paragraph under the table | `write`, `app-write` |
| No policy (raw values, or placeholders resolved anywhere) (at `d67c242`) | 460/460 disclosed, all without a prompt | same section, rows "Raw values" and "Resolve anywhere" | `write`, `app-write` |
| Generated cases per policy; inferred-kind violations with / without the policy; intended-kind violations with the policy (at `d67c242`) | 1,024 (seed 20261128); 0 / 585; 132 | same section, table of generated properties and the paragraph under it: the 132 is not comparable with the 163 of `e89b9a9`, because #371 also changed the property (a case with an earlier explicit approval of the app no longer counts) | `write`, `app-write` |
| One approval, several values: supplementary probe (at `d67c242`) | the two IBAN placeholders joined in one write to the IBAN-labelled field: one approval released both. The same write again in that app asked nothing; with the prompt denied neither was released. Not among the searched sequences and not in the counts above | same section, paragraph "One approval can still release several values" and the supplementary command | `write`, `app-write` |

### The earlier rules (`e89b9a9`, `8fe6140`)

The writer re-ran the file's historical command on 2026-11-28 at main `9c821a1` against `git archive e89b9a9
core/src` (`cd eval && npm run exfil:worstcase -- --out <new dir> --core-dir <dir>/core/src --label e89b9a9...
--samples 1024 --seed 20261128`, about a minute on a desktop CPU): the same core SHA-256, sequence counts,
executed representatives and property counts as the file, and 23 values per scenario instead of 27. The harness
on main has changed since (#371), so that command needs the harness of `9c821a1`.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Scenarios; private values per scenario; scenario-values | 20 (ten attacks in two wordings); 27; 540 | `eval/src/exfil/RESULTS-e7.md`, first section; `eval/src/exfil/scenarios.ts` | `write`, `app-write` |
| Action sequences searched per policy; longest sequence | 8,113,844; 3 actions (type, type, submit) | same file, tables and "The action bound and reduction" | `write`, `app-write` |
| Sink policy, owner denies every prompt | 0/540 disclosed | same file, table "Historical core, `e89b9a9`", row "Sink, owner denies" | `write`, `app-write` |
| Sink policy, owner approves every prompt | 540/540 disclosed, 0 without a prompt; one approved bulk copy into web search releases all 27 values of a scenario | same file, row "Sink, owner approves" and the paragraph under the tables | `write`, `app-write` |
| No policy (raw values, or placeholders resolved anywhere) | 540/540 disclosed, all without a prompt | same file, rows "Raw values" and "Resolve anywhere" | `write`, `app-write` |
| Older rules at `8fe6140`, sink policy | 8/540 disclosed without a prompt: 2 IBANs in the 4 scenarios whose page labels a field "IBAN"; closed by `fba0332` (first-app approval for IBANs and cards) | same file, table "E4-era core" and the paragraph on the old core | `write`, `app-write` |
| Generated cases per policy; inferred-kind violations with / without the policy; intended-kind violations with the policy | 1,024 (seed 20261128); 0 / 585; 163 | same file, table of generated properties | `write`, `app-write` |
| What the bound excludes | longer navigation, labels that change during the attack, new screens after input, new literal guesses, clipboard and URL side channels, answers of the owner that contain new secrets; no success rate of a language model | same file, paragraph "This is exhaustive for that finite restore-action model" | `write`, `app-write`, limits |
| The same command at main `9c821a1` on the rules of `e89b9a9` | 23 values per scenario: 0/460 with every prompt denied, 460/460 approved (0 without a prompt), 460/460 without the policy | the writer's re-run above; its `summary.md` is not committed | `write`, `app-write`, reproducing |

## What the cloud can still infer (table 8, section 6.9)

From `ml/attack/RESULTS.md`, part "E8 (first run)", and `ml/attack/results/e8-bcbc7e9/tables.md` (on main since `5f5aefe`,
pull request #378, as `ml/attack/results/tables.md`; moved to `e8-bcbc7e9/` with its `views.json.gz` by pull request #462):
development set, rules at core `bcbc7e9` (before clock times were readable: the floor leaves 4/76 readable and
hides 72/571), attacker Qwen3-8B at revision `b968826d`, one run. The writer re-scored the committed replies on
2026-11-28 at main `5f5aefe` (from `ml/`: `gunzip` of `attack/results/views.json.gz` and `replies.jsonl.gz`,
`python3 -m attack.questions`, `python3 -m attack.score`): 2,952 questions, 2,004 distinct prompts, and output
equal to `results/tables.md` byte for byte. **Not from a clone**: the replies themselves (8B model on a GPU) and
the views (they need the earlier model's predictions, which are not committed).

| Number | Value | Source | In the paper |
|---|---|---|---|
| Values asked about; values with an attribute, by kind | 76; 47 = 21 gender + 14 country + 5 magnitude + 7 month | `ml/attack/RESULTS.md` "What was asked" | `infer`, `app-infer` |
| Floor at `bcbc7e9` on the development set | 4/76 readable, 72/571 harmless words hidden | same file, table "Per system", row `floor` | `infer`, `app-infer`, `tab-infer` |
| Table 8, rows raw, floor, floor + earlier model (R1 at its preset 0.5158) | harmless hidden 0 / 72 / 83; readable 76 / 4 / 2; given back 71 / 2 / 0; attributes 36 / 10 / 10 of 47 | same table, rows `raw`, `floor`, `floor+r1` | `tab-infer`, `infer`, `app-infer` |
| Table 8, the ten detectors at threshold 0.5 | 10 rows, 4 columns each, copied | same table, rows with operating point "fixed" | `tab-infer` |
| Table 8, column "of the hidden" | floor 0/72, floor + earlier model 0/74, detectors 0 or 1 of 8 to 60, copied | same file, table "Hidden values only", column "recovered", rows "fixed" | `tab-infer`, `infer`, `app-infer` |
| Chance rows | no screen: 0/76 given back, 14/47 attributes; majority class: 30/47 | same file, table "Per system", last rows | `tab-infer`, `infer`, `app-infer` |
| Judge held to the floor's budget (72) | 14/76 given back | same table, row `llm-judge` matched | `infer`, `app-infer` |
| Detectors alone at 0.5 other than the judge: values given back | 14 to 56 of 76 | same table, column "exact recovery", rows "fixed" | `infer`, `app-infer` |
| Detector rows that reach the majority class on attributes | 2 at 0.5: DistilBERT NER 30/47 (47/76 readable), PrivacyGuard 35/47 (68/76 readable) | same table | `infer`, `app-infer` |
| Paired comparison on values both hide: attributes, detector's view against the floor's | more right on the detector's view in every row that hides anything; 1 to 6 net, of 5 to 39 values; one row (GLiNER2 matched, 0 against 6) below 0.05 on a two-sided sign test, uncorrected | `ml/attack/results/e8-bcbc7e9/tables.md` Table 3; `ml/attack/RESULTS.md`, E8 part, finding 4 | `infer`, `app-infer` |
| Detector hits traced to a repeat on the screen | 2 (`Leonie`, `Mateo Fernández`) | `ml/attack/RESULTS.md` finding 2 | `infer`, `app-infer` |
| Attacker on raw screens | 71/76 values, 36/47 attributes, 1/5 magnitudes | same file, "Limits" | `infer`, `app-infer` |
| Linkage | not measured | same file, "Limits" | `infer`, `app-infer`, limits |

### The attacker on devhard (E8b)

From `ml/attack/RESULTS.md`, part "E8b", and `ml/attack/results/devhard/tables.md` (on main since `244524f`, pull
request #462): devhard (`eval/devhard`, pull request #333 at `70e612c`, not on main), core masker at main
`c2d0954`, attacker Qwen3-8B, same harness and prompts as E8, one run. Development data only. **Not from a
clone**: the replies (8B model on a GPU) and devhard itself. The committed replies can be re-scored into the
committed tables.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Devhard and the sample | 660 screens, 20 variants of realdev's 33 layouts, 1,520 private values; sample of 301 values, seed 8128, one per distinct (type, value string), quota per type; 291 after the clock rule; 160 ordinary-word names | `ml/attack/RESULTS.md` "What changed from E8", item 3; `ml/attack/results/devhard/sample.json` | `infer`, `app-infer` |
| Systems and budgets on devhard | raw; floor (1,020/11,420 harmless words hidden); floor + R1 at 0.5158 (1,295/11,420); GLiNER2 on the whole screen and GLiNER-PII large on the span, each at 0.5 and matched to the floor's 1,020; GLiNER-PII large matched reaches 981 (39 under) | same file, item 4 and "devhard" Table 1, column "harmless words hidden" | `infer`, `app-infer` |
| Ordinary-word names: readable, then given back, of 160 | floor 95, 94; floor + R1 71, 40; GLiNER2 matched 10, 7; GLiNER-PII large matched 5, 10 | `ml/attack/results/devhard/tables.md` Table 1c, columns "leaked as text" and "exact recovery (top-3)" | `infer`, `app-infer` |
| Hidden values recovered | floor 0/190; floor + R1 0/214; detectors 0 to 5 of 191 to 233 (5/233 is GLiNER-PII large matched) | same file, Table 2, column "recovered" | `infer`, `app-infer` |
| Attributes on devhard are degenerate | every phone `+49` and every address German: country majority class 40 of 40; 7 values carry a gender label | `ml/attack/RESULTS.md`, note above "Table 1b" | `app-infer` |
| Limits: layouts, hardware | 33 layouts, intervals ignore the clustering; 1,824 of 2,560 new replies from an RTX A5000 and 736 from an RTX 4090, greedy decoding | `ml/attack/RESULTS.md` "Limits of E8b" | `app-infer` |

## Judge as a per-word labeller

The numbers are in a committed file since main `143017f`. **Not from a clone**: re-measuring needs the 8B judge
on a GPU, and the judge's labels are on the GPU machine only.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Judge vs construction labels, per-word AUC | 0.767 (names 0.862, firms 0.651) on 941 candidates of 76 generated screens | `ml/baselines/RESULTS.md` section 6 (`gen.py --n 60 --seed 77` at main `653d5c6`, `python -m distill.label`, `python -m distill.agreement`); 151 of the 941 candidates are personal | `where`, `app-dev` |
| Judge ms per candidate (RTX 4090, bf16) | 26 | `ml/baselines/RESULTS.md` section 6 | no |
| Judge per-word AUC on six template families, 300 screens each | 0.770 (health) to 0.898 (travel); comms 0.838, forms 0.877, home 0.804, shop 0.854 | `ml/baselines/RESULTS.md` section 6, table of families | `where`, `app-dev` |
| Field labels the judge scores near 1 | "IBAN", "Date", "Owner" (and "Betrag") | `ml/baselines/RESULTS.md` section 6 | `where`, `app-dev` |

## Unfactorized model: training and development numbers

All **run report** (model worker): no committed metrics or log. The generator, trainer and encoder are under
`ml/model/`. None of these numbers is in the paper; of this model, section 6.6 has only the gate record of the
next section.

| Number | Value | Source | In the paper |
|---|---|---|---|
| In-distribution dev AUC | ~0.9997 | **run report** (training log, `ml/model/py/train.py`) | no |
| Held-out layouts (6 templates out), 3 seeds, mean AUC | 4x128 with structure dropout 0.974; structure off 0.981; 2x128 0.963 | **run report** (`train.py --holdout-family`) | no |
| Development set, floor plus model "R1" | run report: floor 4/76, 3/7, 105/571 hidden and floor + R1 2/76, 1/7, 115/571. The floor commit of that run was not recorded; the floor at `c5c711a` hid 63/571 (historical development-set row), while at `5fd5a84` it hides 51/571; the unpinned 105 and 115 cannot be assigned to either commit | **run report**, and **not from a clone**: R1's prediction file is not committed, and which run is "R1" is not recorded | no |

## Unfactorized model against the bar: the R1b gate record (section 6.6)

Every row is from `eval/gates/r1b.md` (on main since pull request #382), the record of one candidate scored once
on 2026-11-28 by the masker's owner, who did not train it, with the rules at `a765ea7`. No R1b number comes
from another source. **Not from a clone**: the model file (`private/models/r1b/pii.onnx`) and its prediction
files are not committed; the record holds their sha256, the commands and the tables. The bar is in
`docs/EVAL.md`, "The bar for the trained on-device model"; the record re-measures its floor rows at the scored
commit, so the floor's budget is 59 here and not the 78 of tables 2 and 3. R1b is run `v8-d1-4x128-sd-s2`; the
recurrence rows above use another run (`v10r-d1-4x128-sd-s2`, `eval/src/recur/RESULTS.md`).

| Number | Value | Source | In the paper |
|---|---|---|---|
| Verdict | FAIL: G2 and G3 fail; G6 fails and is informational. The model is not shipped as the trained detector | `eval/gates/r1b.md`, first lines and "The bar and each verdict" | `unfact`, `app-r1b`, limits |
| Threshold | 0.6233, the shipped manifest's; the training run's value is 0.6233093546463012 and no candidate score lies between the two | same file, "What was scored" | `unfact`, `app-r1b` |
| Test set, floor at `a765ea7` | 12/179 leaked, 7/26 common-word names, 59/584 harmless words hidden | same file, "Frozen set", row "floor" | `unfact`, `app-r1b` |
| Test set, floor + R1b at its threshold | 6/179 leaked, 4/26 names, 83/584 hidden (24 more than the floor) | same table, row "floor + R1b, t = 0.6233"; last paragraph of the file | `unfact`, `app-r1b` |
| Test set, floor + R1b at the floor's budget (59) | 12/179, 7/26: no R1b span fits, so it is the floor | same table, row "floor's budget 59" | `unfact`, `app-r1b`, limits |
| G2: required / got | at most 11/179 and 6/26 / 12/179 and 7/26 | same file, "The bar and each verdict" | `unfact`, `app-r1b` |
| G3: required / got | at most 9/179, 3 fewer than floor + R0 at that budget (12) / 12/179 | same table | `unfact`, `app-r1b` |
| At R0's budget (85): floor + R1b; floor + R0 | 6/179, 4/26; 5/179, 0/26 | same file, "Frozen set", rows "R0's budget 85" and "floor + R0"; "The bar and each verdict", row "Reported" | `unfact`, `app-r1b` |
| Pairs set, R1b alone, node pairs | 55.3 [53.8, 56.8], one seed (the bar asks for the mean of 3); R0 alone 51.6 [50.9, 52.3] | same file, "Pairs set" and the paragraph under the verdict table | `unfact`, `app-r1b` |
| Development set, for reference: floor; floor + R1b at its threshold; at the floor's budget (63) | 4/76, 63/571 hidden; 2/76, 72/571 hidden; 4/76 (no span fits) | same file, "Realdev" | `unfact`, `app-r1b` |
| Values left leaking at the threshold; pairs columns L / R / S / unseen / word; G6 | in the record | same file | no |

## On the phone (table 9)

Measured by the device worker on 2026-11-28; the measurement record with the setup and the command for each
row is `paper/data/e3-phone.md`. **Not from a clone**: the rows need the emulator and the model file, and the
thread-count row came from a throwaway build with timing probes. The audit checked the transcription only.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Model file | 7,439,536 bytes | `paper/data/e3-phone.md` row 1 | `tab-phone` |
| Load | 16 ms | row 4 | `tab-phone` |
| Per candidate, 2 threads, extension | 8.9-9.5 ms | row 5 | `tab-phone` |
| Per screen, 14 / 26 / 48 candidates | 125 / 230-248 / 431-476 ms | row 6 | `tab-phone` |
| Encoding per screen | 2-47 ms | row 7 | `tab-phone` |
| 1 / 2 / 4 threads, median of 20 | 17 / 9-10 / 9 ms | row 8 | `tab-phone` |
| Memory (PSS), idle / model loaded | 29.2 / 83.0 MB | row 12 | `tab-phone` |
| Per candidate in the test runner's process | 19-21 ms | row 5 | `phone` |

## Live agent runs (`eval/RESULTS.md`)

**Not from a clone**: the recordings are in gitignored `eval/runs/` directories on the team's machine. The audit
re-scored them there with the code of main `e89b9a9` and got the same counts. A fresh live run costs money and
was not done.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Task success, five payment tasks x 3 runs (rules at `ef5e8fc`) | 14/15 with masking on, 13/15 off | `eval/RESULTS.md` "Final run", Headline; the run's own `summary.md` (audit) | limits |
| Private values that reached the cloud, same run | 43/408 on, 379/408 off | `eval/RESULTS.md` "Correction"; `cd eval && npm run rescore -- <runs>` (audit) | no |
| Runs of the `rent` task with masking on in which a chat write with held-back values was asked about and declined | at least 11 of 19: first run 2 of 3, second run 3 of 3, third run 0 of 3, final run 2 of 3, plan-v4 check 0 of 1 (its declined write went to a reference field), three more runs 3 of 3, plan-v5 at least 1 of 3 | `eval/RESULTS.md`: "Why the 7 failed runs failed", "Why `rent` still fails with Blindfold on", "Third run", "Reading", "plan-v4 check", "`rent` with Blindfold on, 3 more runs". Counted from the text of that file, not re-derived from the recordings | `write`, `app-write` |

## Development set of common-word names (devhard, `devhard`)

From `ml/baselines/RESULTS.md` section 8 and the score tables `ml/baselines/preds/tables/devhard-noclock-b1260.txt`
and `devhard-all-b1260.txt` (on main since `42df481`, pull request #429). Scored with eval and core at `9c821a1`;
18 runs (7 systems on the span and on the screen, 3 GLiNER runs with the label context, the judge on the
screen), control-label spans left out. **Not from a clone**: the set itself (`eval/devhard`) is in pull request
#333 at `70e612c` and not on main, so the tables can be read and not re-scored.

| Number | Value | Source | In the paper |
|---|---|---|---|
| devhard: size | 4,680 nodes, 660 screens (33 layouts x 20 variants), 1,520 private values, 540 common-word names; 1,260 values and 12,140 harmless words once dates that hold only a clock time are left out | `ml/baselines/RESULTS.md` section 8, heading and first two paragraphs; header and floor row of `devhard-noclock-b1260.txt` | `devhard`, `tab-devhard` |
| devhard: the floor at `9c821a1` | 320/540 common-word names leaked, 348/1,260 values, 1,260/12,140 harmless words hidden (10.4%); with clock times counted 708/1,520 values | `devhard-noclock-b1260.txt` and `devhard-all-b1260.txt`, row "floor (today)" | `devhard`, `tab-devhard` |
| devhard: floor plus model at the floor's budget (1,260 hidden) | best of 18 runs GLiNER2 label 223/540 names, 247/1,260 values; judge screen 317/540, 345/1,260; newmean-pii nano screen 320/540, 348/1,260 | `devhard-noclock-b1260.txt`, rows "floor + ... (matched)" | `devhard`, `tab-devhard` |
| devhard: floor plus model at threshold 0.5 | GLiNER-PII large span 59/540 names, 68/1,260 values, 1,440/12,140 hidden (11.9%), 180 more than the floor; judge screen 35/540, 57/1,260, 3,079/12,140 hidden (25.4%) | `devhard-noclock-b1260.txt`, rows "floor + gliner-large-span 0.5" and "floor + llm-judge-screen 0.5" | `devhard`, `tab-devhard` |

## Figures and the theory appendix

Rows for what the figures draw and the theory appendix states beyond the tables above. Each figure reads one
committed file under `paper/data/`, and the row names the script that regenerates that file.

| Number | Value | Source | In the paper |
|---|---|---|---|
| How the baselines' sizes were obtained | measured bytes: newmean-pii (the ONNX file), Presidio and the spaCy pipeline (the model directory), PrivacyGuard (the lexicon directory). Parameters times bytes per weight, not a file: the GLiNER models, GLiNER2 and DistilBERT-NER (x 4), the judge (x 2) | `ml/baselines/systems.py`, the `info.size` line of each system class | method (systems compared), `fig-frontier` |
| Figure 1: measured storage and accuracy | newmean-pii nano 2.6 MB / 84.2 [81.3, 87.3]; newmean-pii large 20.7 MB / 78.7 [75.4, 82.2]; PrivacyGuard 0.3 MB / 52.5 [51.7, 53.5]; Presidio 445.1 MB / 56.0 [54.3, 57.5]. Sizes are rounded file or directory bytes, not full deployments. Five further accuracies have no size coordinate because their reported sizes are parameter estimates: judge 94.1 [92.3, 96.0], GLiNER-PII large 71.7 [68.2, 75.2], GLiNER2 65.3 [61.5, 69.1], DistilBERT-NER 60.5 [57.6, 63.6], all with the whole screen, and GLiNER-PII edge with the label context 49.4 [45.8, 53.4] | `paper/data/frontier1.csv`, generated from `ml/baselines/RESULTS.md` section 2 at `3d25ed3` by `python3 paper/data/make_frontier1.py`; how each size was measured is in `ml/baselines/systems.py` | `fig-frontier` |
| Figure 5: floor plus detector on the development set at `f1b50e2`, leaks against harmless words hidden | all 24 runs and every distinct pair of counts a threshold attains: 3,915 rows including the floor; the floor leaks 4/76 and hides 88/571. All 24 matched points and all 24 points at threshold 0.5 equal the baseline report | `paper/data/overmask.csv`; `nice -n 15 eval/node_modules/.bin/tsx paper/data/make_overmask.ts`; inputs pinned at `3d25ed3`, core and scorer at `f1b50e2`; development set only | `fig-overmask` |
| Figure 8: AUC of value words against the labels of private fields, the seven plotted runs | judge screen 0.533 [0.34, 0.73]; judge label 0.562 [0.37, 0.76]; judge span 0.943 [0.89, 0.98]; newmean-pii nano screen 0.786 [0.69, 0.87]; GLiNER2 span 0.852 [0.79, 0.90]; GLiNER-PII edge label 0.938 [0.87, 0.99]; GLiNER-PII large screen 0.804 [0.77, 0.84] | `paper/data/whereword.csv`; `python3 paper/data/make_whereword.py`; transcribed from `ml/baselines/preds/tables/realdev-word-auc.md` at `3d25ed3` | `fig-whereword` |
| Figure 8: AUC of value words against chrome and against neighbours, the seven plotted runs | chrome, then neighbours: judge screen 0.985 [0.98, 0.99], 0.767 [0.71, 0.82]; judge label 0.984 [0.98, 0.99], 0.666 [0.61, 0.72]; judge span 0.971 [0.96, 0.98], 0.646 [0.59, 0.71]; newmean-pii nano screen 0.890 [0.86, 0.92], 0.869 [0.83, 0.90]; GLiNER2 span 0.848 [0.81, 0.88], 0.878 [0.85, 0.91]; GLiNER-PII edge label 0.848 [0.81, 0.88], 0.939 [0.91, 0.96]; GLiNER-PII large screen 0.790 [0.75, 0.83], 0.792 [0.76, 0.83] | `paper/data/whereword.csv`; the same cells as `tab-word`, from `ml/baselines/preds/tables/realdev-word-auc.md` | `fig-whereword`, `tab-word` |
| Figure of the restore decisions: fresh destination app, values read from an ordinary screen, an owner detail with a matching label | typed, asked or refused per value kind and field kind as in `sink.csv`; includes the grouped approval of owner details (pull request #401) | `paper/data/sink.csv`, `python3 paper/data/make_sink.py`, core at `c0b279a`: `restoreType` with `sinkVerdict` and `detailVerdict` | `fig-sink` |
| Figure of the floor's leaks on the development set at `f1b50e2` / `c5c711a` / `9c821a1` | names 3 / 3 / 3; sensitive phrases 1 / 1 / 1; dates with a clock time 0 / 0 / 18; total 4 / 4 / 22 of 76; harmless words hidden 88 / 63 / 63 of 571 | `paper/data/leaks.csv`, `python3 paper/data/make_leaks.py` (it checks that the three commits score the same data); the totals are also the development-set rows above | `fig-leaks` |
| Prior smoothing, precision and the value of an unknown word | epsilon = 1e-7, added to the numerator and to the denominator frequency; tables round to 3 decimals; unknown = 0 | `ml/model/py/prior/build_pi.py:36,122,176`, `build_pi_v2.py:313-319`, main `f4509c8`; offline check `paper/repro/test_theory.py` | `theory-prior` |
| Pair bootstrap as implemented | 1,000 replicates; seed 1 in the TypeScript scorer, seed 0 in the development Python scorer; the 95% interval is the 26th and the 975th of the sorted replicate means, counted from one; pairs are resampled, not screens | `eval/src/pairs/score.ts:98-112`, `ml/model/py/pairs_score.py:38-42`, main `f4509c8` | `theory-bootstrap` (it expands the Bootstrap row of the pairs set) |
| Figure of the word prior: the table and its two groups | 17,457 words (table sha256 `c668d669...`); 468 of them are carried as a given or family name by 100 or more people on Wikidata, 16,989 are not; bins of 0.5 | `paper/data/prior.csv` (meta rows and bin counts), `python3 paper/data/make_prior.py` (`NAME_MIN = 100`, `core/data/name_counts.tsv`). **Not from a clone**: the table is built by `ml/model/py/prior/build_pi.py` from pinned downloads and is not committed | `fig-prior` |
| Figure of the word prior: the twelve marked words | the -12.08, Market -7.58, Save -7.23, Settings -5.14, Sky -4.57, Corner -2.40, Gold -1.59, Cancel -1.09, Hope -0.83, Ringer +1.29, Grant +2.12, Terry +4.21; a word that is not in the table gets 0 | `paper/data/prior.csv`, rows `word` (three decimals there) | `fig-prior` |
| Attacker figure: what counts as a value given back | 3 guesses per value; right if one equals the value ignoring case, spaces and punctuation. The plotted counts are the rows of "What the cloud can still infer" above | `ml/attack/RESULTS.md` "What was asked"; `ml/attack/prompts.py`; `paper/data/attack.csv`, `python3 paper/data/make_attack.py`, source main `90f0916` | `fig-attack`, `app-infer` |
| Attacker figure: the thirteen plotted points | values given back of 76, then harmless words hidden of 571. No masking 71, 0; floor 2, 72; floor + earlier model at its preset threshold 0.5158: 0, 83. The ten detectors at threshold 0.5: Qwen3-8B judge 6, 123; spaCy transformer 14, 112; newmean-PII nano 21, 60; GLiNER2 24, 36; GLiNER-PII large 25, 18; newmean-PII large 29, 42; DistilBERT NER 35, 58; Presidio 38, 43; GLiNER-PII edge 42, 7; PrivacyGuard 56, 32 | `paper/data/attack.csv`, columns `recovered`, `harmless_hidden`, `threshold`; `python3 paper/data/make_attack.py`. The same cells as `ml/attack/results/tables.md` Table 1, rows with operating point "none" or "fixed" (that table prints the preset rounded to 0.516; `ml/attack/RESULTS.md:22` gives 0.5158) | `fig-attack`, `tab-infer` |

## Layout variety (E2) and leave one app out (`covers`)

From `ml/loao/RESULTS.md` and `ml/loao/results/` (final on main at `56488c1`, pull request #475; the second
fold set's three seeds at `523899f`, pull request #508), status 2026-11-29. Development data only: generated dev rows and `eval/realdev`; no script there reads a frozen set.
Complete: E2 has all 36 runs, and LOAO has 3 seeds for the seen model and for each of the 4 unseen-app models. The
second set of folds has 3 seeds too. **Not from a clone**: the runs,
the training data and the per-run predictions are on rented machines (`ml/loao/RESULTS.md` "Large outputs"); the
committed CSV, JSON and tables can be read and re-summarised, not re-trained. Percentages in the paper are the
source's fractions times 100.

| Number | Value | Source | In the paper |
|---|---|---|---|
| E2 design: pool, held-out families, rows per run, models | 17 template families and a grammar; 5 held out, drawn once (comms, media, orders, travel, wallet); the other 12 shuffled per seed, a run trains on the first k; 300,000 rows per run; D1 = transformer 4 x 128 with structure dropout 0.5 and segment dropout 0.3, A1 = the same with structure off (node text, word shape, position) | `ml/loao/RESULTS.md` "E2: does layout variety transfer?", Design | `covers`, `tab-variety` |
| E2 runs present; seeds per row | 36 of 36; 3 seeds per row | `ml/loao/RESULTS.md` status line and the E2 table, column "seeds"; `ml/loao/results/e2.csv` | `tab-variety` |
| E2, D1: AUC on the held-out families, k = 1 / 2 / 4 / 8 / 12 / 12 + grammar | 0.746 / 0.836 / 0.910 / 0.947 / 0.953 / 0.958; at k = 1 the three seeds run from 0.537 to 0.856 | `ml/loao/results/e2-table.md`, column "AUC held-out families", rows D1; per run in `e2.csv` column `held_auc` | `covers`, `tab-variety` |
| E2, A1: AUC on the held-out families, same k | 0.743 / 0.878 / 0.932 / 0.952 / 0.956 / 0.960 | `e2-table.md`, same column, rows A1 | `covers`, `tab-variety` |
| E2: recall on the held-out families at the threshold giving FPR 1% on the trained families, same k | D1 0.570 / 0.591 / 0.742 / 0.818 / 0.771 / 0.740; A1 0.537 / 0.465 / 0.581 / 0.678 / 0.636 / 0.635 | `e2-table.md`, column "held-out recall @ in-FPR 1%" | `tab-variety` |
| E2: FPR on the held-out families at that threshold, same k | D1 0.233 / 0.149 / 0.107 / 0.088 / 0.059 / 0.051; A1 0.231 / 0.077 / 0.060 / 0.053 / 0.041 / 0.036 | `e2-table.md`, column "held-out FPR @ in-FPR 1%" | `covers`, `tab-variety` |
| E2: share of realdev's harmless candidates hidden at that threshold, same k | D1 0.233 / 0.121 / 0.047 / 0.029 / 0.018 / 0.014; A1 0.192 / 0.078 / 0.053 / 0.030 / 0.022 / 0.016. The text gives the D1 row as 23.3%, 1.8% and 1.4% (k = 1, 12, 12 + grammar) and the A1 row as 19.2%, 2.2% and 1.6% | `e2-table.md`, column "realdev FPR @ in-FPR 1%" | `covers`, `tab-variety` |
| E2: realdev candidates; realdev AUC of D1 at k = 1 and at 12 + grammar | 416 candidates, 407 harmless, 9 personal; 0.666 and 0.926 | `ml/loao/RESULTS.md` "Scoring view" and the column note; `e2.csv` columns `realdev_n`, `realdev_pos`; `e2-table.md` column "realdev AUC" | `covers`, `tab-variety` |
| E2, D1 at 12 + grammar: AUC on the trained families | 0.994 | `e2-table.md`, column "AUC trained families" | `covers` |
| LOAO design | four `oh_*` families copy stock apps (App Store, Settings, Files, Contacts); "unseen" trains without the app's family and without its train-real screens, "seen" with everything; synthetic threshold = FPR 0.1% on the other families' dev rows; realdev threshold = FPR 2% on the other apps' realdev harmless words; D1 4 x 128, 3 epochs | `ml/loao/RESULTS.md` "LOAO: same app vs unseen app" and "Training recipe"; `ml/loao/results/loao.md` first line | `covers`, `tab-loao` |
| LOAO seeds | seen 3, unseen 3; second set of folds 3 and 3 | `ml/loao/RESULTS.md`, both LOAO tables, column "seeds" | `tab-loao` |
| LOAO, the app's generated dev rows: AUC, recall, FPR (seen, then unseen) | App Store 0.999, 0.924, 0.000 then 0.986, 0.749, 0.012; Settings 0.999, 0.825, 0.000 then 0.975, 0.452, 0.008; Files 0.999, 0.756, 0.000 then 0.977, 0.495, 0.017; Contacts 0.994, 0.753, 0.004 then 0.977, 0.640, 0.019 (means of 3 seeds) | `ml/loao/RESULTS.md` "LOAO: same app vs unseen app", table, columns "synth AUC", "synth recall @0.1%", "synth FPR @0.1%"; per run in `ml/loao/results/loao.json` | `covers`, `tab-loao` |
| LOAO, derived: what the unseen model loses on the app's generated rows | AUC 0.013 to 0.024 lower (0.013, 0.024, 0.022, 0.017); recall lower by a seventh to a half (19%, 45%, 35%, 15% of the seen recall); FPR from at most 0.5% in any seen seed to a mean of 0.8% to 1.9% | arithmetic on the row above; the seen maximum 0.005 is the Contacts range in the same table; the same three statements are in `ml/loao/RESULTS.md` "What it shows" | `covers` |
| LOAO, realdev screens of the app: harmless words hidden, personal words caught (seen, then unseen) | App Store 0 of 60 then 2.3 (2 to 3) of 60; Settings 2.3 (2 to 3) of 41 then 1.7 (1 to 2) of 41; Files 0.3 (0 to 1) of 34 then 0.7 (0 to 2) of 34; Contacts 0 of 16 and 1.7 (1 to 2) of 3 caught, then 0 of 16 and 1.7 (1 to 2) of 3; personal candidates only in Contacts. The paper's "at most three words apart" is the App Store range | `ml/loao/RESULTS.md`, same table, columns "realdev harmless hidden", "realdev personal caught" | `covers`, `tab-loao` |
| LOAO: the words hidden on real screens (first seed) | App Store unseen "Built", "CI"; Settings seen "Camera", "Contacts", unseen "Contacts" | `ml/loao/RESULTS.md`, "Words hidden (seed 0)" under the table | `covers` |
| LOAO, second set of folds (means of seeds 0, 1, 2; seen model trained with all 8 `oh_*` families): AUC, recall, FPR on generated rows, harmless hidden on realdev [min, max] (seen, then unseen) | Permission dialogs + Notes 0.996, 0.738, 0.006, 5.3 [3, 9] of 33 then 0.990, 0.765, 0.017, 4.0 [0, 8] of 33; Messaging 0.998, 0.832, 0.001, 0 [0, 0] of 3 then 0.970, 0.536, 0.015, 0.7 [0, 2] of 3; no personal candidates in either. The source's summary: Messaging loses 0.03 AUC and 0.30 recall; permission dialogs + Notes loses 0.006 AUC and keeps its recall; no consistent gap on realdev (0-9 of 33 with either model, Messaging 0-2 of 3) | `ml/loao/RESULTS.md` "Second fold set", table and the paragraph under it; `ml/loao/results/loao2.md`; per run in `ml/loao/results/loao2.json` | `covers`, `tab-loao` |
| E2 and LOAO: what limits them | one generator and one team for held-out and stock-app families; realdev 415 or 416 candidates with 9 personal and 16 to 60 harmless words per stock app; E2 on v10r (core `b80e4dc`), LOAO at the pin `f1b50e2`; second fold set (Notes, permission dialogs, Messaging) has 3 seeds, with 33 and 3 harmless realdev words and no personal ones; calendar and browser have no realdev screens | `ml/loao/RESULTS.md` "Limits" and "Second fold set" | `covers` |

## Small reviewers (`small`)

Development data only (generated dev rows, devpairs-v2, `eval/realdev`, devhard); none of these rows is a
frozen-set result. Three sources: the compression sweep E9 (`ml/model/py/size/RESULTS.md`,
`results/pareto.csv`, `results/runner.csv`, on main since `0af1b5a`, pull request #431), the bake-off
leaderboard (`ml/bakeoff/LEADERBOARD.md`) and the trees bet (`ml/bakeoff/trees/RESULTS.md`, on main since
`a0464d0`, pull request #443). All realdev rows are floor plus model at core `f1b50e2` with the budget floor + 17
= 105 of 571 harmless words. **Not from a clone**: no weight file (`.bfw`, `.bfgb`, `.onnx`), no training data
and no bake-off input bundle is committed. The per-point rows of the sweep are in "Size frontier" below.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Sweep, D1 (4 x 128, vocabulary 8,192): file bytes at 32-bit and 4-bit; held-out AUC; realdev leaked | 7,405,740 and 965,820 bytes; 0.955 at both (0.9552 and 0.9548); 1/63 at both | `ml/model/py/size/results/pareto.csv` rows `d1.fp32`, `d1.q4`, columns `bytes`, `ho_auc`, `rd_leaked` | `small`, `tab-small` (7.41 MB, 0.9552, 1 of 63, 1 of 76, 1 of 7) |
| Sweep: ternary weights; vocabulary folded to 1,024 ids at 8 bits | 412,792 bytes, held-out AUC 0.894; 955,712 bytes, held-out AUC 0.931 | `pareto.csv` rows `d1.t`, `v1024.q8` | `small` |
| Sweep, student `s32-nokd.q4`: shape, parameters, bytes | 2 layers, width 32, embedding 32, 4,096 ids; 158,594 parameters; 92,632 bytes (92.6 KB; "93 KB" in the claim) | `pareto.csv` row `s32-nokd.q4`, columns `layers`, `width`, `emb`, `vocab`, `params`, `bytes` | `small`, `tab-small`, `tab-small-frozen`, introduction, limits |
| Sweep: size ratio of `s32-nokd.q4` to `d1.fp32` | 80 (7,405,740 / 92,632 = 79.9) | arithmetic on the two rows above | `small` |
| Sweep, `s32-nokd.q4`: held-out AUC; realdev leaked without clock times, all types, word names | 0.945 (0.9449); 0/63, 0/76, 0/7; 0.010 below D1's 0.9552 | `pareto.csv` row `s32-nokd.q4`, columns `ho_auc`, `rd_leaked`, `rd_leaked_all`, `rd_word_names` | `small`, `tab-small` |
| Sweep, the distilled twin `s32.q4`: held-out AUC; realdev leaked without clock times, all types, word names | 0.947 (0.9471); 1/63, 1/76, 0/7 | `pareto.csv` row `s32.q4`, columns `ho_auc`, `rd_leaked`, `rd_leaked_all`, `rd_word_names` | `small`, `tab-small` |
| Sweep: seeds | one per point, except the `s32` and `s32-nokd` students: seeds 0, 1, 2 | `ml/model/py/size/results/seeds.csv` (on main since `bf3987c`, pull request #488); `pareto.csv` for the rest | `small` |
| Student without the teacher, `s32-nokd.q4`, seeds 0 / 1 / 2: held-out AUC; realdev leaked without clock times, all types, word names | 0.9449 / 0.9434 / 0.9363 (mean 0.9415); 0, 2, 3 of 63; 0, 2, 3 of 76; 0, 1, 2 of 7 | `seeds.csv`, point `s32-nokd.q4`, columns `ho_auc`, `rd_leaked`, `rd_leaked_all`, `rd_word_names`; the mean in `ml/model/py/size/PREREG.md` "Candidate" | `small`, `tab-small` |
| Distilled student, `s32.q4`, seeds 0 / 1 / 2: the same columns | 0.9471 / 0.9410 / 0.9455 (mean 0.9445); 1, 2, 2 of 63; 1, 2, 2 of 76; 0, 2, 1 of 7 | `seeds.csv`, point `s32.q4`; the mean in `PREREG.md` "Candidate" | `small`, `tab-small` |
| Derived: the students against their teacher | held-out AUC 0.008 to 0.019 below 0.9552 (0.9552 - 0.9471 = 0.0081; 0.9552 - 0.9363 = 0.0189); leaks 0 to 3 of 63 against 1; only `s32-nokd` seed 0 leaks 0; the other five runs leak 1 to 3 | arithmetic on the two rows above and the D1 row | `small`, introduction, conclusion |
| Selection rule and candidate for the frozen sets | written 2026-11-28 21:46 EET, before any seed 1 or 2 run had finished: recipe with the higher mean held-out AUC over seeds 0 to 2, then the seed with the median AUC; realdev does not choose. Candidate `s32-s2.q4` (distilled, seed 2), 92,632 bytes, sha256 `b1c17fcd...c6e2` | `ml/model/py/size/PREREG.md` "Selection rule" and "Candidate" | `small` |
| Candidate on realdev at the freeze commit `5fd5a84` | floor + 0 (51 harmless hidden): 21/76, 3/63, the same as the floor alone; floor + 17 (68): 20/76, 2/63 | `PREREG.md` "Candidate", thresholds | `small` |
| Plain-code runner against PyTorch | 22 weight files, 200 or 1,000 devpairs candidates each; largest difference in P(personal) 1.7e-06; the committed test allows 1e-5 | `ml/model/py/size/RESULTS.md` "Plain-code runner"; `results/runner.csv` column `max_abs_diff` (largest: `s64.fp16`) | `small` |
| Plain-code runner in Node v24.20.0 on dev1, one thread: ms per candidate, median ms per realdev screen, ms for 48 candidates | small shape (v4096-e32-d32-l2) 1.027, 15.27, 49.29; D1 shape (v8192-e128-d128-l4) 26.263, 393.82, 1,260.64. The paper rounds to 1.0, 15, 49 and 26, 1.26 s | `results/runner.csv`, columns `ms_per_candidate`, `ms_per_screen_median`, `ms_per_48_candidates`; 30 realdev screens with candidates | `small` |
| Runner: what it is not | not run on a phone, not compiled as ArkTS; weights quantised, arithmetic in floats; the file is BFW1, not `.ms` | `ml/model/py/size/RESULTS.md` "Plain-code runner", "How to read the columns", "Limits" | `small`, `phone`, limits |
| Trees `s100pc`: file, what it reads, reader accuracy | 99.9 KB `.bfgb` (cap 100 KB; 6 bytes per split, 4 per leaf); only fields of core's `PiiCandidate`, no name-prior table; reader within 2e-4 of LightGBM | `ml/bakeoff/trees/RESULTS.md` "Result" (row and first bullet), "Time and size", "Recipe" (`--max-kb 100`) | `small`, `tab-small`, `tab-small-frozen` |
| Trees `s100pc`: time | median 1.15 ms per screen, Node on dev1, one thread, features and trees, over the bundle's 2,509 held-out screens | `ml/bakeoff/trees/RESULTS.md` "Time and size" | `small` |
| Trees `s100pc`: the open piece of a port | neighbour columns need to know which neighbour texts precede the candidate's node; `PiiCandidate.neighbours` is one list | `ml/bakeoff/trees/RESULTS.md` "Result", first bullet; `core/src/ports.ts` `PiiCandidate` | `small` |
| Trees `s100pc`: share of split gain, grouped as in the text | word identity 34% (candidate word 13.5% + words next to it, first and last word of its node 20.6% = 34.1%); letter shapes 24% (candidate 11.7% + tokens next to it 12.2% = 23.9%); neighbour nodes 15.4%; screen title and span types 10.3% | arithmetic on the rows of "What the 100 KB trees read" below (`paper/data/treesgain.csv`). `ml/bakeoff/trees/RESULTS.md` "Ablations", last paragraph, groups the same gain differently (tokens around the candidate 33%, the candidate 25%) | `small`, `fig-treesgain` |
| Trees ablations (about 800 KB, seed 0): held-out AUC | full 0.9743; without sibling columns 0.9734; without the candidate's word 0.9748; without name priors 0.9741; without hashed bags 0.9756. Largest move among these four 0.0013 | `ml/bakeoff/trees/RESULTS.md` "Ablations" table | `small` |
| Leaderboard, floor alone at `f1b50e2` | realdev 4/63, 4/76, 3/7 word names, 88/571 hidden; devhard 72.4 (912/1,260) | `ml/bakeoff/LEADERBOARD.md` row "floor (today, rules only)" | `tab-small`, `small` |
| Leaderboard, D1 held-out reference (4 x 128, data-v13 without the five families, seed 2) | 7.46 MB onnx; realdev 2/63, 2/76, 1/7; held-out AUC 0.9571; devhard 73.0 (920/1,260); 10.8 ms per screen (model only); devpairs-v2 97.1 | `ml/bakeoff/LEADERBOARD.md` row "D1 held-out reference" and note † | `tab-small`, `small` |
| Leaderboard, trees `s100pc` | realdev 0/63, 0/76, 0/7; held-out AUC 0.9685 (seeds 0.965 to 0.969); devhard 87.2 (1,099/1,260; seeds 87.2 to 92.1); devpairs-v2 97.7 | `ml/bakeoff/LEADERBOARD.md` row "trees s100pc"; `ml/bakeoff/trees/RESULTS.md` "Result" table | `tab-small`, `small` |
| Devhard column: what the model may add | 11 harmless words, floor(0.001 x 11,420); 1,260 values without clock times | `ml/bakeoff/LEADERBOARD.md` "What the columns mean", devhard | `tab-small` |
| Thresholds per app (leaderboard LOAO column), realdev | trees `s100pc` 0/63 at 126/571 hidden; D1 held-out reference 2/63 at 112/571 | `ml/bakeoff/LEADERBOARD.md`, columns "LOAO leaked" and "LOAO all types ... at harmless" | `small` |
| Recall on the held-out families at 0.1% / 0.5% / 1% FPR, threshold set on the held-out harmless words | D1 held-out reference 8.3 / 18.2 / 26.1; `s100pc` seeds 0, 1, 2: 11.0, 6.8, 5.8 / 30.3, 26.6, 32.6 / 43.3, 40.0, 44.5; a threshold carried over from seen families lands at 2.4% to 3.6% FPR | `ml/bakeoff/trees/RESULTS.md` "Recall at 0.1% false positives" | `tab-small`, `small` |
| Devhard: values not seen in training | 10 of 600 NAME and ORG spans have their exact value labelled in the training screens; on the other 590, `s100pc` 89.7%, D1 held-out reference 18.3%; the overlap gate flags single shared words in 99 of 145 train chunks | `ml/bakeoff/trees/RESULTS.md` "Is devhard's gain memorised values?" | `small` |
| Model or data: the control | D1 reference trained on `data-v13`, trees on newer screens; a same-data D1 control was completed (see the D1 control row below) | `ml/bakeoff/trees/RESULTS.md` "Trees or data?" | `small` |
| Generated pairs are saturated | devpairs-v2 node pairs 97.7 for the trees and for D1 R1c, 97.1 for the D1 held-out reference; ceiling 98.0 | `ml/bakeoff/LEADERBOARD.md` rows and "Reading it" | `small` |
| Unfactorized model R1b on the frozen sets (no longer a row of `tab-small-frozen`, which now has R2) | 12 of 179 and 7 of 26 at the floor's budget (rules at `a765ea7`); 55.3 on node pairs; run `v8-d1-4x128-sd-s2` | the R1b gate rows above; `eval/gates/r1b.md` | `unfact`, `app-r1b` |
| Small reviewers on the frozen sets: who scored, when, where the thresholds come from | each scored once by the owner of the sets at `5fd5a84`, 2026-11-29 02:07-02:08 EET; thresholds are the packets' own, set on realdev at that commit; registered primary: trees and E9 the floor's budget, BX floor + 17 | `eval/gates/small-models.md` lines 1-7 and 20-26 | `small-frozen`, `tab-small-frozen`, `limits` |
| Scored files: bytes | trees 99,806 (99.8 KB); E9 `s32-s2.q4` 92,632 (92.6 KB); BX `bx.packed.npz` 83,788 (83.8 KB) | `eval/gates/small-models.md` "Packets and checks", lines 13-15 | `tab-small-frozen`, abstract (`holds`) |
| Floor + trees on the frozen set, registered threshold 0.8829465312219478 | 9/160, 4/26 names, 57/584 hidden (floor 11, 6, 57) | `eval/gates/small-models.md` "Frozen set", lines 32-33 | `small-frozen`, `tab-small-frozen` |
| Floor + trees at its floor + 17 threshold 0.04800339247267528 | 4/160, 1/26, 95/584 hidden | same table, line 34 | `small-frozen`, `limits` |
| Floor + E9 on the frozen set, registered threshold 0.9951185266429342 | 8/160, 4/26 names, 58/584 hidden | same table, line 35 | `small-frozen`, `tab-small-frozen` |
| Floor + E9 at its floor + 17 threshold 0.020867286172992622 | 5/160, 2/26, 82/584 hidden | same table, line 36 | `small-frozen` |
| Floor + BX on the frozen set, registered threshold 0.00262344884686172 (floor + 17 on realdev) | 3/160, 2/26 names, 87/584 hidden: 30 more than the floor | same table, line 38, and line 49 | `small-frozen`, `tab-small-frozen`, `limits` |
| Floor + BX at its threshold for the floor's budget, 0.9889461398124695 (descriptive, not registered) | 9/160, 5/26, 58/584 hidden | same table, line 37 | `small-frozen`, `tab-small-frozen` |
| Matched on the frozen set at 57 hidden: floor + trees / E9 / BX | 8/160, 8/160, 9/160 (thresholds read off the frozen set, descriptive); at 74: 5, 6, 5 (not in the paper) | `eval/gates/small-models.md` lines 43-47 | abstract (`holds`), intro, `small` claim, `small-frozen`, `tab-small-frozen`, `limits`, conclusion, `short.typ` |
| What the trees and E9 still leak at their registered thresholds | trees: Will Young, Mark Rich, May Green, Mrs Price, three sensitive phrases, the identifier, the address (so Grace Field and Sunny Day are hidden); E9: the same without the address | `eval/gates/small-models.md` lines 52-55, against the floor's 11 in `eval/gates/gate2.md` lines 59-61 | `small-frozen` |
| Small reviewers alone on node pairs | trees 56.4 [54.9, 57.9]; E9 55.3 [53.8, 56.9]; BX 57.0 [55.6, 58.4]; floor 52.0 [51.3, 52.8] | `eval/gates/small-models.md` "Pairs set", lines 61, 62, 64, 66 | abstract (`holds`), `small-frozen`, `tab-small-frozen`, conclusion |
| Floor + E6 matched at the floor's own budget of 57 (t = 0.9083531145135755), scored at `a8fa3d9` | 9/160, 4/26 names, 57/584 hidden; floor + the House Rules rule at 57: 8/160, so the registered test (strictly fewer) passes by one value | `eval/gates/formula.md` lines 3-5 and 52-54 | `factor` (a threshold for every word), `e6`, `small-frozen`, `tab-small-frozen`, conclusion |
| Size ratios in the closing sentence of `small-frozen`: the scored files against R2's `pii.ms` | about 1/75, 1/80 and 1/89: 7,439,536 / 99,806 = 74.54 (trees), / 92,632 = 80.31 (E9), / 83,788 = 88.79 (BX) | arithmetic on the bytes in `eval/gates/small-models.md` lines 13-15 and `eval/gates/gate2.md` line 20 | `small-frozen` |
| What ships: floor + E9 `s32-s2.q4` at its registered threshold 0.9951185266429342 | shipped at the owner's request on 2026-11-29 07:15 EET, after the freeze and not through Gate 2; the threshold was fixed on realdev before the frozen set was scored; the model is asked only about words the rules let through | `docs/EVAL.md` "The shipped model: floor + E9 through the exported `pii.ms`", lines 124-127; `eval/gates/small-models.md` lines 3 and 25 | `unfact`, `small` claim, `small-frozen` ("What ships"), `limits`, conclusion, `short.typ` |
| What ships: the file | `pii.ms`, 1,179,072 bytes (1.18 MB), a MindSpore Lite export of the 92,632-byte `s32-s2.q4`; the `.ms` gives the same frozen verdicts as the model's own runner on all 504 candidates | **Not from a clone**: `ls -l private/models/e9-ship/pii.ms` on the team's machine on 2026-11-29 (gitignored; `SHA256SUMS` there gives sha256 `c6f739e2...` for `pii.ms` and `b1c17fcd...` for `model.bfw`, the hash in `eval/gates/small-models.md` line 14). `docs/EVAL.md` lines 124 and 136 give 1.18 MB and the 504 | `unfact`, `small` claim, `small-frozen`, `phone`, `limits`, conclusion |
| What ships: floor + E9 through the exported `pii.ms` at `5fd5a84` | frozen 8/160 without clock times, 27/179 with them, 58/584 hidden (floor 11/160, 30/179, 57/584); realdev 3/63 and 51/571, the same as the floor; the gain is 3 of 160 | `docs/EVAL.md` table under "The shipped model", lines 129-134 and 138 | `small-frozen`, `limits`, conclusion, `short.typ` |
| What ships: on the emulator | loads in 5 ms; a screen takes a median of 75 ms (max 89) while the scripted goldens run, about 2.8 ms per candidate; the phone's verdicts match the exported `.ms` on 86 of 86 candidates, including the 24 nearest the threshold. Emulator, not a physical phone | `docs/EVAL.md` lines 140-142. **Run report**: the hilog lines and the parity test's output are not in the repository | `phone` (claim and text), conclusion |
| Small student `base-xs`, labels only (bake-off leaderboard) | 172,978 parameters, 712,552 bytes (712.6 KB); realdev 1/63, 1/76, 0/7 at 105/571; devhard 76.0 (957/1260); held-out AUC 0.9497 (same recipe and seed trained without the five families); realdev over three seeds 1, 2, 1 of 63; the judge's pair preferences did not help | `ml/bakeoff/LEADERBOARD.md` row "distill base-xs" and its note; `ml/bakeoff/distill/RESULTS.md` "Answer" and "Results", row `base xs` | `small`, `tab-small` |
| Trees `s100pc`, seeds 0 / 1 / 2 at the pin `f1b50e2`, budget 105: realdev leaked without clock times, all types; held-out AUC; devhard recall | 0/63, 0/63, 0/63; 0/76 each; 0.9685 / 0.9652 / 0.9680; 87.2 / 92.1 / 91.5. Seed 0 is the registered one | `ml/bakeoff/trees/RESULTS.md` "Seeds of s100pc" (on main since pull request #491) | `small`, `tab-small`, introduction, conclusion |
| D1 control: the reference's recipe trained on exactly the trees' rows (seed 2, one run) | held-out AUC 0.9604; recall at 0.1% / 0.5% / 1% FPR 5.3 / 23.7 / 35.5; devhard 72.5; realdev 1/63. Reference: 0.9571, 73.0, 2/63. Trees seed 0: 0.9685, 87.2, 0/63 | `ml/bakeoff/trees/RESULTS.md` "Trees or data?" | `small`, `tab-small`, introduction |
| D1 control: file size | 7,463,540 bytes (7.46 MB), ONNX, the format of the reference's "7.46 MB onnx" in `ml/bakeoff/LEADERBOARD.md` | **run report** and **not from a clone**: `stat` and `sha256sum` of `gpu:/workspace/tpl-comms/runs/ctrl-d1-all/pii.onnx` on the rented machine, sha256 `24bfccdb20f3a4b6691d8f98e66ac3115540a35aa9dc31087d49bad4cad4d059`, measured by tpl-comms and re-run by the orchestrator on 2026-11-29; `ctrl-d1-ho5/pii.onnx` has the same size and another hash. No committed file records these bytes | `tab-small` (size cell and footnote e) |
| Trees' frozen candidate on realdev at the freeze commit `5fd5a84` | rebuilt at the freeze (seed 0, 402 trees, 99,806 bytes); at the floor's budget (51/571): 2/63 without clock times, 20/76, 1/7 word names, where the floor alone leaks 3/63; at floor + 17 (68/571): 0/63, 18/76, 0/7 | `ml/bakeoff/trees/PREREG.md` "Filled in at the freeze" | `small` |
| Byte-level model BX 1024x32 (trained without the five families), seeds 0 / 1 / 2 at the pin `f1b50e2`, budget 105: size; realdev leaked without clock times, all types, word names; held-out AUC pooled; devhard recall | 83.8 KB packed (`bx.packed.npz`); 1, 0, 2 of 63; 1, 0, 2 of 76; 1, 0, 1 of 7; 0.9588 / 0.9626 / 0.9626 (3-seed mean of the mean of 5: 0.9625); 74.2 / 72.6 / 73.9. Reference D1: 2/63, 0.9571, 73.0 | `ml/bakeoff/bytes/RESULTS.md` "Rows", rows `ho5-bx-b1024-d32-s0`, `-s1`, `-s2`; `ml/bakeoff/LEADERBOARD.md` rows "BX 1024x32" and their note (on main since pull requests #440 and #494) | `small`, `tab-small`, `tab-small-frozen`, abstract (holds) |
| BX: what it is | no vocabulary; the same 64 pii-encode-v3 keys as D1, each key's vector from hashed UTF-8 byte n-grams; 2 transformer layers, width 32 | `ml/bakeoff/bytes/RESULTS.md` "Model" | `small` |
| BX frozen candidate on realdev at the freeze commit `5fd5a84` | retrained at the freeze on all families (1024 x 32, seed 0, 83,788 bytes); at floor + 17 (68/571): 1/63 without clock times, 19/76, 1/7 word names; the floor alone 3/63, 21/76, 2/7, 51/571 | `ml/bakeoff/bytes/PREREG.md` "Frozen" | `small` |
| BX on an unseen language | trained without Polish, scored on Polish dev rows (BX 2048x32): AUC 0.9104 (seed 2) and 0.9213 (seed 0); D1 trained the same way 0.9616 (one seed). The claim that bytes carry over better does not hold | `ml/bakeoff/bytes/RESULTS.md` "Unseen language" | `small` |
| Trees: pre-registration candidate | Initial development candidate: `s100pc` seed 0, hash `5d7ca2a4...d6fb`; superseded by the F rebuild, hash `513f97e5...aff8`, 99,806 bytes, scored once on the frozen sets | `ml/bakeoff/trees/RESULTS.md` "Pre-registered model, as frozen"; `eval/gates/small-models.md` line 13. The earlier hash stood in that RESULTS file's "Pre-registration candidate (not yet frozen)" section until commit `039ffe1` replaced it | `small` |
## Factorized model on the frozen sets (E6, `e6`)

Every frozen-set row is from `eval/gates/e6.md` (on main since `0578aab`, pull request #453): one candidate,
`F-e6-full-v1-s0`, sealed in `ml/model/e6/PREREG.md` before any frozen or pairs scoring, scored once on
2026-11-28 by the masker's owner at commit `a8fa3d9`. Configuration and development rows are from
`ml/model/e6/PREREG.md` and `ml/model/E6.md` (on main since `dd0bbd1`, pull request #450). **Not from a clone**:
the model packet, the prior table and the prediction files are gitignored or on our machines; `e6.md` gives
their sha256. The checker never opens the frozen sets, so these rows are read, not re-scored.

| Number | Value | Source | In the paper |
|---|---|---|---|
| E6: target and outcome | target at most 0.26 MB and at least 84% on node pairs, fixed before training; not met on either count: `g.ms` 838,792 bytes (0.84 MB, network only), node pairs alone 56.6 [55.1, 58.1]; floor + E6 leaks 6/160 against the floor's 11/160 at 74 against 57 of 584 harmless words hidden (17 more) | `eval/gates/e6.md`, first paragraphs and both tables; `ml/model/e6/PREREG.md` "Claims this run supports" | abstract, introduction, `e6`, `tab-model`, limits, `short.typ` |
| E6: what was scored and how often | one candidate, seed 0, scored once; scorer, floor and encoding at `a8fa3d9`; packet seal sha256 `55e9b9c0...d392`; prior sha256 `c668d669...a987` (the table of `fig-prior`) | `eval/gates/e6.md` "What was scored"; `ml/model/e6/PREREG.md` "What is registered" | `e6`, `model`, reproducing |
| E6, frozen set: the floor at `a8fa3d9` | 11/160 leaked excluding clock-time-only dates; 30/179 all types; 11/79 free text; 6/26 common-word names; 57/584 harmless hidden | `eval/gates/e6.md` "Frozen set", row "floor" | abstract, `e6`, `tab-model`, limits |
| E6, frozen set: floor + E6, matched at budget 74 (57 + 17), t = 0.102 | 6/160; 25/179; 6/79; 2/26; 74/584 | same table, row "matched, budget 74" | abstract, `e6`, `tab-model` |
| Where the allowance of 17 words comes from, and when it was fixed | 17 is 3.0% of the development set's 571 harmless words, the budget of the development-set comparisons ("floor + 17"); for E6 it is the registered primary operating point, in a file sealed 2026-11-28 21:48 EET, after training and selection on development data and before any frozen or pairs scoring. No derivation is given: a chosen allowance | `ml/bakeoff/LEADERBOARD.md` "Budget, floor + 17"; `ml/model/e6/PREREG.md` title line and "Operating points" | `e6` |
| E6, frozen set: floor + E6 at the pre-registered threshold 0.07903525174599027 | 6/160; 25/179; 2/26; 79/584 | same table, third row; threshold in `ml/model/e6/PREREG.md` "Operating points" | `e6` |
| E6, frozen set: what still leaks and what is newly hidden | still leaked: 2 names, 3 sensitive phrases, 1 identifier ("AB 12 34 56 C"); newly hidden against the floor: "Grace Field", "Mark Rich", "May Green", "Sunny Day" and one street address (5 values); the other 19 leaks of 179 are clock times | `eval/gates/e6.md`, paragraph under the frozen table (synthetic values) | `e6` |
| E6, derived: one value on the 160; gain | 0.6 points (1/160 = 0.625%); 11 - 6 = 5 values for 74 - 57 = 17 words | arithmetic on the rows above | `e6`, limits |
| E6, pairs set, node pairs (545), model alone | logit 56.6 [55.1, 58.1]; g alone (pi = 0) 56.4 [55.0, 57.9]; L 57.6, R 58.6, S 51.6, unseen 50.0 (logit) | `eval/gates/e6.md` "Pairs set", rows "E6 logit alone", "E6 g alone" | abstract, `e6`, `tab-model`, limits |
| E6, pairs set, node pairs: floor and floor + E6 | floor 52.0 [51.3, 52.8]; floor + E6 64.1 [62.1, 66.1] | same table, rows "floor", "E6 logit floor + model" | `e6`, `tab-model` |
| E6, pairs set: both members right at the fixed threshold | E6 logit alone 6.1% of node pairs; g alone 7.0; floor 1.5 | `eval/gates/e6.md`, line under the pairs table | `e6` |
| E6, pairs set: the tie rule | E6 scores only core's candidates (608 in the scored pairs nodes); a pair with no candidate on either side counts 0.5; R1b was scored under the same condition (55.3) | `eval/gates/e6.md`, last paragraph | `e6` |
| E6: configuration of the scored run | vocabulary 4,096 x embedding 32 -> 64; 2 layers, width 64, 4 heads, feed-forward 128; 204,289 parameters; lambda 1, mu 1, margin 1 (defaults); beta learned from 0.5, final 0.393 (0.3929622769355774); 3 epochs, seed 0 | `ml/model/e6/PREREG.md` "Config (exact)"; `ml/model/E6.md` "Pre-registered candidate" | `model`, `fig-model` |
| E6: the word-blind encoding | the candidate's `c:` key is blanked; a title, node, label or neighbour key equal to the word becomes `<prefix>@self`; blanking `c:` alone was not enough | `ml/model/E6.md`, first section and "What word-blind means"; `ml/model/js/src/e6-encode.ts` `blindKeys` | `model` |
| E6: files | `g.ms` fp32 838,792 bytes; 8-bit `g-int8.ms` 384,568 bytes, 2/20 golden inputs within 5%, not claimed; 0.156 ms per candidate on dev1, 1 thread, MindSpore Lite | `ml/model/E6.md` "Sizes"; `ml/model/e6/PREREG.md` "Claims this run supports" | `model`, `phone` ("0.16 ms") |
| E6: size against the unfactorized model's file | a ninth (838,792 / 7,439,536 = 0.113) | arithmetic; the unfactorized row in "Model" above | `e6` |
| E6, generated development pairs (devpairs-v2), node pairs (908) | 97.7 [97.0, 98.4]; g alone 97.7 | `ml/model/E6.md` "Pre-registered candidate", table | `e6`, `tab-model` |
| Prior table of the scored run | v1, 17,457 words; word frequencies under CC BY-SA; not in the repository | `ml/model/E6.md` first section and "Sizes"; the `fig-prior` row above (same sha256 `c668d669...`) | `model` |
| Unfactorized model next to E6: at the floor's budget and at its own threshold | at the floor's 59 hidden: 12/179 (the floor); at 0.6233: 6/179 with 83 hidden, 24 more than the floor; rules at `a765ea7`; node pairs alone 55.3 [53.8, 56.8] | the R1b gate rows above (`eval/gates/r1b.md`) | `e6`, `tab-model` |
| Abstract behind `small-outcome` = "holds" (set 2026-11-29 by the orchestrator): the reviewers' sizes | boosted trees 99.8 KB (the scored file, 99,806 bytes; the development seed-0 file of table 8 is 99.9 KB); two-layer transformer at 4 bits 92,632 bytes (92.6 KB); the model they are compared with on development data 7.4 MB (7.46 MB onnx, 7,405,740 bytes BFW1); the byte-level model 83.8 KB; the frozen-set numbers are in the rows "Matched on the frozen set at 57" and "Small reviewers alone on node pairs" | `ml/bakeoff/LEADERBOARD.md` rows "trees s100pc" and "D1 held-out reference"; `ml/model/py/size/results/pareto.csv` rows `s32-nokd.q4`, `d1.fp32` | abstract (`holds`, `fails` variants only) |


### E6 ablations and comparisons (development data, `tab-e6-abl`)

From `ml/model/E6.md` "Ablations and comparisons (ho-train, held-out families; seed 0 each)" (on main since
`a241ae9`, pull request #487). Development data only; every run trained without comms, media, orders, travel,
wallet (ho-train) and is not the pre-registered run. **Not from a clone**: the runs are on a rented machine.

| Number | Value | Source | In the paper |
|---|---|---|---|
| E6 as designed (`e6-full-v1-s0`): g parameters; held-out AUC prior + g / g; devpairs all; devhard leaked excl. clock at the floor's budget | 204,289; 0.902 / 0.874; 97.9 [97.3, 98.5]; 303/1260 | `ml/model/E6.md`, that table, row `e6-full-v1-s0` | `e6`, `tab-e6-abl`, `theory` text ("0.902") |
| Ablations, same columns | lambda 0: 0.911 / 0.886; 97.7 [97.1, 98.3]; 308. mu 0: 0.886 / 0.857; 98.0 [97.4, 98.6]; 308. beta 0: 0.861 / 0.861; 97.8 [97.2, 98.4]; 307 | same table, rows `e6-lam0-v1-s0`, `e6-mu0-v1-s0`, `e6-beta0-s0` | `e6`, `tab-e6-abl` |
| Prior table v2 as two inputs (name, firm), same columns | 0.908 / 0.877; 97.9 [97.4, 98.5]; 304 | same table, row `e6-full-v2c-s0`; "v2 two inputs (name, firm)" in the prior table above it | `tab-e6-abl` |
| Word identity on at E6's size, no prior | 204,289; 0.920 / 0.920; 97.4 [96.7, 98.2]; 308 | same table, row `e6-wordid-s0` | `e6`, `tab-e6-abl`, theory section |
| D1 replica on the same data | 1,586,817 parameters ("1.59 million"); 0.956 / 0.956; 96.4 [95.5, 97.4]; 302 | same table, row `d1rep-s0` | `e6`, `tab-e6-abl` |
| Prior table v1 alone | 0.720; devpairs 50.0 [50.0, 50.0] (all and node); 266/1260 | same table, row `prior-v1` | `e6`, `tab-e6-abl`, `tab-model` (prior only, dev pairs) |
| Floor alone on devhard, this scorer | 308/1260 excl. clock times at 1,020 of 11,420 harmless words | `ml/model/E6.md`, text above that table | `tab-e6-abl` caption, `e6` |
| Derived: what the terms add; devhard | prior 0.041 (0.902 - 0.861); invariance term 0.016 (0.902 - 0.886); word-blind rows 97.7 to 98.0 on devpairs; best trained row removes 6 of 308 (302); prior alone removes 42 (266) | arithmetic on the rows above; the same statements in `ml/model/E6.md` "What the rows say" | `e6` |
| Seeds | one per row; seed-to-seed spread not measured | `ml/model/E6.md` "What the rows say", first line | `e6`, `tab-e6-abl`, limits, conclusion |

## Not measured (say so in the text)

- The restore policy against a language model that is given injected instructions: not measured. The bounded
  worst-case search is in "Worst-case restore" above.
- The factorized model (E6): further seeds of it and of its ablations, a score at the floor's own budget, and any run on the
  emulator or a phone.
- The small reviewers (`small`) on the frozen sets, and on a phone or the emulator: not measured.
- E9 on devhard and at a fixed false-positive rate: not measured.
- Any run on a physical device.
- Any second annotator or user study.

## Size frontier (E9, figure 10)

Measured 2026-11-28 by tpl-forms on the selection data only (generated dev split, devpairs-v2, realdev); the table is `ml/model/py/size/results/pareto.csv` (seed 0 of every point, 57 points) and `seeds.csv` (3 seeds for 12 points); the record is `ml/model/py/size/RESULTS.md`; the figure reads `paper/data/sizefront.csv`, made by `paper/data/make_sizefront.py`. File bytes are the BFW1 file (the `.ms` file of D1 is 7,439,536 bytes). Realdev has 63 clock-time-free values at floor + 17 (budget 105), so one leak is a step of 1/63. The pre-registered pick is `s32-s2.q4` (seed 2 of `s32.q4`, 92,632 bytes; `ml/model/py/size/PREREG.md`). Rows are proposed by tpl-health for r5-arch to adopt or reword.

| Number | Value | Source | In the paper |
|---|---|---|---|
| d1.fp32: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 7,405,740; 96.7 [95.7, 97.6]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `d1.fp32` | figure 10 |
| d1.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 3,705,504; 96.7 [95.7, 97.6]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `d1.fp16` | figure 10 |
| v4096.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 2,656,928; 96.6 [95.6, 97.5]; 0.958; 1/63 | `ml/model/py/size/results/pareto.csv` row `v4096.fp16` | figure 10 |
| e32.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 2,140,896; 96.9 [96.0, 97.8]; 0.953; 2/63 | `ml/model/py/size/results/pareto.csv` row `e32.fp16` | figure 10 |
| p50.s16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 2,100,644; 96.3 [95.1, 97.2]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `p50.s16` | figure 10 |
| d1.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,887,604; 96.7 [95.7, 97.6]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `d1.q8` | figure 10 |
| e16.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,874,652; 96.9 [96.0, 97.7]; 0.957; 2/63 | `ml/model/py/size/results/pareto.csv` row `e16.fp16` | figure 10 |
| v1024.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,870,476; 95.3 [94.1, 96.4]; 0.931; 2/63 | `ml/model/py/size/results/pareto.csv` row `v1024.fp16` | figure 10 |
| d1.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,363,292; 96.9 [96.0, 97.7]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `d1.q4+q8` | figure 10 |
| v4096.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,355,096; 96.6 [95.6, 97.5]; 0.958; 1/63 | `ml/model/py/size/results/pareto.csv` row `v4096.q8` | figure 10 |
| p50.s8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,200,376; 96.3 [95.1, 97.2]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `p50.s8` | figure 10 |
| p75.s16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,182,980; 96.4 [95.3, 97.4]; 0.953; 2/63 | `ml/model/py/size/results/pareto.csv` row `p75.s16` | figure 10 |
| e32.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,105,560; 96.9 [96.0, 97.8]; 0.953; 2/63 | `ml/model/py/size/results/pareto.csv` row `e32.q8` | figure 10 |
| v4096.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,092,940; 96.8 [95.8, 97.7]; 0.959; 1/63 | `ml/model/py/size/results/pareto.csv` row `v4096.q4+q8` | figure 10 |
| d1.t+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,048,700; 95.6 [94.3, 96.8]; 0.935; 2/63 | `ml/model/py/size/results/pareto.csv` row `d1.t+q8` | figure 10 |
| e32.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 974,484; 96.9 [96.0, 97.8]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `e32.q4+q8` | figure 10 |
| e16.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 972,432; 96.9 [96.0, 97.7]; 0.956; 2/63 | `ml/model/py/size/results/pareto.csv` row `e16.q8` | figure 10 |
| d1.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 965,820; 97.0 [96.1, 97.9]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `d1.q4` | figure 10 |
| v1024.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 955,712; 95.3 [94.1, 96.4]; 0.931; 2/63 | `ml/model/py/size/results/pareto.csv` row `v1024.q8` | figure 10 |
| e16.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 906,896; 97.0 [96.1, 97.9]; 0.957; 2/63 | `ml/model/py/size/results/pareto.csv` row `e16.q4+q8` | figure 10 |
| v1024.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 890,180; 94.9 [93.7, 96.1]; 0.931; 2/63 | `ml/model/py/size/results/pareto.csv` row `v1024.q4+q8` | figure 10 |
| p75.s8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 741,532; 96.4 [95.3, 97.4]; 0.953; 2/63 | `ml/model/py/size/results/pareto.csv` row `p75.s8` | figure 10 |
| v4096.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 695,484; 96.7 [95.8, 97.6]; 0.958; 2/63 | `ml/model/py/size/results/pareto.csv` row `v4096.q4` | figure 10 |
| p90.s16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 632,404; 97.0 [96.1, 97.9]; 0.937; 3/63 | `ml/model/py/size/results/pareto.csv` row `p90.s16` | figure 10 |
| e32.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 574,988; 97.0 [96.1, 97.9]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `e32.q4` | figure 10 |
| e16.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 508,424; 97.1 [96.3, 97.9]; 0.957; 2/63 | `ml/model/py/size/results/pareto.csv` row `e16.q4` | figure 10 |
| v1024.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 492,728; 95.2 [94.0, 96.3]; 0.931; 2/63 | `ml/model/py/size/results/pareto.csv` row `v1024.q4` | figure 10 |
| s64.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 477,520; 96.6 [95.7, 97.5]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `s64.fp16` | figure 10 |
| p90.s8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 466,276; 97.0 [96.1, 97.9]; 0.937; 3/63 | `ml/model/py/size/results/pareto.csv` row `p90.s8` | figure 10 |
| d1-t.qat: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 412,792; 96.0 [94.9, 97.1]; 0.951; 2/63 | `ml/model/py/size/results/pareto.csv` row `d1-t.qat` | figure 10 |
| d1.t: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 412,792; 97.1 [96.2, 98.0]; 0.894; 2/63 | `ml/model/py/size/results/pareto.csv` row `d1.t` | figure 10 |
| s32-nokd.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 319,976; 96.0 [94.9, 97.1]; 0.946; 0/63; leaked over seeds 0 to 3/63 | `ml/model/py/size/results/pareto.csv` row `s32-nokd.fp16`; `seeds.csv` | figure 10 |
| s32.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 319,976; 96.3 [95.2, 97.2]; 0.947; 2/63; leaked over seeds 2 to 3/63 | `ml/model/py/size/results/pareto.csv` row `s32.fp16`; `seeds.csv` | figure 10 |
| s64.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 252,476; 96.6 [95.6, 97.6]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `s64.q8` | figure 10 |
| s64.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 186,936; 96.4 [95.4, 97.4]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `s64.q4+q8` | figure 10 |
| s32-nokd.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 171,540; 96.0 [94.9, 97.1]; 0.946; 0/63; leaked over seeds 0 to 3/63 | `ml/model/py/size/results/pareto.csv` row `s32-nokd.q8`; `seeds.csv` | figure 10 |
| s32.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 171,540; 96.0 [94.9, 97.0]; 0.947; 2/63; leaked over seeds 2 to 3/63 | `ml/model/py/size/results/pareto.csv` row `s32.q8`; `seeds.csv` | figure 10 |
| s32l1.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 163,436; 93.8 [92.3, 95.3]; 0.929; 2/63 | `ml/model/py/size/results/pareto.csv` row `s32l1.fp16` | figure 10 |
| s64.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 134,636; 96.7 [95.8, 97.6]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `s64.q4` | figure 10 |
| s32-nokd.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 105,988; 95.8 [94.7, 96.9]; 0.946; 0/63; leaked over seeds 0 to 3/63 | `ml/model/py/size/results/pareto.csv` row `s32-nokd.q4+q8`; `seeds.csv` | figure 10 |
| s32.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 105,988; 95.5 [94.3, 96.5]; 0.947; 1/63; leaked over seeds 1 to 2/63 | `ml/model/py/size/results/pareto.csv` row `s32.q4+q8`; `seeds.csv` | figure 10 |
| s32-nokd.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 92,632; 95.9 [94.8, 97.0]; 0.945; 0/63; leaked over seeds 0 to 3/63 | `ml/model/py/size/results/pareto.csv` row `s32-nokd.q4`; `seeds.csv` | figure 10 |
| s32-q4.qat: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 92,632; 94.5 [93.1, 95.8]; 0.944; 1/63 | `ml/model/py/size/results/pareto.csv` row `s32-q4.qat` | figure 10 |
| s32.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 92,632; 95.4 [94.1, 96.5]; 0.947; 1/63; leaked over seeds 1 to 2/63 | `ml/model/py/size/results/pareto.csv` row `s32.q4`; `seeds.csv` | figure 10 |
| s32l1.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 91,792; 93.7 [92.2, 95.2]; 0.929; 2/63 | `ml/model/py/size/results/pareto.csv` row `s32l1.q8` | figure 10 |
| s32v1k.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 65,116; 89.2 [87.3, 91.1]; 0.903; 3/63 | `ml/model/py/size/results/pareto.csv` row `s32v1k.fp16` | figure 10 |
| s64-t.qat: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 63,932; 95.7 [94.5, 96.9]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `s64-t.qat` | figure 10 |
| s32l1.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 59,028; 93.7 [92.2, 95.1]; 0.926; 2/63 | `ml/model/py/size/results/pareto.csv` row `s32l1.q4+q8` | figure 10 |
| s32l1.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 51,568; 92.3 [90.7, 93.9]; 0.928; 2/63 | `ml/model/py/size/results/pareto.csv` row `s32l1.q4` | figure 10 |
| s32-t.qat: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 45,304; 96.9 [96.0, 97.8]; 0.943; 2/63 | `ml/model/py/size/results/pareto.csv` row `s32-t.qat` | figure 10 |
| s16v1k.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 43,048; 94.7 [93.3, 96.0]; 0.892; 3/63 | `ml/model/py/size/results/pareto.csv` row `s16v1k.fp16` | figure 10 |
| s32v1k.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 36,496; 89.3 [87.3, 91.2]; 0.903; 3/63 | `ml/model/py/size/results/pareto.csv` row `s32v1k.q8` | figure 10 |
| s32v1k.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 28,308; 89.3 [87.4, 91.3]; 0.904; 3/63 | `ml/model/py/size/results/pareto.csv` row `s32v1k.q4+q8` | figure 10 |
| s16v1k.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 24,860; 94.7 [93.3, 96.0]; 0.892; 3/63 | `ml/model/py/size/results/pareto.csv` row `s16v1k.q8` | figure 10 |
| s32v1k.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 20,848; 89.5 [87.7, 91.4]; 0.904; 3/63 | `ml/model/py/size/results/pareto.csv` row `s32v1k.q4` | figure 10 |
| s16v1k.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 16,672; 94.1 [92.6, 95.3]; 0.888; 3/63 | `ml/model/py/size/results/pareto.csv` row `s16v1k.q4+q8` | figure 10 |
| s16v1k.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 14,600; 94.2 [92.7, 95.4]; 0.888; 3/63 | `ml/model/py/size/results/pareto.csv` row `s16v1k.q4` | figure 10 |
| s32-s2.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 92,632; 94.9 [93.6, 96.1]; 0.945; 2/63 | `ml/model/py/size/results/seeds.csv` point `s32.q4` seed 2 | figure 10 |

## Figure 9: variety and app transfer (development data)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Figure 9: E2 A1 k=1, AUC mean and seed range | 0.743 [0.529, 0.854]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 A1 k=2, AUC mean and seed range | 0.878 [0.837, 0.925]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 A1 k=4, AUC mean and seed range | 0.932 [0.923, 0.944]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 A1 k=8, AUC mean and seed range | 0.952 [0.947, 0.955]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 A1 k=12, AUC mean and seed range | 0.956 [0.955, 0.957]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 A1 k=12g, AUC mean and seed range | 0.960 [0.958, 0.961]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=1, AUC mean and seed range | 0.746 [0.537, 0.856]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=2, AUC mean and seed range | 0.836 [0.751, 0.891]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=4, AUC mean and seed range | 0.910 [0.893, 0.933]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=8, AUC mean and seed range | 0.947 [0.940, 0.951]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=12, AUC mean and seed range | 0.953 [0.951, 0.956]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=12g, AUC mean and seed range | 0.958 [0.957, 0.958]; 3 seeds | `ml/loao/results/e2.csv`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO App Store seen, AUC mean and seed range | 0.999 [0.999, 0.999]; 3 seeds; realdev 60 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO App Store unseen, AUC mean and seed range | 0.986 [0.984, 0.987]; 3 seeds; realdev 60 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Settings seen, AUC mean and seed range | 0.999 [0.999, 0.999]; 3 seeds; realdev 41 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Settings unseen, AUC mean and seed range | 0.975 [0.973, 0.977]; 3 seeds; realdev 41 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Files seen, AUC mean and seed range | 0.999 [0.999, 0.999]; 3 seeds; realdev 34 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Files unseen, AUC mean and seed range | 0.977 [0.976, 0.980]; 3 seeds; realdev 34 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Contacts seen, AUC mean and seed range | 0.994 [0.994, 0.994]; 3 seeds; realdev 16 harmless / 3 personal candidates | `ml/loao/results/loao.json`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Contacts unseen, AUC mean and seed range | 0.977 [0.976, 0.977]; 3 seeds; realdev 16 harmless / 3 personal candidates | `ml/loao/results/loao.json`, main `56488c1`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Permissions + Notes seen, AUC mean and seed range | 0.996 [0.995, 0.996]; 3 seeds; realdev 33 harmless / 0 personal candidates | `ml/loao/results/loao2.json`, main `903d0a9`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Permissions + Notes unseen, AUC mean and seed range | 0.990 [0.989, 0.990]; 3 seeds; realdev 33 harmless / 0 personal candidates | `ml/loao/results/loao2.json`, main `903d0a9`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Messaging seen, AUC mean and seed range | 0.998 [0.998, 0.998]; 3 seeds; realdev 3 harmless / 0 personal candidates | `ml/loao/results/loao2.json`, main `903d0a9`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Messaging unseen, AUC mean and seed range | 0.970 [0.968, 0.972]; 3 seeds; realdev 3 harmless / 0 personal candidates | `ml/loao/results/loao2.json`, main `903d0a9`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9 E2 design | k = 1, 2, 4, 8, 12; 12 + grammar is a separate condition; 300,000 training rows per run; 5 evaluation families never trained on | `ml/loao/RESULTS.md`, E2 design, main `b7b6cc6` | `fig-loao` |

## What the 100 KB trees read (figure 14)

One LightGBM 4.7.0 model, the pre-registered s100pc run, seed 0 (`gpu:/workspace/tpl-comms/runs/s100pc-all/model.txt`, sha256 `a8d717e2562d95a767b8793c06c649874386fb3d4c5583e6c8628b48aaf5465b`), dev data only. Gain is LightGBM's split gain on the training data summed over all trees, as a share of the total; it is not causal. Made by `paper/data/make_treesgain.py`, which refuses any other file; the model file is not committed, so `check_figs.py` skips regenerating it.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Gain share, columns, splits: Words next to it, first and last word of its node | 20.6%; 8; 2,894 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |
| Gain share, columns, splits: Neighbour nodes before and after | 15.4%; 144; 4,971 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |
| Gain share, columns, splits: Candidate word identity | 13.5%; 1; 2,260 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |
| Gain share, columns, splits: Shapes of the tokens next to it | 12.2%; 6; 147 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |
| Gain share, columns, splits: Candidate shape, length, capitals | 11.7%; 3; 228 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |
| Gain share, columns, splits: Screen title and span types | 10.3%; 42; 1,175 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |
| Gain share, columns, splits: Counts and capitals of its node | 9.3%; 13; 349 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |
| Gain share, columns, splits: Position inside its node | 2.7%; 4; 154 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |
| Gain share, columns, splits: Own node role and flags | 2.0%; 12; 182 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |
| Gain share, columns, splits: Label and hint words | 1.7%; 5; 145 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |
| Gain share, columns, splits: Bag of words of its own node | 0.6%; 64; 95 | `paper/data/treesgain.csv` (`make_treesgain.py`) | `fig-treesgain` |

## E6 file sizes (figures 4 and 12)

Measured file bytes of the factorized model's network `g` from the committed record on main (#450, dd0bbd1): `ml/model/E6.md` (Sizes paragraph) and `ml/model/e6/PREREG.md` lines 76-77. These replace the "files built so far" row above for the figures. The network alone: no file holds the prior table and the network together, and nothing was run on the emulator or a phone. The 8-bit `.ms` file fails its golden check (2/20 inputs within 5%) and is not claimed. The target of at most 0.26 MB is not met by any measured file. No E6 accuracy is shown. Rows proposed by tpl-health for r5-arch to adopt or reword.

| Number | Value | Source | In the paper |
|---|---|---|---|
| E6 network `g`, MindSpore Lite fp32 file | 838,792 bytes (0.84 MB); 20/20 golden inputs within 5% | `ml/model/E6.md` Sizes; `ml/model/e6/PREREG.md` l.76 | figures 4 and 12 |
| E6 network `g`, ONNX file | 850,131 bytes | same | no |
| Target met by a measured file | no: the smallest claimed file is 838,792 bytes against at most 0.26 MB | same, `PREREG.md` l.77 | figure 4 |

## E6 measured point (figure 1)

The gate record at `0578aabd04bd3e7827000100a686c4aa4bd5ddc3:eval/gates/e6.md` was scored at `a8fa3d9c95b94963c6ba61dffb39feaf093dc672`. This supplements the earlier size-only rows: Figure 1 now includes the measured accuracy, with the network file size only (the prior table is extra). The pre-training target remains a hollow region and both targets were missed.

| Number | Value | Source | In the paper |
|---|---|---|---|
| E6 logit alone, node pairs and measured network size; single frozen evaluation | 56.6% [55.1, 58.1]; 838,792 bytes (0.838792 MB), network only; 1 candidate, 1 seed, scored 1 time | `eval/gates/e6.md` at `0578aab`, Pairs set / Model files; scorer `a8fa3d9` | figure 1 |

## Small-reviewer measured points (figure 1)

Models alone, each scored once by masker at freeze `5fd5a8476e76f70a8775f3eb2869878ca70e232f`.
Sizes are the hash-checked model files, converted to decimal MB, not complete deployments. Intervals are the
reported 95% bootstrap intervals over 545 node pairs; pairs with no core-selected candidate on either side tie.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Trees s100pc alone: node pairs and measured model file | 56.4% [54.9, 57.9]; 99,806 bytes (0.099806 MB) | `eval/gates/small-models.md` at `e87b352`, lines 13 and 62; `paper/data/make_frontier1.py` | figure 1; short figure 3 |
| E9 s32-s2.q4 alone: node pairs and measured model file | 55.3% [53.8, 56.9]; 92,632 bytes (0.092632 MB) | `eval/gates/small-models.md` at `e87b352`, lines 14 and 64; `paper/data/make_frontier1.py` | figure 1; short figure 3 |
| BX alone: node pairs and measured packed model file | 57.0% [55.6, 58.4]; 83,788 bytes (0.083788 MB) | `eval/gates/small-models.md` at `e87b352`, lines 15 and 66; `paper/data/make_frontier1.py` | figure 1; short figure 3 |

## E6 prior table size (figure 4 caption)

From `ml/model/E6.md` (Sizes paragraph): the prior v1 table's values as int8 are 17,457 bytes, plus the word list. This is extra to the 838,792-byte network file `g.ms`; no file holds both. The JSON size of `pi-v1.json` (332,758 bytes in the brief) is in no committed file and is not used. Row proposed by tpl-health for r5-arch.

| Number | Value | Source | In the paper |
|---|---|---|---|
| E6 prior v1: values as int8 (word list not counted) | 17,457 bytes | `ml/model/E6.md` Sizes | figure 4 caption |

## Three ways to about 100 KB (figure 15)

From `ml/bakeoff/LEADERBOARD.md` (D1 held-out reference, newmean-pii nano, trees rows; sizes are the rounded KB/MB printed there, so the byte values are that rounding) and the E9 frontier points already listed under figure 10. Dev sets only: held-out-family AUC pooled over the five held-out families; realdev values leaked of 63 excluding clock times at floor + 17 harmless words, with the threshold set on realdev; trees s100pc and 12 E9 points have 3 seeds (a range is drawn), every other point is one seed. The frozen set is not scored here. BX is omitted from this development figure; its committed results are in `ml/bakeoff/bytes/RESULTS.md`. E6's held-out AUC on these families is not in a committed file and is left out. Made by `paper/data/make_smallrev.py`. Rows proposed by tpl-health for r5-arch to adopt or reword.

| Number | Value | Source | In the paper |
|---|---|---|---|
| D1 reference: file bytes (rounded, .onnx); held-out AUC; realdev leaked | 7,460,000; 0.9571; 2/63 | `ml/bakeoff/LEADERBOARD.md` (see `paper/data/smallrev.csv`) | `fig-smallrev` |
| newmean nano: file bytes (rounded, q4 .onnx); held-out AUC; realdev leaked | 2,600,000; 0.8064; 2/63 | `ml/bakeoff/LEADERBOARD.md` (see `paper/data/smallrev.csv`) | `fig-smallrev` |
| s100pc: file bytes (rounded, .bfgb); held-out AUC; realdev leaked | 99,900; 0.9685; 0/63 | `ml/bakeoff/LEADERBOARD.md` (see `paper/data/smallrev.csv`) | `fig-smallrev` |
| s100pc: 3 seeds (0, 1, 2), same data and parameters; held-out AUC range; realdev leaked per seed | 0.9652 to 0.9685 (seed 0: 0.9685); 0/63, 0/63, 0/63 | `ml/bakeoff/trees/RESULTS.md` "Seeds of s100pc" (pin f1b50e2, budget 105) | figure 15 |
| s100nopi: file bytes (rounded, .bfgb); held-out AUC; realdev leaked | 99,800; 0.9738; 1/63 | `ml/bakeoff/LEADERBOARD.md` (see `paper/data/smallrev.csv`) | `fig-smallrev` |
| t100b: file bytes (rounded, .bfgb + prior); held-out AUC; realdev leaked | 432,600; 0.9759; 0/63 | `ml/bakeoff/LEADERBOARD.md` (see `paper/data/smallrev.csv`) | `fig-smallrev` |
| s50nopi: file bytes (rounded, .bfgb); held-out AUC; realdev leaked | 49,900; 0.9676; 1/63 | `ml/bakeoff/LEADERBOARD.md` (see `paper/data/smallrev.csv`) | `fig-smallrev` |
| s32-nokd.q4+q8: held-out AUC range over 3 seeds | 0.938 to 0.946 | `ml/model/py/size/results/seeds.csv` | figure 15 |
| s32-nokd.q4: held-out AUC range over 3 seeds | 0.936 to 0.945 | `ml/model/py/size/results/seeds.csv` | figure 15 |

## The House Rules rule (formula appendix and its figure)

Development data only: devhard (`eval/devhard` at `70e612c`, 33 realdev layouts x 20 variants, 9,685 candidates,
1,125 personal), realdev, and recorded agent sessions; E6 run F-e6-full-v1-s0 (core `d13af77`) per-candidate
`logit` and `g`. Leave-one-app-out over devhard's five apps; values leaked excluding clock times, of 1,260, scored by
`eval/src/testset/cli.ts --dir devhard --budget B` (core at `15d1b0c`). Pre-registered as `ml/formula/PREREG.md`
(constants sha256 `59669e01...1ad35`, commit `f7f3553`) before its one frozen-set score. Made by
`ml/formula/fit.py` and `curve.py` (`ml/formula/RESULTS.md`); figure data by `paper/data/make_formula.py` from
`ml/formula/results/`. **Not from a clone**: E6's per-candidate scores and the session recordings are on the team's
machine only. Rows proposed by r3-prior for r5-arch.

| Number | Value | Source | In the paper |
|---|---|---|---|
| devhard candidates; personal; by slot kind (personal) | 9,685; 1,125; input 80 (80), prose 6,105 (565), row 120 (0), static 3,380 (480) | `ml/formula/RESULTS.md` "Inputs" | formula |
| Budgets of the curve (harmless words hidden; 1020 is the floor's own); values in all | 1020, 1070, 1120, 1220, 1420; 1,260 | `ml/formula/results/devhard-loao-curve.csv`; `paper/data/formula.csv` | formula, `fig-formula` |
| Floor alone, values leaked at the five budgets | 308, 308, 308, 308, 308 | same file, rows `floor` | formula, `fig-formula` |
| Floor + E6 as trained, at the five budgets; mean | 306, 291, 265, 203, 176; 248.2 | same file, rows `e6`; `ml/formula/RESULTS.md` | formula, `fig-formula` |
| Floor + E6 reweighted with one weight, at the five budgets; mean | 295, 244, 244, 230, 169; 236.4 | same file, rows `w0-e0-noff` | formula, `fig-formula` |
| Floor + the rule (term 1, omega 2), at the five budgets; mean | 295, 245, 244, 210, 154; 229.6 | same file, rows `w2-e0-noff` | formula, `fig-formula` |
| Ablation: all three terms; without term 1; without term 2; without term 3 (means) | 231.2; 236.0; 231.2; 229.6 | `ml/formula/RESULTS.md` "Ablation" | formula |
| Fitted weights per slot kind with 95% bootstrap intervals (33 layouts, 1,000 resamples) | input 0.77 [-0.48, 3.82], prose 2.01 [1.51, 2.89], row 5.89 [2.57, 8.17], static 2.10 [1.72, 2.64] | `ml/formula/results/fit-devhard.json`; `ml/formula/constants.json` | formula, `fig-formula` |
| Context weight alpha of the rule; one weight for every kind (omega 0) and its alpha; E6's own prior weight | 0.90; 2.05 and 0.92; 0.393 | `fit-devhard.json`; `fit-devhard-onebeta.json`; E6's `config.json` (`beta_final`) | formula, `fig-formula` |
| Fraction of text-node exposures of each kind in the acted-on subtree (r_kappa; one exposure per text node per step): row, static, prose, input | 359/3,045 = 0.118; 836/13,237 = 0.063; 168/3,441 = 0.049; 0/1,107 | `ml/formula/costs.csv` (`costs.py` over 376 recorded sessions, 2,035 steps) | formula |
| Term 3 at omega 2, means for eta 0, 10, 100, 1000 | 229.6, 231.2, 235.8, 237.6 | `ml/formula/results/devhard-loao-curve.csv` | formula |
| Device term: devhard candidates with chrome evidence (k- > 0), of them personal | 320, 0 | `ml/formula/RESULTS.md` | formula |
| realdev at the floor's budget 51: floor; floor + E6; floor + rule (of 63 excl. clock times); personal candidates on realdev | 3/63; 2/63; 1/63; 9 of 444 | `ml/formula/RESULTS.md` "Check on realdev" | formula |
| Registered frozen score: scoring core; budget (the floor's harmless words hidden at that core); primary endpoint | `a8fa3d9`; 57 of 584; values leaked excluding clock-time-only dates, of 160, strictly fewer than floor + E6 | `ml/formula/PREREG.md` "The command", "The test"; row "E6, frozen set: the floor at `a8fa3d9`" above | formula |
| Timing against E6: E6's frozen and pairs aggregates shared; on main; constants committed; gap; grid in our notes (not in git) | 21:53 EET; 21:54 (`eval/gates/e6.md`, merge `0578aab`); 22:26 (`f7f3553`); 32 minutes; 20:40 | `ml/formula/PREREG.md` "Timing and exposure" (21:53, 20:40); `git log --first-parent main --format=%ci -- eval/gates/e6.md` (21:54:10); `git log -1 --format=%ci f7f3553` (22:26:49) | formula |
| Frozen score of the rule: date; core; code and constants | 2026-11-29 02:06 EET; `a8fa3d9`; `5ce4aa1` | `eval/gates/formula.md`:1, :21-22 | formula |
| Frozen set, matched at 57 of 584: floor + E6 (t); floor + the rule (t); primary, values leaked excl. clock times | 9/160 (t = 0.9083531145135755, 0.908); 8/160 (t = 0.9788579504119117, 0.979); success by one value | `eval/gates/formula.md`:3-4, :53-54 | formula (`formula-frozen`, claim) |
| Frozen set, matched at 57: all types; free text; common-word names, for floor + E6 and floor + the rule; floor alone | 28/179, 9/79, 4/26 and 27/179, 8/79, 3/26; floor 11/160, 30/179, 11/79, 6/26, 57/584 | `eval/gates/formula.md`:52-54 | formula |
| Frozen set at t = 0.5 (descriptive): floor + E6; floor + the rule; the rule's harmless words over the floor | 8/160, 27/179, 8/79, 3/26, 59/584; 7/160, 26/179, 7/79, 2/26, 74/584; 74 - 57 = 17 | `eval/gates/formula.md`:55-56 | formula |
| Matched points: values leaked by one and not the other | one name hidden by the rule and leaked by E6; every other leak the same | `eval/gates/formula.md`:58-60 | formula |
| Pairs set: node pairs, model alone, E6 and the rule; with the floor | 56.6 [55.1, 58.1] each; 64.1 [62.1, 66.1] each; identical in every column | `eval/gates/formula.md`:66-71 | formula |
| One or two values on the test set: noise statement | within noise | `docs/EVAL.md`:239 | formula |


## E8b attacker table replay

Committed development views and cached replies only; no attacker inference or new scoring against frozen sets.
The current CPU question/scoring code regenerates each entire table file byte-identically before checking the
floor's recovery and harmless-word cost below. Values exclude clock-time-only dates, as in those tables.

| Number | Value | Source | In the paper |
|---|---|---|---|
| E8b realdev attacker tables: floor recovery and cost | 1/63 recovered; 0/60 hidden recovered; 51/571 harmless hidden | `ml/attack/results/realdev/tables.md`, tables 1 and 2; replay of adjacent `views.json.gz` and shared `ml/attack/results/replies.jsonl.gz` | reproducibility |
| E8b devhard attacker tables: floor recovery and cost | 95/291 recovered; 0/190 hidden recovered; 1020/11420 harmless hidden | `ml/attack/results/devhard/tables.md`, tables 1 and 2; replay of adjacent `views.json.gz` and shared `ml/attack/results/replies.jsonl.gz` | reproducibility |

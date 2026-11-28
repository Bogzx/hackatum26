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
| Word list: what the phone ships (at `c5c711a`) | English 7,646 (4,577 words + 3,069 inflections), German 4,677, Polish 4,866, interface words 435, words of the stock apps' strings 2,507 | the header comment of each `core/src/data/words_*.ts` | read side |
| Stock apps whose interface words are on the list | 33 | `core/data/README.md` (`words_platform.ts`) | read side |
| Reviewer: candidates per screen, ids per candidate | 48; 64 | `core/src/pii-encode.ts` `MAX_CANDIDATES`; `ml/model/ENCODING.md` | read side |

## Model (sections 3 and 5)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Target for the factorized model | at most 0.26 MB (a tenth of the 2.6 MB of newmean-pii nano), 84% or more on node pairs (newmean-pii nano scores 84.2) | a design target fixed on 2026-11-28 before training, not a result; the two reference values are in `docs/EVAL.md` | abstract, model, `fig-model` (the hollow bar) |
| Unfactorized model: parameters; embedding share | 1,850,114 = embedding 8192 x 128 (1,048,576) + positions 64 x 128 (8,192) + 4 layers x 198,272 + head 258 | counted from `ml/model/py/train.py` `class D1` with `--layers 4 --width 128`, vocab 8192 (`ml/model/ENCODING.md`), feed-forward 4 x width | model ("1.85 million", "1.05 million") |
| Unfactorized model: file size | 7,439,536 bytes (1,850,114 x 4 = 7,400,456 bytes of weights) | `paper/data/e3-phone.md` row 1. **Not from a clone**: `pii.ms` is not committed and no release holds it; the audit found local copies of that size | model, `tab-model`, `tab-phone` |
| Unfactorized model drawn in the model figure: file size | 7.44 MB (`.ms`), run D1 R1c (v9) | `ml/bakeoff/LEADERBOARD.md` at main `7c6c5ef`, row "D1 R1c (v9)", column of file sizes; the figure reads it from `paper/data/model.csv` (`size_unfact`) | `fig-model` (the solid bar and the caption) |
| Factorized model: files and results | see "E6 file sizes" and "Factorized model on the frozen sets (E6)" below | `ml/model/E6.md`, `ml/model/e6/PREREG.md`, `eval/gates/e6.md` | `e6`, `model`, abstract |

## Frozen test set (`eval/testset/`, 308 nodes, 55 screens, 10 apps)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Private values / harmless words / common-word names | 179 / 584 / 26 | `eval/testset/METHOD.md` "The test set"; `docs/EVAL.md` table "How the sets were built" | intro, method |
| Scored nodes with / without a private value | 150 / 158 | `eval/testset/METHOD.md` "What is scored" | method |
| Values by kind | 54 names, 48 dates and times, 21 amounts, 17 phones, 9 IBANs, 6 organisations, 6 IDs, 5 addresses, 4 secrets, 4 sensitive phrases, 3 emails, 2 cards | `eval/testset/METHOD.md` "Labels" | method |
| Free-text values | 79 | `docs/EVAL.md` "What is measured" | method |
| `nodes.jsonl` sha256 | `56c5c57f...dec6c` | `docs/EVAL.md`; pinned in `eval/test/testset.test.ts` | no |
| Floor at the freeze | 22/179 leaked, 13/26 names, 81/584 hidden | `eval/testset/METHOD.md` "The floor" | results (the floor) |
| Floor on main `a6ca133` | 12/179 leaked (all free text), 7/26 names, 78/584 hidden | `docs/EVAL.md` "The floor over time"; `cd eval && npm run testset:score -- --types free-text` | intro, results (the floor) |
| Kinds of the 12 leaks | 7 names, 3 sensitive phrases, 1 ID, 1 address | `docs/EVAL.md` "The floor over time" | results (the floor) |
| Floor + baselines at matched over-masking (<= 78 hidden) | best 6/179 (GLiNER2, label context, 1.23 GB); full table | `docs/EVAL.md` "Test set, floor + model at matched over-masking"; `npm run testset:board -- <preds dir> --types free-text` | `tab-matched` (every row copied from that table) |
| Qwen3-8B judge at threshold 0.5, floor + model | 0/179 leaked, 237/584 hidden (237/78 = 3.04 times the floor) | `docs/EVAL.md`, paragraph under that table | results (what a detector adds) |
| GLiNER2 (span) at threshold 0.5, floor + model | 3/179 leaked, 100/584 hidden | same paragraph | results (what a detector adds) |
| Floor + Qwen3-8B judge at matched over-masking, any context | 12/179, the same as the floor alone | `docs/EVAL.md`, same table | abstract |
| Judge model size | 16.38 GB bf16; "8-billion-parameter" | `docs/EVAL.md` size column; the model's name (Qwen3-8B, `ml/README.md` "Systems"). The exact count 8.19 B is in a **run report** only and is not used | abstract, results (what a detector adds), `model` |
| The run table 2 lacks: floor + GLiNER-PII large, whole screen | 10/179 leaked, 6/26 names, with the rules at `0f7f713` (floor 12/179, 87/584 hidden; budget 87). `docs/EVAL.md` lists 23 of the 24 runs at `a6ca133` and not this one | `ml/baselines/RESULTS.md` section 1, row `gliner-large-screen`; `ml/baselines/preds/tables/board-floor-free.md` | results (what a detector adds) |
| Leak counts of table 2's rows at `0f7f713` (budget 87) | the same as at `a6ca133` (budget 78) for every row of table 2 | `ml/baselines/RESULTS.md` section 1, column "floor+model at 87", compared row by row with table 2 | results (what a detector adds) |
| Judge's matched threshold, floor + model | rounds to 1.000 in all three inputs, on the test set (budget 87, `0f7f713`) and on the development set (budget 88, `f1b50e2`) | `ml/baselines/RESULTS.md` sections 1 and 4, threshold columns | `where`, `app-dev` |
| Floor + R0 (hand rules) | 5/179, 0/26 names, 104/584 hidden; no operating point at the floor's budget | `docs/EVAL.md` "At R0's operating point"; `npm run testset:board -- <dir> --budget 104` | results (what a detector adds), `tab-r0` (every row copied from that table) |

## Pairs set (`eval/pairs/`, 650 pairs)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Pairs: all / node / word; node by range L / R / S; unseen | 650 / 545 / 105; 210 / 210 / 125; 125 | `eval/pairs/README.md` "Pairs per value" | intro (650, 545), method |
| Strings: all; two-word names / one-word names / businesses / unseen | 105; 30 / 30 / 20 / 25 | `eval/pairs/README.md` "Values" | method |
| Bootstrap | 1,000 resamples, fixed seed, 95% | `eval/pairs/README.md` "Scorer" | method |
| `nodes.jsonl` sha256 | `da2d13f5...bf912` | `docs/EVAL.md` | no |
| Text-only systems on node pairs | exactly 50.0 [50.0, 50.0] | `docs/EVAL.md` "Pairs set, pairwise accuracy" (GLiNER, GLiNER2, newmean, PrivacyGuard, span alone) | abstract, intro, `tab-pairs` |
| Qwen3-8B judge, whole screen, node pairs | 94.1 [92.3, 96.0]; L 93.3, R 99.5, S 86.4, unseen 92.8 | `docs/EVAL.md`, same table; `npm run pairs:score -- --pred <name>=<file>` | abstract, `tab-pairs` |
| Every other row of table 4 (12 rows, 7 columns) | copied cell for cell | `docs/EVAL.md` "Pairs set, pairwise accuracy (system alone)" | `tab-pairs`, results (does a detector use the screen) |
| Floor on node pairs | 49.8 [49.5, 50.0] | same table; `npm run pairs:score` | `tab-pairs` |
| Pairs fully right at threshold 0.5, best system | 49.9% (newmean-pii large, whole screen) | `docs/EVAL.md` "Limits", "What a pairwise score does not show" | results (does a detector use the screen) |
| Systems in the comparison | 10 detectors | `ml/README.md` "Systems" (10 keys) | method |
| Runs in the comparison | 24 (10 systems x span / screen / label where the system takes context) | `ml/baselines/preds/README.md` (table of directories); the 24 files of `ml/baselines/preds/frozen/` | results (what a detector adds), `app-dev` |

## Development set (`eval/realdev/`)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Nodes / screens / apps / private values / harmless words | 234 / 33 / 13 / 76 / 571 | `eval/realdev/README.md`; `cd eval && npm run realdev:score` | method |
| Scored nodes with / without a private value | 56 / 178 | `eval/src/keys/RESULTS.md` (all 234 labels) | `shortcuts` |
| Development-set floor before clock times were readable (`c5c711a`) | 4/76 leaked, 3/7 common-word names, 63/571 harmless words hidden | ran `cd eval && npm ci && npm run realdev:score` on 2026-11-28 18:50 EET at `c5c711a` in the paper worktree. The same at `e89b9a9` (audit), `53e311a` and `3d751e5` (the two result files below, which record 4/76 and 63/571). Older floors hid more: 91/571 at `a927a06` (`eval/realdev/README.md`) | `shortcuts` |
| Floor on the development set at `9c821a1` | 22/76 leaked, 3/7 common-word names, 63/571 harmless words hidden | ran `cd eval && npm run realdev:score -- --leaks` on 2026-11-28 19:42 EET at `9c821a1`; `paper/repro/check.py` re-measures it. Clock times are readable since `82f3b4e` (pull request #337) and the set still labels them DATE: the leak list has 18 DATE values that hold a clock time (13 a time alone, 5 with a day and month) and the 4 values that leaked before (3 names, 1 sensitive phrase) | `shortcuts` |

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
| Exempting keyed text from the floor at `9c821a1` | 57/76 leaked, 51/571 hidden (floor: 22/76, 63/571) | `paper/repro/check.py` at `9c821a1` on 2026-11-28 (it runs `analyze` of `eval/src/keys/analyze.ts`, as `npx tsx src/keys/main.ts` does) | `shortcuts` |
| Hiding all text without a key, on top of the floor at `9c821a1` | 7/76 leaked, 341/571 hidden | same run of `paper/repro/check.py` | `shortcuts` |
| Leave-one-app-out choice | the unchanged floor in all 13 folds | `eval/src/keys/RESULTS.md`; the same at `9c821a1` (`paper/repro/check.py`) | `shortcuts` |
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

From `ml/attack/RESULTS.md` and `ml/attack/results/tables.md` (on main since `5f5aefe`, pull request #378):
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
| Paired comparison on values both hide: attributes, detector's view against the floor's | more right on the detector's view in every row that hides anything; 1 to 6 net, of 5 to 39 values; one row (GLiNER2 matched, 0 against 6) below 0.05 on a two-sided sign test, uncorrected | `ml/attack/results/tables.md` Table 3; `ml/attack/RESULTS.md` finding 4 | `infer`, `app-infer` |
| Detector hits traced to a repeat on the screen | 2 (`Leonie`, `Mateo Fernández`) | `ml/attack/RESULTS.md` finding 2 | `infer`, `app-infer` |
| Attacker on raw screens | 71/76 values, 36/47 attributes, 1/5 magnitudes | same file, "Limits" | `infer`, `app-infer` |
| Linkage | not measured | same file, "Limits" | `infer`, `app-infer`, limits |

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
| Development set, floor plus model "R1" | run report: floor 4/76, 3/7, 105/571 hidden and floor + R1 2/76, 1/7, 115/571. The floor commit of that run was not recorded; today's floor hides 63/571 (row above), so the 105 and the 115 do not describe today's rules | **run report**, and **not from a clone**: R1's prediction file is not committed, and which run is "R1" is not recorded | no |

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
| Abstract variants behind `small-outcome` (hidden while it is "pending"): the reviewers' sizes | boosted trees 99.9 KB (`.bfgb`); two-layer transformer at 4 bits 92,632 bytes (92.6 KB); the model they are compared with on development data 7.4 MB (7.46 MB onnx, 7,405,740 bytes BFW1); the byte-level model's size and every frozen-set number are TBD in the text | `ml/bakeoff/LEADERBOARD.md` rows "trees s100pc" and "D1 held-out reference"; `ml/model/py/size/results/pareto.csv` rows `s32-nokd.q4`, `d1.fp32` | abstract (`holds`, `fails` variants only) |

## Not measured (say so in the text)

- The restore policy against a language model that is given injected instructions: not measured. The bounded
  worst-case search is in "Worst-case restore" above.
- Layout variety vs transfer (experiment E2): no result yet.
- The factorized model (E6): its ablations, further seeds, a score at the floor's own budget, and any run on the
  emulator or a phone.
- Any run on a physical device.
- Any second annotator or user study.

## Size frontier (E9, figure 10)

Measured 2026-11-28 by tpl-forms on the selection data only (generated dev split, devpairs-v2, realdev); one seed per student. The record is `ml/model/py/size/RESULTS.md` and `results/pareto.csv`; the figure reads `paper/data/sizefront.csv`, made by `paper/data/make_sizefront.py`. File bytes are the BFW1 file (the `.ms` file of D1 is 7,439,536 bytes). Realdev has 63 clock-time-free values, so one leak is a step of 1/63. Rows are proposed by tpl-health for r5-arch to adopt or reword.

| Number | Value | Source | In the paper |
|---|---|---|---|
| d1.fp32: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 7,405,740; 96.7 [95.7, 97.6]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `d1.fp32` | figure 10 |
| d1.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 3,705,504; 96.7 [95.7, 97.6]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `d1.fp16` | figure 10 |
| d1.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,887,604; 96.7 [95.7, 97.6]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `d1.q8` | figure 10 |
| v1024.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,870,476; 95.3 [94.1, 96.4]; 0.931; 2/63 | `ml/model/py/size/results/pareto.csv` row `v1024.fp16` | figure 10 |
| d1.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,363,292; 96.9 [96.0, 97.7]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `d1.q4+q8` | figure 10 |
| d1.t+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 1,048,700; 95.6 [94.3, 96.8]; 0.935; 2/63 | `ml/model/py/size/results/pareto.csv` row `d1.t+q8` | figure 10 |
| d1.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 965,820; 97.0 [96.1, 97.9]; 0.955; 1/63 | `ml/model/py/size/results/pareto.csv` row `d1.q4` | figure 10 |
| v1024.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 955,712; 95.3 [94.1, 96.4]; 0.931; 2/63 | `ml/model/py/size/results/pareto.csv` row `v1024.q8` | figure 10 |
| s64.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 477,520; 96.6 [95.7, 97.5]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `s64.fp16` | figure 10 |
| d1.t: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 412,792; 97.1 [96.2, 98.0]; 0.894; 2/63 | `ml/model/py/size/results/pareto.csv` row `d1.t` | figure 10 |
| s32-nokd.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 319,976; 96.0 [94.9, 97.1]; 0.946; 0/63 | `ml/model/py/size/results/pareto.csv` row `s32-nokd.fp16` | figure 10 |
| s32.fp16: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 319,976; 96.3 [95.2, 97.2]; 0.947; 2/63 | `ml/model/py/size/results/pareto.csv` row `s32.fp16` | figure 10 |
| s64.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 252,476; 96.6 [95.6, 97.6]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `s64.q8` | figure 10 |
| s64.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 186,936; 96.4 [95.4, 97.4]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `s64.q4+q8` | figure 10 |
| s32-nokd.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 171,540; 96.0 [94.9, 97.1]; 0.946; 0/63 | `ml/model/py/size/results/pareto.csv` row `s32-nokd.q8` | figure 10 |
| s32.q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 171,540; 96.0 [94.9, 97.0]; 0.947; 2/63 | `ml/model/py/size/results/pareto.csv` row `s32.q8` | figure 10 |
| s64.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 134,636; 96.7 [95.8, 97.6]; 0.952; 2/63 | `ml/model/py/size/results/pareto.csv` row `s64.q4` | figure 10 |
| s32-nokd.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 105,988; 95.8 [94.7, 96.9]; 0.946; 0/63 | `ml/model/py/size/results/pareto.csv` row `s32-nokd.q4+q8` | figure 10 |
| s32.q4+q8: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 105,988; 95.5 [94.3, 96.5]; 0.947; 1/63 | `ml/model/py/size/results/pareto.csv` row `s32.q4+q8` | figure 10 |
| s32-nokd.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 92,632; 95.9 [94.8, 97.0]; 0.945; 0/63 | `ml/model/py/size/results/pareto.csv` row `s32-nokd.q4` | figure 10 |
| s32.q4: file bytes; node pairs % [95%]; held-out AUC; realdev leaked | 92,632; 95.4 [94.1, 96.5]; 0.947; 1/63 | `ml/model/py/size/results/pareto.csv` row `s32.q4` | figure 10 |

## Figure 9: variety and app transfer (development data)

| Number | Value | Source | In the paper |
|---|---|---|---|
| Figure 9: E2 A1 k=1, AUC mean and seed range | 0.743 [0.529, 0.854]; 3 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 A1 k=2, AUC mean and seed range | 0.878 [0.837, 0.925]; 3 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 A1 k=4, AUC mean and seed range | 0.932 [0.923, 0.944]; 3 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 A1 k=8, AUC mean and seed range | 0.952 [0.947, 0.955]; 3 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 A1 k=12, AUC mean and seed range | 0.956 [0.955, 0.957]; 2 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 A1 k=12g, AUC mean and seed range | 0.960 [0.958, 0.961]; 3 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=1, AUC mean and seed range | 0.746 [0.537, 0.856]; 3 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=2, AUC mean and seed range | 0.836 [0.751, 0.891]; 3 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=4, AUC mean and seed range | 0.910 [0.893, 0.933]; 3 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=8, AUC mean and seed range | 0.947 [0.940, 0.951]; 3 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=12, AUC mean and seed range | 0.953 [0.951, 0.956]; 2 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: E2 D1 k=12g, AUC mean and seed range | 0.958 [0.957, 0.958]; 3 seeds | `ml/loao/results/e2.csv`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO App Store seen, AUC mean and seed range | 0.999 [0.999, 0.999]; 2 seeds; realdev 60 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO App Store unseen, AUC mean and seed range | 0.987 [0.987, 0.987]; 1 seed; realdev 60 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Settings seen, AUC mean and seed range | 0.999 [0.999, 0.999]; 2 seeds; realdev 41 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Settings unseen, AUC mean and seed range | 0.977 [0.977, 0.977]; 1 seed; realdev 41 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Files seen, AUC mean and seed range | 0.999 [0.999, 0.999]; 2 seeds; realdev 34 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Files unseen, AUC mean and seed range | 0.980 [0.980, 0.980]; 1 seed; realdev 34 harmless / 0 personal candidates | `ml/loao/results/loao.json`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Contacts seen, AUC mean and seed range | 0.994 [0.994, 0.994]; 2 seeds; realdev 16 harmless / 3 personal candidates | `ml/loao/results/loao.json`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9: LOAO Contacts unseen, AUC mean and seed range | 0.977 [0.977, 0.977]; 1 seed; realdev 16 harmless / 3 personal candidates | `ml/loao/results/loao.json`, main `b7b6cc6`; `python3 paper/data/make_loao.py` | `fig-loao` |
| Figure 9 E2 design | k = 1, 2, 4, 8, 12; 12 + grammar is a separate condition; 300,000 training rows per run; 5 evaluation families never trained on | `ml/loao/RESULTS.md`, E2 design, main `b7b6cc6` | `fig-loao` |

## What the 100 KB trees read (figure 14)

One LightGBM 4.7.0 model, the pre-registered s100pc run, seed 0 (`gpu:/workspace/tpl-comms/runs/s100pc-all/model.txt`, sha256 `a8d717e2562d95a767b8793c06c649874386fb3d4c5583e6c8628b48aaf5465b`), dev data only. Gain is LightGBM's split gain on the training data summed over all trees, as a share of the total; it is not causal. Made by `paper/data/make_treesgain.py`, which refuses any other file; the model file is not committed, so `check_figs.py` skips regenerating it. Rows proposed by tpl-health for r5-arch to adopt or reword.

| Number | Value | Source | In the paper |
|---|---|---|---|
| Gain share, columns, splits: Words next to it, first and last word of its node | 20.6%; 8; 2,894 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |
| Gain share, columns, splits: Neighbour nodes before and after | 15.4%; 144; 4,971 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |
| Gain share, columns, splits: Candidate word identity | 13.5%; 1; 2,260 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |
| Gain share, columns, splits: Shapes of the tokens next to it | 12.2%; 6; 147 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |
| Gain share, columns, splits: Candidate shape, length, capitals | 11.7%; 3; 228 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |
| Gain share, columns, splits: Screen title and span types | 10.3%; 42; 1,175 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |
| Gain share, columns, splits: Counts and capitals of its node | 9.3%; 13; 349 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |
| Gain share, columns, splits: Position inside its node | 2.7%; 4; 154 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |
| Gain share, columns, splits: Own node role and flags | 2.0%; 12; 182 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |
| Gain share, columns, splits: Label and hint words | 1.7%; 5; 145 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |
| Gain share, columns, splits: Bag of words of its own node | 0.6%; 64; 95 | `paper/data/treesgain.csv` (`make_treesgain.py`) | figure 14 |

## E6 file sizes (figures 4 and 12)

Measured file bytes of the factorized model's network `g` from the committed record on main (#450, dd0bbd1): `ml/model/E6.md` (Sizes paragraph) and `ml/model/e6/PREREG.md` lines 76-77. These replace the "files built so far" row above for the figures. The network alone: no file holds the prior table and the network together, and nothing was run on the emulator or a phone. The 8-bit `.ms` file fails its golden check (2/20 inputs within 5%) and is not claimed. The target of at most 0.26 MB is not met by any measured file. No E6 accuracy is shown. Rows proposed by tpl-health for r5-arch to adopt or reword.

| Number | Value | Source | In the paper |
|---|---|---|---|
| E6 network `g`, MindSpore Lite fp32 file | 838,792 bytes (0.84 MB); 20/20 golden inputs within 5% | `ml/model/E6.md` Sizes; `ml/model/e6/PREREG.md` l.76 | figures 4 and 12 |
| E6 network `g`, ONNX file | 850,131 bytes | same | no |
| Target met by a measured file | no: the smallest claimed file is 838,792 bytes against at most 0.26 MB | same, `PREREG.md` l.77 | figure 4 |

# Recheck the paper's numbers

From the repository root, with Python 3.10+, Node.js 24+ and npm on `PATH`:

```sh
nice -n 15 python3 paper/repro/check.py
```

Each Number / Value / Source row in `paper/NUMBERS.md` gets an `OK`, `DIFF` or
`SKIP` line, followed by totals. Exit status is 1 when any row differs or a
computation fails, otherwise 0. Zero does not establish complete coverage:
read the SKIP reasons. No matching rows gives `0 OK, 0 DIFF, 0 SKIP`.

```sh
python3 paper/repro/check.py --only 'development set'
python3 paper/repro/check.py --only 'Worst-case restore'
python3 paper/repro/check.py --only 'What the cloud can still infer'
```

`--only` matches a case-insensitive substring of Number, section or Source.
The checker uses Python's standard library and the repository's CPU scorers.
If eval's local `tsx` is absent, it installs the locked dependencies with
`npm ci --ignore-scripts --no-audit --no-fund`. That is its only network
operation. Missing Node/npm skips checks that need them; Python-only checks,
including E8 replay, remain available. It never invokes a model or a GPU.

## What the checks establish

- Constants, generation cutoffs and shipped word tokens are read from code.
  The stock-app count checks the committed extraction header, not HAP extraction.
- The unfactorized model's parameter count is calculated from its constructor
  and dimensions without Torch or allocated weights. Constructor changes fail
  the formula guard.
- Current development-set and key-policy rows remeasure the current checkout.
  A date or commit in their label does not suppress drift: these were the
  original live checks. A DIFF can mean the masker changed after measurement.
- Explicit historical rows use registered local Git revisions in temporary
  directories. The working tree is never switched. Missing history in a shallow
  clone gives SKIP; the checker does not fetch it. Read-only snapshots include
  the cited core and scorer together, because newer scorers can depend on newer
  core exports.
- E1 expands only `ml/baselines/preds/realdev/*.jsonl.gz`, then runs the repo's
  `npm run -s realdev:score` at core/scorer `f1b50e2`, with budget 88. It compares
  all 97 output rows with the committed score table, using column names rather
  than column positions. Control-label ids are independently regenerated at
  that revision. Aggregate counts use the named model rows in `paper.typ` and
  the prediction inventory. Model sizes and GPU names are marked as metadata
  checks; model weights and training hardware are not remeasured.
- E1 word scores use `python -m paper.word_auc` on all 24 committed realdev
  predictions, including the repo's bootstrap intervals. Every resulting row
  is compared to the committed table before ledger summaries are checked. The
  ledger's qualitative pointer to selected table cells stays SKIP, with a note
  that the underlying table was checked.
- B8 uses `wordRecords`, `pools`, `recurAll` and `rates` on realdev/train-real at
  core/scorer `3d751e5`. It does not invoke `recur/main.ts`, whose session section
  reads private dumps. The two coherent-run rows instead compare the ledger
  with `eval/src/recur/RESULTS.md` and explicitly say **committed-result
  transcription only**.
- E7 runs `npm run -s exfil:worstcase` on CPU with the cited historical cores
  `e89b9a9` and `8fe6140`. It uses the evaluator and fixture helpers at
  `9c821a1`, before the restore approval API changed. For the original results
  it also restores `core/test/support/private.ts` at `e89b9a9`: those counts
  have 27 canaries per scenario, whereas today's fixture has 23. A third run
  checks the ledger's later rerun with the current 23-canary fixture. These
  are historical reproductions, not claims about today's restore policy.
  A fourth run covers the rows marked `(at d67c242)`: the same command with
  that commit's own core, canaries, fixtures and E7 harness, as
  `RESULTS-e7.md` asks. The supplementary grouped-approval probe is not rerun
  and stays SKIP.
- E8 expands the committed views and replies, runs `python -m attack.questions`
  and `python -m attack.score`, and requires the output to equal
  `ml/attack/results/tables.md` byte for byte. All 13 E8 rows are covered,
  including the exact paired sign test and replay evidence for the two named
  repeat examples. Its section-level GPU provenance mark describes generating
  new views/replies; these registered checks only replay the committed bundles.
  No attacker model is loaded, and the historic view leak counts are not a
  rescore of today's masker.

Output notes distinguish computed values, metadata and report transcription.
The registry never executes commands from Markdown. Frozen-test and pairs-set
rows are always `SKIP frozen set: masker re-scores`, before any reader or
registered check runs, including E8. Their data and predictions are not opened.
Ordinary `run report`, `not from a clone`, design-target and TBD rows stay SKIP.
Unknown rows remain `SKIP no check yet` rather than silently passing.

Numeric comparisons ignore thousands separators and insignificant decimal
zeros. Unit-bearing scalar rows check units too; examples and metadata strings
use exact text checks. This audits the ledger's numbers and stated sources;
it is not a general proof of qualitative prose or all Typst table cells.

## Runtime and failure handling

The checker sets Unix niceness to at least 15, disables CUDA/HIP visibility,
sets one OpenMP thread and limits the Node heap to 1536 MiB. Subprocesses share
one 270-second wall-clock deadline. Default command timeout is 90 seconds;
word-AUC gets 100 seconds and npm installation gets 120. All E7 runs together
have a separate 120-second cap inside that total budget.

A timed-out command and its child process group are terminated. Timeouts give
SKIP with a reason and are cached, so later rows do not repeat the same failed
measurement. If E7 exhausts its cap, the original report rows fall back to a
comparison with `RESULTS-e7.md`, clearly labelled transcription rather than a
completed rerun. The later 23-canary rerun has no committed summary to fall back
to and is SKIP in that case; so are the `d67c242` rows, which have no
transcription fallback. Other command or parser errors are DIFF. Temporary
predictions, code snapshots and generated measurements are removed at exit.

## Verified snapshot

Checked at base `4c1793b` on 2026-11-28, after the ledger changes of this
branch (11 other runs in table 5, the R1b gate record, E7 at `d67c242`).

```text
60 OK, 4 DIFF, 65 SKIP
```

The four DIFFs are current-masker drift against named historical rows:
shipped UI words (435 -> 444), realdev floor (22/76 -> 21/76 leaked;
3/7 -> 2/7 word names; 63/571 -> 51/571 hidden), exempt-keyed (57/76 ->
56/76 leaked; 51/571 -> 43/571 hidden), and add-unkeyed (341/571 -> 337/571
hidden, still 7/76 leaked). The ledger re-pins them at the freeze commit.

The R1b gate rows are `SKIP not from a clone`: the model file is private, and
the checker does not compare them with `eval/gates/r1b.md`.

There are no remaining `SKIP no check yet` rows in this ledger snapshot.
Frozen/pairs, unavailable measurements, targets and qualitative statements
account for the remaining SKIPs. The complete run took 75.6 seconds on dev1,
including four E7 runs; no timeout fallback was needed. Rerun the command to
audit a newer ledger.

## Tests

```sh
python3 -m unittest discover -s paper/repro -p test_check.py
# 15 tests, OK
```

The same tests run with pytest. Exact command used on dev1:

```sh
nice -n 15 uv run --offline --no-project --with pytest==9.2.0 python3 -m pytest -q paper/repro/test_check.py
# 15 passed
```

They cover table parsing, provenance inheritance, frozen-row exclusion, scorer
column changes, duplicate evidence rows, budget exhaustion and timeout caching,
the labelled E7 fallback, E8 CPU replay under GPU provenance, and a real CLI
failure in a temporary repository when a source constant differs. Changing an
E8 ledger claim also produces DIFF while using the same replayed evidence.

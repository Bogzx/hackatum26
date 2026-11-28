# Recheck the paper's numbers

From the repository root, with Python 3.10+, Node.js 24+ and npm on `PATH`:

```sh
nice -n 15 python3 paper/repro/check.py
```

The default command checks figures first, then the Number / Value / Source rows
in `paper/NUMBERS.md`, under one shared budget. Results are `OK`, `REGENERATED`,
`DIFF`, `ERROR`, `MISSING ROW` or `SKIP`, followed by one summary line. Exit status is 1
for any `DIFF`, `ERROR` or `MISSING ROW`, otherwise 0. Zero does not establish complete coverage:
read the SKIP reasons. A `--only` filter that matches no rows gives
`0 OK, 0 DIFF, 0 ERROR, 0 SKIP`.

For ledger rows, `DIFF` means completed measurements disagree with the claim or
recorded evidence. `ERROR` means the checker broke, such as a measurement command
exiting nonzero or an unexpected `KeyError`; its detail gives the original
exception type and message. `SKIP` means the check is unavailable here, such as
missing inputs, an outside-checkout path, missing Node or an exhausted time budget.
Failed shared checks retain their original status and reason for later rows.
An unparseable `NUMBERS.md` is `ERROR` with exit 1; a missing ledger is `SKIP`.

```sh
python3 paper/repro/check.py --only 'development set'
python3 paper/repro/check.py --only 'Worst-case restore'
python3 paper/repro/check.py --only 'What the cloud can still infer'
```

`--only` selects ledger checks only and matches a case-insensitive substring of
Number, section or Source. `--figures-only` selects the figure audit only; the
two options cannot be combined.
The checker uses Python's standard library and the repository's CPU scorers.
If eval's local `tsx` is absent, it installs the locked dependencies with
`npm ci --ignore-scripts --no-audit --no-fund`. That is its only network
operation. Missing Node/npm skips checks that need them; Python-only checks,
including E8 replay, remain available. It never invokes a model or a GPU.

E8's first-run views and tables live in `ml/attack/results/e8-bcbc7e9/`;
the shared `results/replies.jsonl.gz` cache also contains later replies. Its 13
ledger rows use `git archive 5f5aefe ml/attack` in a temporary workspace, since
the newer scorer adds clock-time filtering, intervals and ordinary-word-name
tables. E8b's `results/realdev/` and `results/devhard/` tables use the current
CPU scorer. All three complete table files must replay byte-identically.
`--only E8b` runs the two new table checks without Node or inference.

Figure 11 uses the same historical scorer and retains its original source
fingerprint: the attack tree at `5f5aefe` is identical to its recorded source
`90f0916`. The generator verifies the moved views/table bytes and every original
reply against that snapshot, then scores using the expanded reply cache. Extra
cached replies therefore do not change `attack.csv` or its provenance hash;
changed or missing original replies fail regeneration.

## Figure audit

```sh
nice -n 15 python3 paper/repro/check.py --figures-only
# Standalone equivalent, with a configurable total budget:
python3 paper/repro/check_figs.py --budget 170
```

Install the pinned plotting environment once with `paper/build.sh`, and install
`eval`'s locked npm dependencies for TypeScript generators. Figure checks use
`paper/.venv/bin/python` if present, otherwise the current Python. They never
install packages, fetch history, download data, or run model inference. Linux
`bwrap` is required for execution; absent dependencies, history, required local
inputs or namespace support produce explicit SKIPs. Static and ledger checks
still run when rendering is unavailable.

Discovery is by glob: every `paper/data/make_*.py` and `make_*.ts`, every
`paper/figs/*.py` except `style.py` and underscore helpers, and every CSV. A new
figure with the same naming convention needs no registry entry. Generators
must run without arguments and write their corresponding `<name>.csv`; a
required private input such as the prior's uncommitted `--table` gives SKIP.
Manually transcribed CSVs without a generator still receive number/read/render
checks, but are not claimed to have been regenerated.

- **Regeneration:** export allowed committed files from local Git HEAD into
  temporary directories, overlay the generator code being checked, remove its
  expected output, run it, then byte-compare with the checkout CSV. A no-op
  generator cannot pass by leaving the old CSV in place. Dirty source inputs
  and uncommitted models in the original checkout are not used. Local pinned
  `git archive`/`git show` requests work through a read-only command guard.
- **Execution:** bubblewrap gives each job writable scratch space, read-only
  toolchains/dependencies and Git objects, and an isolated network namespace.
  The original working tree and home files are not mounted. The source export
  and Git guard exclude frozen `eval/testset`, `eval/pairs`, frozen/pairs
  baseline predictions and private notes. Jobs run sequentially, at niceness
  15, one OpenMP/BLAS thread, with a 1536 MiB Node heap and no visible GPU.
- **Reads/rendering:** a conservative AST check resolves constant `Path`
  expressions, built-in/aliased file readers, NumPy/Pandas readers and local
  helpers, including unexecuted functions. Any additional or unresolved data
  read fails the contract and withholds rendering. Relative paths use `paper/`,
  matching `build.sh`. A successful temporary render must produce its SVG.
  Library font/config reads are outside this source check; it is not a formal
  proof about arbitrary Python metaprogramming or third-party library behavior.
- **Claims:** numeric CSV cells in plotted columns must occur in NUMBERS.md's
  **Value cells**, exactly or at the same rounding (at least two decimal
  places for approximate matches). Byte counts can support rounded decimal MB
  where the CSV declares MB. Numbers embedded in source filenames, revisions,
  commands or source prose do not certify a claim. Missing cells are grouped
  by figure/column as `MISSING ROW`, separately from mismatched computation.
  This checks literal coverage, not the semantic association of each number
  with a particular detector. A pointer saying “copied from a table” is not
  literal coverage. CSV labels/placeholders in the synthetic system/pairs
  diagrams are exempt; model's measured size and target are checked.
- **Curves/histograms:** intermediate samples are `REGENERATED` only after the
  corresponding CSV passes byte comparison. The per-figure list is
  `CURVE_COLUMNS`: overmask's `harmless_hidden`/`leaked` on intermediate rows;
  prior's `a`/`b`/`c` on bin rows. Floor and matched overmask points, prior word
  annotations, histogram group totals and metadata printed as claims retain
  literal checks. If regeneration is unavailable or differs, curve coverage
  is SKIP and cannot become REGENERATED. The generator itself retains DIFF on
  a mismatch. This avoids requiring hundreds of intermediate counts in the
  ledger while preserving checks on readable claims.

`COLUMNS` records the plotted numeric columns for existing figures; an unknown
figure conservatively checks all numeric columns except explicit provenance
fields (`METADATA`). Optional column/curve exceptions can be added as figures
arrive. Axes/layout coordinates in Python are not measurement claims and are
not scraped. Annotated numeric values should come from CSV cells so this audit
can cover them.

Each figure job has a 60-second cap within the shared 170-second budget.
Timeouts kill only that job's process group and produce `SKIP`; the checker
leaves the checkout and generated figure directory untouched. Figure jobs still
report ordinary syntax, execution, CSV-output and read-contract errors as `DIFF`,
not `ERROR`. Recognized missing dependencies, history or inputs, excluded sources
and timeouts produce `SKIP`; a read-contract failure also withholds rendering as
`SKIP` after reporting the contract `DIFF`. The figure summary counts `ERROR`
when ledger-row errors are included in the combined run. Missing ledger values
produce `MISSING ROW` and a nonzero exit even if every computation reproduces.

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
  `ml/attack/results/e8-bcbc7e9/tables.md` byte for byte using the historical
  scorer described above. All 13 E8 rows are covered,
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
one 170-second wall-clock deadline, including the figure audit. Ledger command timeout is normally 90 seconds;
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

Checked at main `5375896` on 2026-11-29, after the ledger was re-pinned at
the floor freeze `5fd5a84`.

```text
124 OK, 1 REGENERATED, 0 DIFF, 0 MISSING ROW, 288 SKIP
```

An earlier check at `4c1793b` (60 OK, 4 DIFF, 65 SKIP) showed four DIFFs.
They were masker drift against rows that named older commits: shipped UI
words (435 -> 444), realdev floor (22/76 -> 21/76 leaked; 3/7 -> 2/7 word
names; 63/571 -> 51/571 hidden), exempt-keyed (57/76 -> 56/76 leaked;
51/571 -> 43/571 hidden), and add-unkeyed (341/571 -> 337/571 hidden, still
7/76 leaked). Those four rows now name the freeze commit and carry its
values, and the earlier values are in their source cells.

The R1b gate rows are `SKIP not from a clone`: the model file is private, and
the checker does not compare them with `eval/gates/r1b.md`.

Of the 288 SKIPs, 115 are `SKIP no check yet`: rows added to the ledger
after the checker was written, which it reads but does not re-measure.
Frozen/pairs, unavailable measurements, targets and qualitative statements
account for the rest. Rerun the command to audit a newer ledger.

## Tests

```sh
python3 -m unittest discover -s paper/repro -p test_check.py
# 15 tests, OK
```

The same tests run with pytest. Exact command used on dev1:

```sh
nice -n 15 uv run --offline --no-project --with pytest==9.2.0 python3 -m pytest -q paper/repro/test_check.py
# 17 passed
```

They cover table parsing, provenance inheritance, frozen-row exclusion, scorer
column changes, duplicate evidence rows, budget exhaustion and timeout caching,
the labelled E7 fallback, E8 CPU replay under GPU provenance, and a real CLI
failure in a temporary repository when a source constant differs. Changing an
E8 ledger claim also produces DIFF while using the same replayed evidence.
E8b tests replay both datasets after historical E8 in the same checker process,
reject changed recovery claims, and reject a changed non-floor row anywhere in
the committed table.


Figure checker regression tests (stdlib, no plotting dependency needed):

```sh
python3 -m unittest discover -s paper/repro -p 'test_check*.py' -q
```

The temporary-repository tests exercise changed CSV detection without repairing
the checkout, generator no-ops, render errors, extra reads through aliases and
helpers, literal coverage/rounding/byte units, verified curve exemptions, budget
exhaustion, blocked network/frozen Git requests, hidden uncommitted model inputs,
committed-source isolation, Python environment symlinks, and build-relative paths.

# Recheck the paper's numbers

From the repository root, with Python 3.10+ and Node.js 24+ (including npm) on `PATH`:

```sh
nice -n 15 python3 paper/repro/check.py
```

The checker reads the Number / Value / Source tables in `paper/NUMBERS.md` and
prints one `OK`, `DIFF`, or `SKIP` line per row, followed by counts. Exit status is
1 if any row differs or cannot be checked because of a computation error; it is
0 otherwise. **A zero exit status does not mean every row was verified.** Read
the SKIP count and reasons too. No matching rows gives `0 OK, 0 DIFF, 0 SKIP`.

To select rows by a case-insensitive substring of their Number, section, or Source:

```sh
python3 paper/repro/check.py --only 'development set'
python3 paper/repro/check.py --only 'Word list'
python3 paper/repro/check.py --only 'developer key'
```

`check.py` uses only the Python standard library. For CPU measurements it calls
the fixed `measure.ts` helper through the eval package's local `tsx`. If that
executable is absent, it runs this dependency installation once:

```sh
cd eval && npm ci --ignore-scripts --no-audit --no-fund
```

That installation is the only network operation. No commands from the ledger
are executed. Missing Node/npm yields SKIP for measurements that need them;
constants and source counts still run. An installation or measurement failure
yields DIFF with the error. The checker raises its Unix niceness to at least 15,
disables CUDA/HIP visibility, sets one OpenMP thread, limits the Node heap to
1536 MiB, and gives subprocesses a shared 270-second budget. Individual
measurements have a 90-second timeout; dependency installation has 120 seconds.

## What is checked

The `CHECKS` registry maps Number cells to small functions. It currently covers:

- Reader, action, approval, field-label and encoder constants in committed code.
- Word-list generation cutoffs, shipped token counts against their headers, and
  the stock-app extraction count recorded in the committed header. The latter
  checks the recorded count; it does not repeat extraction from HAPs.
- The unfactorized model's parameter count, calculated from its constructor and
  dimensions without importing Torch or allocating weights. A changed
  constructor requires review of the formula and produces DIFF.
- Development-set sizes and floor scores, recomputed from the labelled data.
  The helper supports explicitly named `eval/realdev` and `eval/devhard` sources.
- Developer-key frequencies, both alternative policies, and leave-one-app-out
  choices, rerunning the committed key analysis on realdev.

The parser preserves inline-code and escaped pipes, inherits section-level
provenance marks and “same file” sources, and rejects malformed tables. Checks
compare the ordered numbers in Value against the computed numbers, ignoring
thousands separators and insignificant decimal zeros. The timeout and distance
checks also compare units. This is a numeric audit, not a prose or citation
validator. A renamed or new Number without a registered function is explicitly
`SKIP no check yet`; adding a row cannot silently count as verified.

Measurements use **the current checkout**, even when a row names an older
commit. A DIFF can therefore indicate code or dataset drift rather than an
incorrect historical result. The checker does not switch commits. Commit
suffixes in Number cells are removed only to find the registered function.

## Skipped evidence

Frozen-test and pairs-set rows always print `SKIP frozen set: masker re-scores`
before any check runs. Their datasets and predictions are not opened, and their
scorers are not run. Source readers also reject those paths. Importing shared
scoring functions does not load a dataset; the helper passes only explicit
development directories.

Section-level or source-level `run report` and `not from a clone` marks cause
SKIP. Design targets and TBD results are skipped too. No GPU, emulator, model
download, paid API, private dump, or uncommitted model artifact is required.
All baseline re-scoring rows in the ledger version below belong to frozen or
pairs sections, so none is run. There is no registered generated-dev or
`ml/out/devpairs-v2` check yet.

## Verified ledger snapshot

Run on a newly created worktree of `origin/main` at
`143017f5f83108bf54cecdde1ec79efba8c612fd` on 2026-11-28. Fetching newer refs
was unavailable because GitHub authentication was blocked; this is the local
`origin/main` snapshot. `paper/NUMBERS.md` SHA-256:

```text
9359f11b48314467f379d6bd6c7bf91a5367dfe63bb75abd55019ba9a728546b
```

```sh
nice -n 15 python3 paper/repro/check.py
# 16 OK, 0 DIFF, 52 SKIP
```

There were no DIFF rows. The first run, including dependency installation,
took 0.85 seconds on dev1; the final warm run took 0.34 seconds. These timings
describe this machine and dependency cache, not a download-time guarantee.

Five rows have no check yet:

| Ledger line | Number | Gap |
|---|---|---|
| 27 | Sink verdicts per field kind and value type | Refers to a qualitative table; no numeric check registered. |
| 95 | Candidates on the development set: all / harmless / private | Cited `eval/src/recur/RESULTS.md` is absent from this checkout. |
| 96 | Harmless candidates that recur; private ones | Same absent recurrence source. |
| 97 | One run on unedited dumps, chat list then thread | Same absent source; reproducing the dump run is outside this check's access scope. |
| 98 | Same, when position and a distinct screen are also required | Same absent source and dump restriction. |

The ledger identifies the recurrence source as belonging to an open PR. These
gaps are reported without changing the ledger. Rerun the same command when the
final ledger and its sources are merged; line numbers and coverage may change.

## Parser and failure-path tests

With pytest installed:

```sh
python3 -m pytest -q paper/repro/test_check.py
```

The exact command used on dev1 was:

```sh
nice -n 15 uv run --offline --no-project --with pytest==9.2.0 python3 -m pytest -q paper/repro/test_check.py
# 8 passed
```

The same tests also run with stdlib unittest:

```sh
python3 -m unittest discover -s paper/repro -p test_check.py
# Ran 8 tests; OK
```

Tests exercise table boundaries, provenance inheritance, frozen-row exclusion,
number parsing, and the real CLI's exit status. A temporary repository fixture
changes a source constant from the claimed 120 to 121: the CLI reports
`0 OK, 1 DIFF, 1 SKIP` and exits 1. The real ledger and source files are not
modified for that test.

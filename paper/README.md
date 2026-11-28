# Paper

Working title: "The word and where it sits: a factorized on-device detector for contextual personal data on phone
screens". Status: draft. Every result marked TBD in the PDFs is not measured yet, and a dashed box is a figure
that has not been delivered.

| File | What it is |
|---|---|
| `paper.typ` | The source (typst): the main text with its figures, then appendices A to G |
| `theory.typ` | Appendix A: the theory in full, with a symbol table and the line of code behind each equation |
| `short.typ` | A two-page summary with figures 1 to 3 and the main numbers |
| `common.typ` | What both share: the TBD mark, the boxed section opener, the figure slots and the `e6-outcome` flag |
| `refs.bib` | References. Only entries whose authors and title we read on arXiv |
| `NUMBERS.md` | Every number in the paper, with the command or document it comes from |
| `figs/<name>.py`, `data/<name>.csv` | One script and one committed data file per figure; output goes to `figs/out/` (not committed) |
| `build.sh` | Renders the figures, then builds `paper.pdf` and `short.pdf` with typst from PyPI in `paper/.venv` (needs `uv`) |
| `repro/check.py` | Re-measures the rows of `NUMBERS.md` that a checkout can re-measure |
| `repro/test_theory.py` | Checks the identities and the prior's smoothing of `theory.typ` |
| `data/e3-phone.md` | The measurement record behind the "On the phone" table |

Build: `paper/build.sh`.

Rules for this directory:

- A number goes into `paper.typ` only after it has a row in `NUMBERS.md`. `short.typ` uses only numbers that
  are in `paper.typ`.
- A result that was not measured is written as "not measured" or marked TBD, never estimated in the text. Sizes
  are measured file bytes.
- All data in the evaluation is synthetic. No real person, account or business is named.

Three switches:

- A figure shows up once its name is in `figures-ready` in `common.typ`. Until then its place is a dashed box
  with the script's name, because typst cannot ask whether a file exists.
- `e6-outcome` in `common.typ` is `"pending"`, `"meets"` or `"misses"`. It picks the abstract of `paper.typ`
  (`abstract-meets` or `abstract-misses`) and the result line of `short.typ`.
- `formula.typ` is an `#include` line at the end of `paper.typ` that stays commented out until that file is
  on main.

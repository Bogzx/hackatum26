# Paper

Title: "House Rules: an on-device layer that hides personal data from phone
agents, and the words a word list cannot judge". This is an early write-up, not a complete or peer-reviewed scientific paper. Every result marked
TBD in the PDFs is not measured yet, and a dashed box is a figure that has not been delivered.

| File | What it is |
|---|---|
| `paper.typ` | The source (typst): the main text with its figures, then appendices A to H |
| `theory.typ` | Appendix A: the theory in full, with a symbol table and the line of code behind each equation |
| `formula.typ` | Appendix B: an extension of the rule, with its own symbol table and its one score on the frozen sets |
| `short.typ` | A two-page summary with figures 1 to 3 and the main numbers |
| `common.typ` | What both share: the TBD mark, the boxed section opener, the figure slots and the flags `e6-outcome` and `small-outcome` |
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

Switches in `common.typ`:

- A figure shows up once its name is in `figures-ready` in `common.typ`. Until then its place is a dashed box
  with the script's name, because typst cannot ask whether a file exists.
- `e6-outcome` is `"pending"`, `"meets"` or `"misses"`. It picks the abstract of `paper.typ`
  (`abstract-meets` or `abstract-misses`) and the result line of `short.typ`.
- `small-outcome` is `"pending"`, `"holds"` or `"fails"`. It picks the abstract and the Conclusion's sentences on
  the small reviewers.

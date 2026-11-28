# Paper

Working title: "The word and where it sits: a factorized on-device detector for contextual personal data on phone
screens". Status: draft. Boxes marked "not written yet" in `paper.typ` are stubs, and every result marked TBD is
not measured yet.

| File | What it is |
|---|---|
| `paper.typ` | The source (typst) |
| `refs.bib` | References. Only entries whose authors and title we read on arXiv |
| `NUMBERS.md` | Every number in the paper, with the command or document it comes from |
| `build.sh` | Builds `paper.pdf` with typst from PyPI in `paper/.venv` (needs `uv`) |
| `data/e3-phone.md` | The measurement record behind the "On the phone" table |

Build: `paper/build.sh`.

Rules for this directory:

- A number goes into `paper.typ` only after it has a row in `NUMBERS.md`.
- A result that was not measured is written as "not measured", never estimated in the text.
- All data in the evaluation is synthetic. No real person, account or business is named.

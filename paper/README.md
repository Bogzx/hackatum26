# Paper

Working title: "What leaves the phone and what comes back: fail-closed privacy for cloud phone agents".
Status: draft. Sections marked "not written yet" in `paper.typ` are stubs.

| File | What it is |
|---|---|
| `paper.typ` | The source (typst) |
| `refs.bib` | References. Only entries whose authors and title we read on arXiv |
| `NUMBERS.md` | Every number in the paper, with the command or document it comes from |
| `build.sh` | Builds `paper.pdf` with typst from PyPI in `paper/.venv` (needs `uv`) |

Build: `paper/build.sh`.

Rules for this directory:

- A number goes into `paper.typ` only after it has a row in `NUMBERS.md`.
- A result that was not measured is written as "not measured", never estimated in the text.
- All data in the evaluation is synthetic. No real person, account or business is named.

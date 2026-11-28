#!/usr/bin/env bash
# Builds paper/paper.pdf with typst from PyPI in a local venv (no system install).
# Usage: paper/build.sh
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
venv="${here:?}/.venv"
if [ ! -x "$venv/bin/python" ]; then
  uv venv "$venv"
  uv pip install --python "$venv/bin/python" -r "$here/requirements.txt"
fi
"$venv/bin/python" - "$here" <<'PY'
import sys
import typst

here = sys.argv[1]
typst.compile(f"{here}/paper.typ", output=f"{here}/paper.pdf")
print(f"wrote {here}/paper.pdf")
PY

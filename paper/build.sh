#!/usr/bin/env bash
# Generates figures, then paper.pdf and optional short.pdf, in a local venv.
# Usage: paper/build.sh
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
venv="${here:?}/.venv"
if [ ! -x "$venv/bin/python" ]; then
  uv venv "$venv"
fi
# Install on every invocation so an existing Typst-only venv picks up new pins.
uv pip install --python "$venv/bin/python" -r "$here/requirements.txt"
export MPLBACKEND=Agg
export PYTHONDONTWRITEBYTECODE=1
export OMP_NUM_THREADS=1
shopt -s nullglob
for figure in "$here"/figs/*.py; do
  case "$(basename "$figure")" in style.py|_*) continue ;; esac
  echo "rendering $(basename "$figure")"
  (cd "$here" && "$venv/bin/python" "$figure")
done
"$venv/bin/python" - "$here" <<'PY'
import sys
from pathlib import Path
import matplotlib
import typst

here = Path(sys.argv[1])
fonts = str(Path(matplotlib.get_data_path()) / 'fonts' / 'ttf')
for name in ('paper', 'short'):
    source = here / f'{name}.typ'
    if name == 'short' and not source.exists():
        continue
    output = here / f'{name}.pdf'
    typst.compile(str(source), output=str(output), font_paths=[fonts])
    print(f'wrote {output}')
PY

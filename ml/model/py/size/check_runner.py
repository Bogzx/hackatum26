"""On dev1: the TypeScript runner against PyTorch for every weight file, and its speed in Node, one file per shape.

Usage: python check_runner.py <dir with <point>.bfw> <devpairs ids prefix> <realdev ids prefix>
Writes results/runner.csv. Files already listed there are skipped. Speed depends on the shape only (every encoding is
read into float32), so each shape is timed once, on dev1's one thread, and its other points repeat that number.
Equality: 1000 devpairs candidates spread over the file; 200 for the full-width (128) models, which cost 27 ms each.
"""

from __future__ import annotations

import csv
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import torch

import bfw
from golden import from_file, torch_scores

HERE = Path(__file__).resolve().parent
JS = HERE.parents[1] / "js"
OUT = HERE / "results" / "runner.csv"
TIMES = ["ms_per_candidate", "ms_per_screen_median", "ms_per_screen_mean", "ms_per_48_candidates"]
COLUMNS = ["name", "shape", "candidates", "max_abs_diff", "mean_abs_diff", *TIMES, "node"]


def main() -> None:
    torch.set_num_threads(4)
    points, ids_prefix, screens = Path(sys.argv[1]), sys.argv[2], str(Path(sys.argv[3]).resolve())
    rows = list(csv.DictReader(open(OUT))) if OUT.exists() else []
    done = {r["name"] for r in rows}
    timed = {r["shape"]: r for r in rows}
    ids = np.fromfile(ids_prefix + ".ids.bin", dtype="<i4").reshape(-1, 64)
    for path in sorted(points.glob("*.bfw"), key=lambda p: p.stat().st_size):
        name = path.name[: -len(".bfw")]
        if name in done or name.endswith(".ho"):
            continue
        c, _ = bfw.read(str(path))
        shape = f"v{c['vocab']}-e{c['emb']}-d{c['width']}-l{c['layers']}"
        pick = ids[np.linspace(0, len(ids) - 1, 200 if c["width"] >= 128 else 1000).astype(np.int64)]
        with tempfile.TemporaryDirectory() as tmp:
            prefix = f"{tmp}/c"
            pick.tofile(prefix + ".ids.bin")
            torch_scores(from_file(str(path)), pick).tofile(prefix + ".f32")
            args = ["npx", "tsx", "src/runner-cli.ts", str(path.resolve()), prefix, prefix + ".f32"]
            if shape not in timed:
                args += ["--screens", screens]
            got = json.loads(subprocess.run(args, cwd=JS, check=True, capture_output=True, text=True).stdout)
        row = {"name": name, "shape": shape, **{k: got[k] for k in ("candidates", "max_abs_diff", "mean_abs_diff")},
               **{k: got.get(k, timed.get(shape, {}).get(k)) for k in [*TIMES, "node"]}}
        timed.setdefault(shape, row)
        rows.append(row)
        OUT.parent.mkdir(exist_ok=True)
        with open(OUT, "w", newline="") as fh:
            w = csv.DictWriter(fh, COLUMNS, lineterminator="\n")
            w.writeheader()
            w.writerows(rows)
        print(json.dumps(row), flush=True)


if __name__ == "__main__":
    main()

"""ml-model's data-v11r rebuilt from data-v11: the train split plus the value-free stock-screen negatives repeated 30
times, family "real". The result is byte-identical to the 4090's data-v11r (sha256 in RESULTS.md).

Usage: python mkdata.py <data-v11 dir> <out dir>
"""

import json
import shutil
import sys
from pathlib import Path

import numpy as np

REPEAT = 30

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
real = json.load(open(src / "families.json")).index("real")
n = (src / "realneg.labels.bin").stat().st_size
for part in ("ids", "labels"):
    with open(out / f"train.{part}.bin", "wb") as fh:
        fh.write((src / f"train.{part}.bin").read_bytes())
        fh.write((src / f"realneg.{part}.bin").read_bytes() * REPEAT)
with open(out / "train.family.bin", "wb") as fh:
    fh.write((src / "train.family.bin").read_bytes())
    fh.write(np.full(n * REPEAT, real, dtype=np.uint8).tobytes())
for f in ["families.json", "split.json", "CORE_COMMIT"] + [
        f"{s}.{e}" for s in ("dev", "devpairs") for e in ("ids.bin", "labels.bin", "meta.jsonl")]:
    shutil.copyfile(src / f, out / f)
if (src / "dev.family.bin").exists():
    shutil.copyfile(src / "dev.family.bin", out / "dev.family.bin")

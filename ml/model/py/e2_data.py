"""E2, layout variety vs transfer: training sets with k template families and a fixed number of rows, cut from one
pool (ml-model's data dir: train/dev ids + families.json + .family.bin from lofo.py). numpy only.

Fixed before any run (2026-11-28 18:45 EET):
- Evaluation families H: 5 of the 17 template families, drawn with random.Random(2026); never trained on.
- Training pool P: the other 12. Per seed s, P is shuffled with random.Random(s); k families = the first k
  (nested: k=1 is inside k=2, ...). k in 1, 2, 4, 8, 12, plus "12+grammar".
- Every run trains on exactly --rows rows: drawn without replacement when the families have that many, else
  every row once and the rest repeated in shuffled passes (the distinct count is written to subset.json).
- Never in training: H, the same-string pairs family, the real negatives.

Usage: python e2_data.py --src <pool dir> --out <dir> --k <k|12g> --seed <s> [--rows 300000]
Writes <out>/train.ids.bin, train.labels.bin, train.family.bin, subset.json and links the pool's dev files.
"""

from __future__ import annotations

import argparse
import json
import os
import random
from pathlib import Path

import numpy as np

SEQ = 64
TEMPLATE_FAMILIES = ["apps", "bank", "chat", "comms", "contacts", "forms", "health", "home", "media", "notes",
                     "orders", "settings", "shop", "social", "travel", "wallet", "work"]
GRAMMAR = "grammar"
HELDOUT = sorted(random.Random(2026).sample(TEMPLATE_FAMILIES, 5))
POOL = [f for f in TEMPLATE_FAMILIES if f not in HELDOUT]
LINKED = ["dev.ids.bin", "dev.labels.bin", "dev.meta.jsonl", "dev.family.bin", "devpairs.ids.bin",
          "devpairs.labels.bin", "devpairs.meta.jsonl", "families.json", "split.json"]


def chosen(k: str, seed: int) -> list[str]:
    order = random.Random(seed).sample(POOL, len(POOL))
    if k == "12g":
        return order + [GRAMMAR]
    return order[:int(k)]


def pick_rows(candidates: np.ndarray, rows: int, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    if len(candidates) >= rows:
        return np.sort(rng.choice(candidates, rows, replace=False))
    passes = [rng.permutation(candidates) for _ in range(rows // len(candidates) + 1)]
    return np.sort(np.concatenate(passes)[:rows])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--k", required=True, choices=["1", "2", "4", "8", "12", "12g"])
    ap.add_argument("--seed", type=int, required=True)
    ap.add_argument("--rows", type=int, default=300000)
    a = ap.parse_args()
    src, out = Path(a.src), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    names = json.load(open(src / "families.json"))
    fams = chosen(a.k, a.seed)
    fam = np.fromfile(src / "train.family.bin", dtype=np.uint8)
    keep = np.isin(fam, [names.index(f) for f in fams])
    idx = pick_rows(np.flatnonzero(keep), a.rows, a.seed)
    ids = np.memmap(src / "train.ids.bin", dtype="<i4", mode="r").reshape(-1, SEQ)
    labels = np.fromfile(src / "train.labels.bin", dtype=np.uint8)
    assert len(ids) == len(fam) == len(labels)
    np.ascontiguousarray(ids[idx]).tofile(out / "train.ids.bin")
    labels[idx].tofile(out / "train.labels.bin")
    fam[idx].tofile(out / "train.family.bin")
    for f in LINKED:
        if not (out / f).exists():
            os.symlink(src / f, out / f)
    info = {"k": a.k, "seed": a.seed, "families": fams, "heldout": HELDOUT, "rows": len(idx),
            "distinct_rows": len(np.unique(idx)), "available_rows": int(keep.sum()),
            "positives": int(labels[idx].sum()), "src": str(src)}
    json.dump(info, open(out / "subset.json", "w"), indent=1)
    print(json.dumps(info))


if __name__ == "__main__":
    main()

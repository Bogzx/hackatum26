"""The control for D1-S: D1's trainer on D1-S's training rows (every negative, five families held out).

Usage: python control_data.py --data <encode_full.sh dir> --link <data-v13> --out <dir>
Writes <out>/train.ids.bin and train.labels.bin; dev, devpairs and split files are links into --link.
"""

import argparse
import glob
from pathlib import Path

import numpy as np
from train import HELDOUT, load_train

LINKED = ["dev.ids.bin", "dev.labels.bin", "dev.meta.jsonl", "dev.family.bin", "devpairs.ids.bin",
          "devpairs.labels.bin", "devpairs.meta.jsonl", "split.json", "families.json"]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--link", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    from templates import load_all

    family = {t.name: t.family for t in load_all().values()}
    prefixes = sorted(p[: -len(".ids.bin")] for p in glob.glob(a.data + "/*.ids.bin"))
    ids, labels, _, parts = load_train(prefixes, HELDOUT, family)
    rows = np.concatenate([np.arange(s, s + n) for s, n in parts])
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    ids[rows].astype("<i4").tofile(out / "train.ids.bin")
    labels[rows].tofile(out / "train.labels.bin")
    for name in LINKED:
        (out / name).unlink(missing_ok=True)
        (out / name).symlink_to(Path(a.link).resolve() / name)
    print(f"{len(rows)} rows, {int(labels[rows].sum())} personal")


if __name__ == "__main__":
    main()

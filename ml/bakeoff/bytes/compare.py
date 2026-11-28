"""Same dev rows for every run: data-v13 dev, split into the families a run trained on (in) and the five held-out
ones (held), and by word (seen / unseen: split.json's unseen residue words). AUC and recall at FPR 0.1% / 1% (the
threshold set on that slice's own negatives).

Usage: python compare.py --v13 <data-v13 dir> <name>=<dev-scores.npy> ...
"""

import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "model" / "py"))
from lofo import auc, threshold_at

from bx import read_json

HELDOUT = ["comms", "media", "orders", "travel", "wallet"]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--v13", required=True)
    ap.add_argument("--heldout-lang", default="", help="slice by language instead: this one vs the others")
    ap.add_argument("runs", nargs="+")
    a = ap.parse_args()
    v13 = Path(a.v13)
    y = np.fromfile(v13 / "dev.labels.bin", dtype=np.uint8)
    fam = np.fromfile(v13 / "dev.family.bin", dtype=np.uint8)
    names = read_json(v13 / "families.json")
    held = np.isin(fam, [names.index(f) for f in HELDOUT])
    unseen_words = set(read_json(v13 / "split.json")["unseen"])
    with open(v13 / "dev.meta.jsonl", encoding="utf-8") as fh:
        meta = [json.loads(line) for line in fh]
    unseen = np.array([m["word"].lower() in unseen_words for m in meta])
    slices = [
        ("in-family", ~held),
        ("in-family, unseen-word positives", ~held & ((y == 0) | unseen)),
        ("held-out families", held),
        ("held-out, unseen-word positives", held & ((y == 0) | unseen)),
    ]
    if a.heldout_lang:
        lang = np.array([m["lang"] == a.heldout_lang for m in meta])
        slices = [("trained languages", ~lang), (f"lang={a.heldout_lang} (not trained on)", lang)]
    print("| run | slice | AUC | recall @ FPR 0.1% | recall @ FPR 1% |")
    print("|---|---|---|---|---|")
    for spec in a.runs:
        name, path = spec.split("=", 1)
        s = np.load(path)
        assert len(s) == len(y), name
        for sl, m in slices:
            ss, yy = s[m], y[m]
            rec = []
            for fpr in [0.001, 0.01]:
                t = threshold_at(ss, yy, fpr)
                rec.append(float((ss[yy == 1] >= t).mean()))
            print(
                f"| {name} | {sl} ({int((yy == 1).sum())} pos) | {auc(ss, yy):.4f} | {100 * rec[0]:.1f}% "
                f"| {100 * rec[1]:.1f}% |"
            )


if __name__ == "__main__":
    main()

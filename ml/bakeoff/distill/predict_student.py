"""Prediction files of finished student runs for bundle sets they did not score at training time (CPU).

Usage: python predict_student.py --bundle <dir> --set devhard <run dir>...
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import torch

from train_student import SEQ, Student, spans, train  # train_student puts ml/model/py on the path


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--bundle", required=True)
    ap.add_argument("--set", required=True)
    ap.add_argument("runs", nargs="+")
    a = ap.parse_args()
    torch.set_num_threads(4)
    bundle = Path(a.bundle)
    ids = np.fromfile(bundle / f"{a.set}.ids.bin", dtype="<i4").reshape(-1, SEQ)
    for run in map(Path, a.runs):
        cfg = json.load(open(run / "config.json"))
        model = Student(cfg["emb"], cfg["width"], cfg["layers"])
        model.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
        scores = train.predict(model, ids, torch.device("cpu"), bs=512)
        spans(bundle / f"{a.set}.meta.jsonl", scores, run / f"{a.set}.pred.jsonl")
        print(run.name, len(scores))


if __name__ == "__main__":
    main()

"""Score one train.py run on realdev's candidates (encoded at the run's core pin, control labels left out as #260) and
save what the leave-one-app-out and variety tables need. Dev set only; never a test set.

Writes <run>/realdev-pred.jsonl (masker's scorer format: one line per node, spans with scores, code points) and
<run>/realdev-cands.json (per candidate: node id, app, personal by gold-span overlap, score).

Usage: python ml/loao/score_run.py --run <run dir> --cands <frozen_candidates.ts realdev output> --nodes <realdev nodes.jsonl>
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "model" / "py"))
import train
from train_view import structure_off


def load_model(run: Path, dev: torch.device) -> tuple[torch.nn.Module, dict]:
    cfg = json.load(open(run / "config.json"))
    if cfg["arch"] == "d1":
        model = train.D1(cfg["vocab"], cfg["width"], cfg["layers"], cfg["heads"], cfg["seq"])
    else:
        model = train.D3(cfg["vocab"])
    model.load_state_dict(torch.load(run / "model.pt", map_location=dev))
    return model.to(dev).eval(), cfg


def overlaps(start: int, end: int, spans: list[dict]) -> bool:
    return any(start < s["end"] and s["start"] < end for s in spans)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--cands", required=True)
    ap.add_argument("--nodes", required=True)
    a = ap.parse_args()
    run = Path(a.run)
    nodes = {}
    with open(a.nodes, encoding="utf-8") as fh:
        for line in fh:
            rec = json.loads(line)
            if rec.get("kind") == "node":
                nodes[rec["id"]] = rec
    with open(a.cands, encoding="utf-8") as fh:
        cands = [json.loads(line) for line in fh if line.strip()]
    ids = np.array([c["ids"] for c in cands], dtype=np.int64)
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model, cfg = load_model(run, dev)
    if cfg.get("ablate") == "structure":
        ids = structure_off(ids)
    scores = train.predict(model, ids, dev)
    spans = defaultdict(list)
    rows = []
    for c, s in zip(cands, scores):
        n = nodes[c["id"]]
        spans[c["id"]].append({"start": c["start"], "end": c["end"], "score": float(s)})
        rows.append({"id": c["id"], "app": n["app"], "word": n["text"][c["start"]:c["end"]], "personal": overlaps(c["start"], c["end"], n["spans"]),
                     "score": float(s)})
    with open(run / "realdev-pred.jsonl", "w", encoding="utf-8") as fh:
        for k, v in spans.items():
            fh.write(json.dumps({"id": k, "spans": v}) + "\n")
    json.dump(rows, open(run / "realdev-cands.json", "w"))
    print(f"{run.name}: {len(rows)} realdev candidates, {sum(r['personal'] for r in rows)} personal")


if __name__ == "__main__":
    main()

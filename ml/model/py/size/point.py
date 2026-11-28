"""One Pareto point: write the weight file(s) of a run in one encoding, read them back, and measure those weights.

Usage: python point.py --name <point> --run <full run dir> [--ho <held-out run dir>] --scheme fp16|q8|q4|t|s8|q4+q8
       --data <dir> --pairs <devpairs-v2/pairs.jsonl> --realdev <prefix of realdev ids> --out <out dir>
Writes <out>/<name>.bfw, <out>/<name>.realdev.jsonl (scorer format) and <out>/<name>.json (the numbers).
The held-out run was trained without the --holdout families named in its config; its AUC is on their dev rows.
Selection data only: dev, devpairs, realdev.
"""

from __future__ import annotations

import argparse
import gzip
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import bfw
from model import build
from lofo import auc  # tied scores share their rank
from train import load, operating_points, pair_metrics, pair_predictions, predict


def quantized(run: Path, scheme: str, path: Path, device: torch.device) -> tuple[torch.nn.Module, dict, int]:
    """The model rebuilt from the file written for this run."""
    cfg = json.load(open(run / "config.json"))
    model = build({"emb": cfg["width"], **cfg}, dropout=0.0)
    model.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
    state = {k: v.numpy() for k, v in model.state_dict().items()}
    size = bfw.write(str(path), model.config, state, scheme)
    _, back = bfw.read(str(path))
    model.load_state_dict({k: torch.from_numpy(np.ascontiguousarray(v)) for k, v in back.items()})
    return model.to(device).eval(), cfg, size


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--run", required=True)
    ap.add_argument("--ho", default="")
    ap.add_argument("--scheme", required=True)
    ap.add_argument("--data", required=True)
    ap.add_argument("--pairs", required=True)
    ap.add_argument("--realdev", required=True)
    ap.add_argument("--nodes", required=True, help="the scored node ids (eval/realdev/nodes.jsonl)")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    data, out = Path(a.data), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    path = out / f"{a.name}.bfw"
    model, cfg, size = quantized(Path(a.run), a.scheme, path, dev)
    params = sum(p.numel() for p in model.parameters())
    nonzero = sum(int((p != 0).sum()) for p in model.parameters())

    dv_ids, dv_y, dv_meta = load(data / "dev")
    dv_s = predict(model, dv_ids, dev, 4096)
    ops = operating_points(dv_s, dv_y)
    dp_ids, _, dp_meta = load(data / "devpairs")
    with open(a.pairs, encoding="utf-8") as fh:
        pairs = [json.loads(line) for line in fh if line.strip()]
    pm = pair_metrics(pairs, pair_predictions(dp_meta, predict(model, dp_ids, dev, 4096)))

    rd_ids = np.fromfile(a.realdev + ".ids.bin", dtype="<i4").reshape(-1, 64)
    with open(a.realdev + ".meta.jsonl", encoding="utf-8") as fh:
        rd_meta = [json.loads(line) for line in fh]
    spans = defaultdict(list)
    for m, s in zip(rd_meta, predict(model, rd_ids, dev, 4096)):
        spans[f"{m['screen']}:{m['node']}"].append({"start": m["start"], "end": m["end"], "score": float(s)})
    with open(a.nodes, encoding="utf-8") as fh:
        wanted = {r["id"] for r in map(json.loads, fh) if r.get("kind") == "node"}
    with open(out / f"{a.name}.realdev.jsonl", "w", encoding="utf-8") as fh:
        for k, v in spans.items():
            if k in wanted:  # the scorer rejects ids it does not score
                fh.write(json.dumps({"id": k, "spans": v}) + "\n")

    rec = {"name": a.name, "scheme": a.scheme, "run": Path(a.run).name, "bytes": size,
           "gzip_bytes": len(gzip.compress(path.read_bytes(), 9)), "params": params, "nonzero": nonzero,
           "config": {k: cfg.get(k, cfg["width"] if k == "emb" else None)
                      for k in ("vocab", "emb", "width", "layers", "heads")},
           "seed": cfg["seed"], "node_acc": pm["node"]["acc"], "node_ci": pm["node"]["ci"], "node_n": pm["node"]["n"],
           "pairs_all_acc": pm["all"]["acc"], "dev_auc": auc(dv_s, dv_y),
           "dev_recall_at_fpr001": ops["0.001"]["recall"], "dev_threshold_fpr001": ops["0.001"]["threshold"]}
    if a.ho:
        ho, hcfg, _ = quantized(Path(a.ho), a.scheme, out / f"{a.name}.ho.bfw", dev)
        names = json.load(open(data / "families.json"))
        held = [names.index(f) for f in hcfg["holdout"].split(",")]
        fam = np.fromfile(data / "dev.family.bin", dtype=np.uint8)
        assert len(fam) == len(dv_ids), "family index does not match the data"
        pick = np.isin(fam, held)
        s = predict(ho, dv_ids[pick], dev, 4096)
        rec["holdout"] = {"families": hcfg["holdout"], "n": int(pick.sum()), "positives": int(dv_y[pick].sum()),
                          "auc": auc(s, dv_y[pick])}
        (out / f"{a.name}.ho.bfw").unlink()
    json.dump(rec, open(out / f"{a.name}.json", "w"), indent=1)
    print(json.dumps(rec), flush=True)


if __name__ == "__main__":
    main()

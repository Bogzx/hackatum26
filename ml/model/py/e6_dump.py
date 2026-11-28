"""Per-candidate E6 output of one run: the full logit (beta . pi(w) + g(c)) and g(c) alone (prior set to 0), one JSON
line per candidate {"id": "<screen>:<node>", "start", "end", "logit", "g"} (UTF-16 offsets in the node text; "id" is
the scorer's node id), plus "label" with --labels (dev sets). Also writes the scorer's prediction file (per node,
spans with sigmoid(logit)), the same as e6_train.py writes for realdev.

Usage: python e6_dump.py --run <run dir> --prior <pi.json> --set <name>=<encoded prefix> [--set ...] [--labels]
       [--out <dir, default <run>/dump>] [--check-saved]
An encoded prefix is what e6-ids-cli.ts (and e6_realdev.py for scored-node sets) writes: .ids.bin .blind.bin
.labels.bin .cpos.bin .meta.jsonl. Writes <out>/<name>.jsonl and <out>/<name>-pred.jsonl.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import torch
from e6_train import G, g_scores, load, priors, span_pred, view


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--prior", default="")
    ap.add_argument("--set", action="append", required=True, help="<name>=<encoded prefix>")
    ap.add_argument("--labels", action="store_true", help="add each candidate's label (dev sets)")
    ap.add_argument("--out", default="")
    ap.add_argument("--check-saved", action="store_true", help="assert the logits equal the run's own <name>-logits.npy "
                    "(only for a set encoded exactly as in training)")
    a = ap.parse_args()
    run = Path(a.run)
    out = Path(a.out) if a.out else run / "dump"
    cfg = json.load(open(run / "config.json"))
    assert Path(a.prior or "").name == Path(cfg.get("prior") or "").name, "prior differs from the run's"
    table: dict = json.load(open(a.prior)) if a.prior else {}
    first = next(iter(table.values()), 0.0)
    kp = len(first) if isinstance(first, list) else 1
    beta = np.array(cfg["beta_final"], dtype=np.float32).reshape(-1)[:kp]
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = None
    if not cfg.get("prior_only"):
        model = G(cfg["net_vocab"], cfg["emb"], cfg["width"], cfg["layers"], dropout=0.0)
        model.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
        model.to(dev)
    out.mkdir(parents=True, exist_ok=True)
    for spec in a.set:
        name, prefix = spec.split("=", 1)
        p = Path(prefix)
        d = load(p.parent, p.name)
        g = (np.zeros(len(d["y"]), np.float32) if model is None
             else g_scores(model, view(d, bool(cfg.get("word_identity"))), dev))
        z = g + priors(d["meta"], table, kp) @ beta
        saved = run / f"{name}-logits.npy"
        diff = None
        if a.check_saved and saved.exists():  # the training run's own logits for this set (GPU there, maybe CPU here): must match
            diff = float(np.abs(np.load(saved) - z).max())
            assert diff < 1e-2, (name, diff)
        with open(out / f"{name}.jsonl", "w", encoding="utf-8") as fh:
            for i, m in enumerate(d["meta"]):
                rec = {"id": f"{m['screen']}:{m['node']}", "start": m["start"], "end": m["end"],
                       "logit": float(z[i]), "g": float(g[i])}
                if a.labels:
                    rec["label"] = int(d["y"][i])
                fh.write(json.dumps(rec) + "\n")
        with open(out / f"{name}-pred.jsonl", "w", encoding="utf-8") as fh:
            for k, v in span_pred(d["meta"], z).items():
                fh.write(json.dumps({"id": k, "spans": v}) + "\n")
        nodes = len({(m["screen"], m["node"]) for m in d["meta"]})
        print(json.dumps({"set": name, "candidates": len(z), "nodes": nodes, "max_abs_diff_vs_run": diff,
                          "out": str(out / f"{name}.jsonl")}), flush=True)


if __name__ == "__main__":
    main()

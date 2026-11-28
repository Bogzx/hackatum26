"""Export E6's context net g to ONNX (opset 14): ids int32 [1,64] (pii-encode-v3, the candidate's c: id already
blanked to 3 by the caller) -> logit float32 [1]. The phone adds beta * pi(word) and applies the sigmoid. Checks ONNX
against PyTorch on dev rows, writes golden inputs/outputs, the prior as a compact array, and measures CPU latency
(onnxruntime, 1 thread, batch 1).

Usage: python e6_export.py --run <run dir> --data <data dir> [--split ho-dev] [--prior pi.json] [--golden 20]
Writes <run>/g.onnx, golden-io.json, export.json (sizes, latency, max diff) and, with --prior, prior-int8.bin +
prior-scale.json (pi quantised to int8 in the order of the table's sorted words).
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch
from e6_train import SEQ, G, auc, blank, load, pair_metrics, priors, span_pred


def int8_round_trip(model: torch.nn.Module) -> torch.nn.Module:
    q = G(model.vocab, model.emb.embedding_dim, model.pos.shape[-1], len(model.enc.layers), dropout=0.0)
    q.load_state_dict(model.state_dict())
    with torch.no_grad():
        for name, p in q.named_parameters():
            if p.dim() == 2:  # embedding, attention and feed-forward matrices
                scale = p.abs().amax(dim=1, keepdim=True).clamp(min=1e-12) / 127
                p.copy_(torch.round(p / scale).clamp(-127, 127) * scale)
    return q.eval()


def int8_check(model: torch.nn.Module, cfg: dict, data: Path, prior: str, split: str, pairs_path: str) -> dict:
    table = json.load(open(prior)) if prior else {}
    first = next(iter(table.values()), 0.0)
    kp = len(first) if isinstance(first, list) else 1
    beta = np.array(cfg["beta_final"], dtype=np.float32).reshape(-1)[:kp] if table else np.zeros(kp, np.float32)
    pairs = [json.loads(line) for line in open(pairs_path, encoding="utf-8") if line.strip()]
    out = {}
    for name, m in [("fp32", model), ("int8", int8_round_trip(model))]:
        res = {}
        for sp in [split, "devpairs"]:
            d = load(data, sp)
            x = d["ids"] if cfg.get("word_identity") else blank(d["ids"], d["cpos"])
            with torch.no_grad():
                gz = np.concatenate([m(torch.from_numpy(x[i:i + 8192])).numpy() for i in range(0, len(x), 8192)])
            z = gz + priors(d["meta"], table, kp) @ beta
            if sp == "devpairs":
                pm = pair_metrics(pairs, span_pred(d["meta"], z))
                res["pairs_node"] = pm["node"]["acc"]
                res["pairs_all"] = pm["all"]["acc"]
            else:
                res["heldout_auc"] = auc(z, d["y"])
        out[name] = res
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--data", required=True)
    ap.add_argument("--split", default="ho-dev")
    ap.add_argument("--prior", default="")
    ap.add_argument("--golden", type=int, default=20)
    ap.add_argument("--int8-check", action="store_true", help="also score held-out AUC and devpairs with every "
                    "weight matrix rounded to int8 (per output row), the size the paper quotes")
    ap.add_argument("--pairs", default="/workspace/d2-e6/devpairs-v2/pairs.jsonl")
    a = ap.parse_args()
    run = Path(a.run)
    cfg = json.load(open(run / "config.json"))
    model = G(cfg["net_vocab"], cfg["emb"], cfg["width"], cfg["layers"], dropout=0.0)
    model.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
    model.eval()
    torch.onnx.export(model, (torch.zeros(1, SEQ, dtype=torch.int32),), str(run / "g.onnx"), input_names=["ids"],
                      output_names=["logit"], opset_version=14, dynamo=False)
    d = load(Path(a.data), a.split)
    x = d["ids"] if cfg.get("word_identity") else blank(d["ids"], d["cpos"])
    pick = np.random.default_rng(0).choice(len(x), a.golden, replace=False)
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 1
    opts.inter_op_num_threads = 1
    sess = ort.InferenceSession(str(run / "g.onnx"), opts, providers=["CPUExecutionProvider"])
    worst, rows, outs = 0.0, [], []
    with torch.no_grad():
        for i in pick:
            xi = x[i:i + 1].astype(np.int32)
            z = sess.run(["logit"], {"ids": xi})[0]
            worst = max(worst, float(np.abs(z - model(torch.from_numpy(xi)).numpy()).max()))
            rows.append(xi[0].tolist())
            outs.append(float(z.reshape(-1)[0]))
    t = []
    for i in range(300):
        xi = x[pick[i % len(pick)]:pick[i % len(pick)] + 1].astype(np.int32)
        t0 = time.perf_counter()
        sess.run(["logit"], {"ids": xi})
        t.append(time.perf_counter() - t0)
    params = sum(p.numel() for p in model.parameters())
    info = {"params": params, "onnx_bytes": (run / "g.onnx").stat().st_size, "fp16_bytes": 2 * params,
            "int8_bytes": params, "max_abs_diff_onnx_vs_torch": worst,
            "ms_per_candidate_onnxruntime_1thread": {"p50": 1000 * float(np.median(t[50:])),
                                                     "p90": 1000 * float(np.percentile(t[50:], 90))}}
    if a.prior:
        table = json.load(open(a.prior))
        words = sorted(table)
        v = np.array([table[w] if isinstance(table[w], list) else [table[w]] for w in words], dtype=np.float32)
        scale = float(np.abs(v).max() / 127)
        np.round(v / scale).astype(np.int8).tofile(run / "prior-int8.bin")
        json.dump({"words": len(words), "scale": scale, "default": 0.0, "order": "sorted(pi.json keys)",
                   "beta": cfg.get("beta_final")}, open(run / "prior-scale.json", "w"))
        info["prior_int8_bytes"] = int(v.size)
        info["prior_max_quant_error"] = float(np.abs(np.round(v / scale) * scale - v).max())
    if a.int8_check:
        info["int8_check"] = int8_check(model, cfg, Path(a.data), a.prior, a.split, a.pairs)
    json.dump({"ids": rows, "logit": outs, "max_abs_diff_onnx_vs_torch": worst}, open(run / "golden-io.json", "w"))
    json.dump(info, open(run / "export.json", "w"), indent=1)
    print(json.dumps(info))
    assert worst < 1e-4, worst


if __name__ == "__main__":
    main()

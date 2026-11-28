"""Train D2, the whole-screen tagger, on pii-screen-v1 windows (ml/model/D2.md): embedding + learned positions +
nn.TransformerEncoder over 128 tokens, and a 2-way softmax at every token; the loss counts only candidate
positions. Evaluates on the generated dev split(s) and the generated dev pairs; never on the frozen test set.

Usage: python train_d2.py --data <dir with <split>.ids.bin/.labels.bin/.kind.bin/.meta.jsonl> --run <out dir>
       --train ho-train[,more splits] --dev ho-dev [--dev2 dev] [--layers 3] [--width 128] [--epochs 6] [--seed 0]
       [--hdr-drop 0.0] [--gist-drop 0.0] [--shift 0] [--node-drop 0.0]
Writes <run>/model.pt, config.json, metrics.json, <dev>-scores.npy, devpairs-pred.jsonl.
"""

from __future__ import annotations

import argparse
import json
import math
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import pairs_score
import torch
from torch import nn

SEQ, VOCAB, PAD, NODE_ANY = 128, 8192, 0, 3
HEADER, GIST = 1, 3


class D2(nn.Module):
    def __init__(self, vocab: int, d: int, layers: int, heads: int = 4, seq: int = SEQ, dropout: float = 0.1):
        super().__init__()
        self.emb = nn.Embedding(vocab, d)
        self.pos = nn.Parameter(torch.randn(1, seq, d) * 0.02)
        layer = nn.TransformerEncoderLayer(d, heads, dim_feedforward=4 * d, dropout=dropout, batch_first=True,
                                           activation="gelu")
        self.enc = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
        self.head = nn.Linear(d, 2)

    def logits(self, ids: torch.Tensor) -> torch.Tensor:
        return self.head(self.enc(self.emb(ids) + self.pos))

    def forward(self, ids: torch.Tensor) -> torch.Tensor:
        return torch.softmax(self.logits(ids), dim=-1)


def load(data: Path, split: str, with_meta: bool = True):
    p = str(data / split)
    ids = np.fromfile(p + ".ids.bin", dtype="<i4").reshape(-1, SEQ)
    labels = np.fromfile(p + ".labels.bin", dtype=np.int8).reshape(-1, SEQ)
    kind = np.fromfile(p + ".kind.bin", dtype=np.uint8).reshape(-1, SEQ)
    meta: list[dict] = []
    if with_meta:
        with open(p + ".meta.jsonl", encoding="utf-8") as fh:
            meta = [json.loads(line) for line in fh]
    assert ids.shape == labels.shape == kind.shape, split
    return ids, labels, kind, meta


@torch.no_grad()
def predict(model: nn.Module, ids: np.ndarray, meta: list[dict], dev: torch.device, bs: int = 1024) -> np.ndarray:
    """The score of every candidate in meta: p[1] at its (row, pos)."""
    model.eval()
    probs = []
    for i in range(0, len(ids), bs):
        x = torch.from_numpy(ids[i:i + bs]).to(dev)
        probs.append(model(x)[..., 1].float().cpu().numpy())
    p = np.concatenate(probs)
    rows = np.array([m["row"] for m in meta])
    pos = np.array([m["pos"] for m in meta])
    return p[rows, pos]


def auc(scores: np.ndarray, labels: np.ndarray) -> float:
    order = np.argsort(scores, kind="stable")
    ranks = np.empty(len(scores))
    ranks[order] = np.arange(1, len(scores) + 1)
    pos = labels == 1
    n1, n0 = pos.sum(), (~pos).sum()
    return float((ranks[pos].sum() - n1 * (n1 + 1) / 2) / (n1 * n0))


def operating_points(scores: np.ndarray, labels: np.ndarray) -> dict:
    neg = np.sort(scores[labels == 0])[::-1]
    pos = scores[labels == 1]
    out = {}
    for fpr in [0.001, 0.005, 0.01, 0.02, 0.05]:
        k = max(int(fpr * len(neg)), 1)
        thr = float(neg[k - 1]) + 1e-7
        out[str(fpr)] = {"threshold": thr, "recall": float((pos >= thr).mean())}
    return out


def dev_metrics(scores: np.ndarray, meta: list[dict], unseen: set[str]) -> dict:
    y = np.array([1 if m["type"] else 0 for m in meta])
    out = {"n": len(y), "pos": int(y.sum()), "auc": auc(scores, y), "ops": operating_points(scores, y)}
    tpl = np.array([m["template"] for m in meta])
    per = {}
    for t in sorted(set(tpl)):
        mask = tpl == t
        if 0 < y[mask].sum() < mask.sum():
            per[t] = auc(scores[mask], y[mask])
    out["auc_by_template"] = per
    out["auc_template_mean"] = float(np.mean(list(per.values()))) if per else None
    is_unseen = np.array([m["word"].lower() in unseen for m in meta])
    for name, mask in [("seen_pos", (y == 1) & ~is_unseen), ("unseen_pos", (y == 1) & is_unseen)]:
        out[name] = {f: float((scores[mask] >= op["threshold"]).mean()) if mask.any() else None
                     for f, op in out["ops"].items()}
    return out


def pair_predictions(meta: list[dict], scores: np.ndarray) -> dict[str, list[dict]]:
    pred: dict[str, list[dict]] = defaultdict(list)
    for m, s in zip(meta, scores):
        pred[f"{m['screen']}:{m['node']}"].append({"start": m["start"], "end": m["end"], "score": float(s)})
    return pred


def pair_metrics(pairs: list[dict], pred: dict) -> dict:
    out = {}
    for name, keep in [("all", lambda p: True), ("node", lambda p: p["kind"] == "node"),
                       ("word", lambda p: p["kind"] == "word"), ("L", lambda p: p["range"] == "L"),
                       ("R", lambda p: p["range"] == "R"), ("S", lambda p: p["range"] == "S")]:
        ps = [p for p in pairs if keep(p)]
        acc = [pairs_score.credit(pairs_score.score(pred, p["a"]), pairs_score.score(pred, p["b"])) for p in ps]
        lo, hi = pairs_score.interval(acc)
        out[name] = {"n": len(ps), "acc": sum(acc) / len(ps), "ci": [lo, hi]}
    return out


def augment(x: torch.Tensor, kind: torch.Tensor, hdr_drop: float, gist_drop: float, g: torch.Generator):
    """Structure dropout: per window, every node header becomes NODE_ANY (prob hdr_drop) and the gist PAD
    (prob gist_drop), so the model cannot lean on layout alone."""
    if hdr_drop > 0:
        w = torch.rand(x.shape[0], 1, device=x.device, generator=g) < hdr_drop
        x = torch.where(w & (kind == HEADER), torch.full_like(x, NODE_ANY), x)
    if gist_drop > 0:
        w = torch.rand(x.shape[0], 1, device=x.device, generator=g) < gist_drop
        x = torch.where(w & (kind == GIST), torch.full_like(x, PAD), x)
    return x


def shift(x: torch.Tensor, y: torch.Tensor, k: torch.Tensor, most: int, g: torch.Generator):
    """Move each window right by a random 0..most-1 tokens (PAD in front, the tail cut, its labels dropped), so an
    absolute position stops naming a template's slot."""
    if most <= 1:
        return x, y, k
    s = torch.randint(0, most, (x.shape[0], 1), device=x.device, generator=g)
    src = torch.arange(SEQ, device=x.device).unsqueeze(0) - s
    ok = src >= 0
    src = src.clamp(min=0)
    x = torch.where(ok, torch.gather(x, 1, src), torch.full_like(x, PAD))
    y = torch.where(ok, torch.gather(y, 1, src), torch.full_like(y, -1))
    k = torch.where(ok, torch.gather(k, 1, src), torch.zeros_like(k))
    return x, y, k


def node_drop(x: torch.Tensor, y: torch.Tensor, k: torch.Tensor, q: float, g: torch.Generator):
    """Blank each node (its header and text, with its labels) with probability q, so the model learns to decide
    from the word and whatever context is left instead of from a template's full layout."""
    if q <= 0:
        return x, y
    node = torch.cumsum((k == HEADER).long(), dim=1)  # 0 = prefix, 1.. = node index in the window
    drop = torch.rand(x.shape[0], SEQ + 1, device=x.device, generator=g) < q
    drop[:, 0] = False
    hit = torch.gather(drop, 1, node)
    return torch.where(hit, torch.full_like(x, PAD), x), torch.where(hit, torch.full_like(y, -1), y)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--run", required=True)
    ap.add_argument("--train", default="ho-train")
    ap.add_argument("--dev", default="ho-dev")
    ap.add_argument("--dev2", default="")
    ap.add_argument("--devpairs", default="devpairs")
    ap.add_argument("--split", default="split.json")
    ap.add_argument("--layers", type=int, default=3)
    ap.add_argument("--width", type=int, default=128)
    ap.add_argument("--heads", type=int, default=4)
    ap.add_argument("--epochs", type=int, default=6)
    ap.add_argument("--bs", type=int, default=256)
    ap.add_argument("--lr", type=float, default=5e-4)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--hdr-drop", type=float, default=0.0)
    ap.add_argument("--gist-drop", type=float, default=0.0)
    ap.add_argument("--shift", type=int, default=0)
    ap.add_argument("--node-drop", type=float, default=0.0)
    ap.add_argument("--pairs", default="/workspace/shared/devpairs-v2/pairs.jsonl")
    a = ap.parse_args()
    torch.manual_seed(a.seed)
    np.random.seed(a.seed)
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    data, run = Path(a.data), Path(a.run)
    run.mkdir(parents=True, exist_ok=True)

    parts = [load(data, t, with_meta=False) for t in a.train.split(",")]
    tr_ids, tr_y, tr_k = (np.concatenate([p[i] for p in parts]) for i in range(3))
    devs = [(a.dev, load(data, a.dev))] + ([(a.dev2, load(data, a.dev2))] if a.dev2 else [])
    dp_ids, _, _, dp_meta = load(data, a.devpairs)
    with open(a.pairs, encoding="utf-8") as fh:
        pairs = [json.loads(line) for line in fh if line.strip()]
    unseen = set(json.load(open(data / a.split))["unseen"])

    model = D2(VOCAB, a.width, a.layers, a.heads).to(dev)
    params = sum(p.numel() for p in model.parameters())
    opt = torch.optim.AdamW(model.parameters(), lr=a.lr, weight_decay=0.01)
    x_all = torch.from_numpy(tr_ids).to(dev)
    y_all = torch.from_numpy(tr_y.astype(np.int64)).to(dev)
    k_all = torch.from_numpy(tr_k).to(dev)
    n = len(x_all)
    steps = a.epochs * math.ceil(n / a.bs)
    warm = max(steps // 50, 1)
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: min(1.0, (s + 1) / warm) * 0.5 * (1 + math.cos(math.pi * min(s, steps) / steps)))
    lossf = nn.CrossEntropyLoss(ignore_index=-1)
    g = torch.Generator(device=dev)
    g.manual_seed(a.seed)
    t0 = time.time()
    history = []
    for ep in range(a.epochs):
        model.train()
        perm = torch.randperm(n, device=dev, generator=g)
        total, cnt = 0.0, 0
        for i in range(0, n, a.bs):
            idx = perm[i:i + a.bs]
            x, y, k = shift(x_all[idx], y_all[idx], k_all[idx], a.shift, g)
            x, y = node_drop(x, y, k, a.node_drop, g)
            x = augment(x, k, a.hdr_drop, a.gist_drop, g)
            with torch.autocast(device_type=dev.type, dtype=torch.bfloat16, enabled=dev.type == "cuda"):
                lg = model.logits(x)
            loss = lossf(lg.float().reshape(-1, 2), y.reshape(-1))
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            total += loss.item()
            cnt += 1
        name, (ids, _, _, meta) = devs[0]
        s = predict(model, ids, meta, dev)
        y = np.array([1 if m["type"] else 0 for m in meta])
        pm = pair_metrics(pairs, pair_predictions(dp_meta, predict(model, dp_ids, dp_meta, dev)))
        h = {"epoch": ep + 1, "train_loss": total / cnt, f"{name}_auc": auc(s, y),
             f"{name}_r@1%": operating_points(s, y)["0.01"]["recall"], "pairs_all": pm["all"]["acc"],
             "pairs_S": pm["S"]["acc"], "seconds": round(time.time() - t0, 1)}
        history.append(h)
        print(json.dumps(h), flush=True)

    metrics: dict = {"params": params, "history": history}
    for name, (ids, _, _, meta) in devs:
        s = predict(model, ids, meta, dev)
        np.save(run / f"{name}-scores.npy", s)
        metrics[name] = dev_metrics(s, meta, unseen)
    dp_s = predict(model, dp_ids, dp_meta, dev)
    pred = pair_predictions(dp_meta, dp_s)
    with open(run / "devpairs-pred.jsonl", "w", encoding="utf-8") as fh:
        for k, v in pred.items():
            fh.write(json.dumps({"id": k, "spans": v}) + "\n")
    metrics["pairs"] = pair_metrics(pairs, pred)
    cfg = {"arch": "d2", "layers": a.layers, "width": a.width, "heads": a.heads, "vocab": VOCAB, "seq": SEQ,
           "epochs": a.epochs, "bs": a.bs, "lr": a.lr, "seed": a.seed, "hdr_drop": a.hdr_drop,
           "gist_drop": a.gist_drop, "shift": a.shift, "node_drop": a.node_drop, "encoder": "pii-screen-v1", "data": str(data), "train": a.train}
    torch.save(model.state_dict(), run / "model.pt")
    json.dump(cfg, open(run / "config.json", "w"), indent=1)
    json.dump(metrics, open(run / "metrics.json", "w"), indent=1)
    summary = {"params": params, "pairs": {k: round(v["acc"], 4) for k, v in metrics["pairs"].items()}}
    for name, _ in devs:
        m = metrics[name]
        summary[name] = {"auc": round(m["auc"], 4), "tpl_mean": m["auc_template_mean"],
                         "recall": {f: round(o["recall"], 3) for f, o in m["ops"].items()}}
    print(json.dumps(summary), flush=True)


if __name__ == "__main__":
    main()

"""Train the PII reviewer on pii-encode-v3 ids: D1 (the transformer classifier device-a11y converted and timed:
embedding + learned positions + nn.TransformerEncoder, GELU, CLS head, softmax) or D3 (bag of ids: embedding, mean,
MLP). Evaluates on the generated dev split and the generated dev pairs; never on the frozen test set.

Usage: python train.py --data <dir with train/dev/devpairs .ids.bin/.labels.bin/.meta.jsonl> --run <out dir>
       [--arch d1|d3] [--layers 4] [--width 128] [--epochs 3] [--seed 0] [--ablate structure]
       [--holdout-family <family>]  (needs lofo.py's families.json and .family.bin in --data)
Writes <run>/model.pt, config.json, metrics.json, dev-scores.npy, devpairs-pred.jsonl.
"""

from __future__ import annotations

import argparse
import json
import math
import time
from collections import defaultdict
from pathlib import Path

import lofo
import numpy as np
import pairs_score
import torch
from torch import nn
from train_view import structure_off

SEQ, VOCAB, PAD, CLS, SEP = 64, 8192, 0, 1, 2


class D1(nn.Module):
    def __init__(self, vocab: int, d: int, layers: int, heads: int = 4, seq: int = SEQ, dropout: float = 0.1):
        super().__init__()
        self.emb = nn.Embedding(vocab, d)
        self.pos = nn.Parameter(torch.randn(1, seq, d) * 0.02)
        layer = nn.TransformerEncoderLayer(d, heads, dim_feedforward=4 * d, dropout=dropout, batch_first=True,
                                           activation="gelu")
        self.enc = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
        self.head = nn.Linear(d, 2)

    def logits(self, ids: torch.Tensor) -> torch.Tensor:
        h = self.enc(self.emb(ids) + self.pos)
        return self.head(h[:, 0, :])

    def forward(self, ids: torch.Tensor) -> torch.Tensor:
        return torch.softmax(self.logits(ids), dim=-1)


class D3(nn.Module):
    def __init__(self, vocab: int, d: int = 32, hidden: int = 64):
        super().__init__()
        self.emb = nn.Embedding(vocab, d)
        self.mlp = nn.Sequential(nn.Linear(d, hidden), nn.ReLU(), nn.Linear(hidden, 2))

    def logits(self, ids: torch.Tensor) -> torch.Tensor:
        return self.mlp(self.emb(ids).mean(dim=1))

    def forward(self, ids: torch.Tensor) -> torch.Tensor:
        return torch.softmax(self.logits(ids), dim=-1)


def segments(ids: np.ndarray) -> np.ndarray:
    """Per position: 0 header (CLS ... before the first SEP), 1 node segment (from the first SEP up to the second),
    2 label and neighbours (from the second SEP on)."""
    return np.minimum(np.cumsum(ids == SEP, axis=1) - (ids == SEP), 2)


def load(prefix: Path, with_meta: bool = True) -> tuple[np.ndarray, np.ndarray, list[dict]]:
    ids = np.fromfile(str(prefix) + ".ids.bin", dtype="<i4").reshape(-1, SEQ)
    labels = np.fromfile(str(prefix) + ".labels.bin", dtype=np.uint8)
    meta: list[dict] = []
    if with_meta:
        with open(str(prefix) + ".meta.jsonl", encoding="utf-8") as fh:
            meta = [json.loads(line) for line in fh]
        assert len(ids) == len(meta), prefix
    assert len(ids) == len(labels), prefix
    return ids, labels, meta


@torch.no_grad()
def predict(model: nn.Module, ids: np.ndarray, dev: torch.device, bs: int = 8192) -> np.ndarray:
    model.eval()
    out = []
    for i in range(0, len(ids), bs):
        x = torch.from_numpy(ids[i:i + bs]).to(dev)
        out.append(model(x)[:, 1].float().cpu().numpy())
    return np.concatenate(out)


def auc(scores: np.ndarray, labels: np.ndarray) -> float:
    order = np.argsort(scores)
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


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--run", required=True)
    ap.add_argument("--arch", default="d1", choices=["d1", "d3"])
    ap.add_argument("--layers", type=int, default=4)
    ap.add_argument("--width", type=int, default=128)
    ap.add_argument("--epochs", type=int, default=3)
    ap.add_argument("--bs", type=int, default=1024)
    ap.add_argument("--lr", type=float, default=0.0)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--ablate", default="", choices=["", "structure"])
    ap.add_argument("--struct-drop", type=float, default=0.0,
                    help="share of training rows shown with structure off (A1 view), so word evidence is learned too")
    ap.add_argument("--seg-drop", type=float, default=0.0,
                    help="per row, chance to blank the header (role, flags, gist) and, separately, label+neighbours")
    ap.add_argument("--pairs", default="/workspace/shared/devpairs-v2/pairs.jsonl")
    ap.add_argument("--holdout-family", default="", help="train without this family, report on its dev rows")
    a = ap.parse_args()
    torch.manual_seed(a.seed)
    np.random.seed(a.seed)
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    data, run = Path(a.data), Path(a.run)
    run.mkdir(parents=True, exist_ok=True)

    tr_ids, tr_y, _ = load(data / "train", with_meta=False)
    dv_ids, dv_y, dv_meta = load(data / "dev")
    dp_ids, _, dp_meta = load(data / "devpairs")
    dv_held = None
    if a.holdout_family:
        names = json.load(open(data / "families.json"))
        fid = names.index(a.holdout_family)
        tr_fam = np.fromfile(data / "train.family.bin", dtype=np.uint8)
        dv_held = np.fromfile(data / "dev.family.bin", dtype=np.uint8) == fid
        assert len(tr_fam) == len(tr_ids) and len(dv_held) == len(dv_ids), "family index does not match the data"
        tr_ids, tr_y = tr_ids[tr_fam != fid], tr_y[tr_fam != fid]
    if a.ablate == "structure":
        tr_ids, dv_ids, dp_ids = structure_off(tr_ids), structure_off(dv_ids), structure_off(dp_ids)
    with open(a.pairs, encoding="utf-8") as fh:
        pairs = [json.loads(line) for line in fh if line.strip()]

    if a.arch == "d1":
        model = D1(VOCAB, a.width, a.layers)
        lr = a.lr or 5e-4
    else:
        model = D3(VOCAB)
        lr = a.lr or 3e-3
    model.to(dev)
    params = sum(p.numel() for p in model.parameters())
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=0.01)
    x_all = torch.from_numpy(tr_ids).to(dev)
    if a.struct_drop > 0:
        x_a1 = torch.from_numpy(structure_off(tr_ids)).to(dev)
    if a.seg_drop > 0:
        seg = torch.from_numpy(segments(tr_ids)).to(dev)
        pos = torch.arange(SEQ, device=dev)[None, :]
        is_sep = x_all == SEP
        head_mask = (seg == 0) & (pos >= 3) & ~is_sep  # keep CLS, s:, q: and the SEPs
        ctx_mask = (seg == 2) & ~is_sep
    y_all = torch.from_numpy(tr_y.astype(np.int64)).to(dev)
    n = len(x_all)
    steps = a.epochs * math.ceil(n / a.bs)
    warm = max(steps // 50, 1)
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: min(1.0, (s + 1) / warm) * 0.5 * (1 + math.cos(math.pi * min(s, steps) / steps)))
    lossf = nn.CrossEntropyLoss()
    g = torch.Generator(device=dev)
    g.manual_seed(a.seed)
    t0 = time.time()
    step = 0
    history = []
    for ep in range(a.epochs):
        model.train()
        perm = torch.randperm(n, device=dev, generator=g)
        total = 0.0
        for i in range(0, n, a.bs):
            idx = perm[i:i + a.bs]
            xb = x_all[idx]
            if a.seg_drop > 0:
                r = torch.rand(len(idx), 2, device=dev, generator=g)
                drop = (head_mask[idx] & (r[:, :1] < a.seg_drop)) | (ctx_mask[idx] & (r[:, 1:] < a.seg_drop))
                xb = torch.where(drop, torch.zeros_like(xb), xb)
            if a.struct_drop > 0:
                pick = torch.rand(len(idx), 1, device=dev, generator=g) < a.struct_drop
                xb = torch.where(pick, x_a1[idx], xb)
            with torch.autocast(device_type=dev.type, dtype=torch.bfloat16, enabled=dev.type == "cuda"):
                loss = lossf(model.logits(xb), y_all[idx])
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            step += 1
            total += loss.item() * len(idx)
        dv_s = predict(model, dv_ids, dev)
        pm = pair_metrics(pairs, pair_predictions(dp_meta, predict(model, dp_ids, dev)))
        h = {"epoch": ep + 1, "train_loss": total / n, "dev_auc": auc(dv_s, dv_y), "pairs_all": pm["all"]["acc"],
             "seconds": round(time.time() - t0, 1)}
        history.append(h)
        print(json.dumps(h), flush=True)

    dv_s = predict(model, dv_ids, dev)
    dp_s = predict(model, dp_ids, dev)
    np.save(run / "dev-scores.npy", dv_s)
    pred = pair_predictions(dp_meta, dp_s)
    with open(run / "devpairs-pred.jsonl", "w", encoding="utf-8") as fh:
        for k, v in pred.items():
            fh.write(json.dumps({"id": k, "spans": v}) + "\n")
    split = json.load(open(data / "split.json"))
    unseen = set(split["unseen"])
    is_unseen = np.array([m["word"].lower() in unseen for m in dv_meta])
    pos = dv_y == 1
    ops = operating_points(dv_s, dv_y)
    slices = {}
    for name, mask in [("seen_pos", pos & ~is_unseen), ("unseen_pos", pos & is_unseen)]:
        slices[name] = {thr: float((dv_s[mask] >= op["threshold"]).mean()) if mask.any() else None
                        for thr, op in ops.items()}
    metrics = {"params": params, "dev_auc": auc(dv_s, dv_y), "operating_points": ops,
               "recall_by_slice_at_fpr": slices, "pairs": pair_metrics(pairs, pred), "history": history}
    if dv_held is not None:
        metrics["holdout"] = {"family": a.holdout_family, **lofo.holdout_report(dv_s, dv_y, dv_held)}
    cfg = {"arch": a.arch, "layers": a.layers, "width": a.width, "heads": 4, "vocab": VOCAB, "seq": SEQ,
           "epochs": a.epochs, "bs": a.bs, "lr": lr, "seed": a.seed, "ablate": a.ablate, "struct_drop": a.struct_drop, "seg_drop": a.seg_drop, "holdout_family": a.holdout_family, "encoder": "pii-encode-v3",
           "data": str(data)}
    torch.save(model.state_dict(), run / "model.pt")
    json.dump(cfg, open(run / "config.json", "w"), indent=1)
    json.dump(metrics, open(run / "metrics.json", "w"), indent=1)
    print(json.dumps({"params": params, "dev_auc": metrics["dev_auc"], "pairs": metrics["pairs"],
                      "ops": ops, "slices": slices}), flush=True)


if __name__ == "__main__":
    main()

"""The tiny student of the 8B judge: D1's shape, small, on the same pii-encode-v3 ids. Cross-entropy on the
construction labels for every row, plus (arms jrank / cpair) a ranking loss on same-word context pairs.

  base    construction labels only
  cpair   + pairs ordered by construction labels (control: same candidates, same loss, no judge)
  jrank   + pairs ordered by the 8B judge; --real adds the judge's preferences on real stock screens

Usage: python train_student.py --data <data dir> --prep <prep dir> --run <dir> --arm jrank --size s --seed 0
         [--lam 0.5] [--exclude comms,media,orders,travel,wallet] [--drop-app <bundle>] --bundle <bakeoff bundle>
Writes model.pt, config.json, metrics.json and {devpairs,realdev,heldout,devhard}.pred.jsonl in the run dir.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch
from torch import nn

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "model" / "py"))
import lofo  # noqa: E402
import train  # noqa: E402

import prefs  # noqa: E402

SEQ, VOCAB, SEP = 64, 8192, 2
SIZES = {"xxs": (8, 32), "xs": (16, 48), "s": (32, 64), "m": (48, 96)}  # (embedding width, model width), 2 layers, 4 heads


class Student(nn.Module):
    def __init__(self, emb: int, d: int, layers: int = 2, vocab: int = VOCAB):
        super().__init__()
        self.emb = nn.Embedding(vocab, emb)
        self.up = nn.Linear(emb, d)
        self.pos = nn.Parameter(torch.randn(1, SEQ, d) * 0.02)
        layer = nn.TransformerEncoderLayer(d, 4, dim_feedforward=2 * d, dropout=0.1, batch_first=True,
                                           activation="gelu")
        self.enc = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
        self.head = nn.Linear(d, 2)

    def logits(self, ids: torch.Tensor) -> torch.Tensor:
        h = self.enc(self.up(self.emb(ids)) + self.pos)
        return self.head(h[:, 0, :])

    def forward(self, ids: torch.Tensor) -> torch.Tensor:
        return torch.softmax(self.logits(ids), dim=-1)


def drop_segments(xb: torch.Tensor, p: float, g: torch.Generator) -> torch.Tensor:
    """train.py's segment dropout, computed per batch: blank the header (keeping CLS, s:, q:) and, separately,
    label + neighbours."""
    is_sep = xb == SEP
    seg = (is_sep.long().cumsum(1) - is_sep.long()).clamp(max=2)
    pos = torch.arange(SEQ, device=xb.device)[None, :]
    r = torch.rand(len(xb), 2, device=xb.device, generator=g)
    head = (seg == 0) & (pos >= 3) & ~is_sep & (r[:, :1] < p)
    ctx = (seg == 2) & ~is_sep & (r[:, 1:] < p)
    return torch.where(head | ctx, torch.zeros_like(xb), xb)


def spans(meta_path: Path, scores: np.ndarray, out: Path) -> dict:
    pred: dict[str, list[dict]] = defaultdict(list)
    with open(meta_path, encoding="utf-8") as fh:
        for line, s in zip(fh, scores, strict=True):
            m = json.loads(line)
            pred[m["id"]].append({"start": m["start"], "end": m["end"], "score": float(s)})
    with open(out, "w", encoding="utf-8") as fh:
        fh.writelines(json.dumps({"id": k, "spans": v}) + "\n" for k, v in pred.items())
    return pred


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--prep", required=True)
    ap.add_argument("--bundle", required=True)
    ap.add_argument("--run", required=True)
    ap.add_argument("--arm", required=True, choices=["base", "cpair", "jrank"])
    ap.add_argument("--real", action="store_true")
    ap.add_argument("--size", default="s", choices=list(SIZES))
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--epochs", type=int, default=3)
    ap.add_argument("--bs", type=int, default=1024)
    ap.add_argument("--pair-bs", type=int, default=256)
    ap.add_argument("--lr", type=float, default=1e-3)
    ap.add_argument("--lam", type=float, default=0.5)
    ap.add_argument("--gap", type=float, default=2.0)
    ap.add_argument("--pair-filter", default="all", choices=["all", "differ", "agree", "real"], help="jrank only")
    ap.add_argument("--struct-drop", type=float, default=0.5)
    ap.add_argument("--seg-drop", type=float, default=0.3)
    ap.add_argument("--exclude", default="", help="families the model must not see (comma separated)")
    ap.add_argument("--drop-app", default="", help="real screens of this app are left out too")
    ap.add_argument("--device", default="cuda", choices=["cuda", "cpu"])
    ap.add_argument("--threads", type=int, default=32, help="CPU threads with --device cpu")
    a = ap.parse_args()
    torch.manual_seed(a.seed)
    if a.device == "cpu":
        torch.set_num_threads(a.threads)
    dev = torch.device(a.device)
    data, prep, run, bundle = Path(a.data), Path(a.prep), Path(a.run), Path(a.bundle)
    run.mkdir(parents=True, exist_ok=True)

    names = json.load(open(data / "families.json"))
    excluded = [names.index(f) for f in a.exclude.split(",") if f]
    tr_ids, tr_y, _ = train.load(data / "train", with_meta=False)
    tr_fam = np.fromfile(data / "train.family.bin", dtype=np.uint8)
    keep = ~np.isin(tr_fam, excluded)
    if a.drop_app:
        # the tail of the train split is the real negatives, realneg repeated whole
        _, _, meta = train.load(data / "realneg")
        apps = {}
        with open(data / "chunks" / "realneg.jsonl", encoding="utf-8") as fh:
            for line in fh:
                s = json.loads(line)
                apps[s["screen"]] = s["raw"]["app"]
        n_real = int((tr_fam == names.index(lofo.REAL)).sum())
        assert n_real % len(meta) == 0 and (tr_fam[-n_real:] == names.index(lofo.REAL)).all()
        keep[-n_real:] &= np.tile([apps[m["screen"]] != a.drop_app for m in meta], n_real // len(meta))
    x_all = torch.from_numpy(tr_ids[keep]).to(dev)
    x_a1 = torch.from_numpy(np.load(prep / "a1.npy")[keep]).to(dev)
    y_all = torch.from_numpy(tr_y[keep].astype(np.int64)).to(dev)
    del tr_ids

    n_pairs = 0
    if a.arm != "base":
        t = np.load(prep / "teach.npz")
        use = ~np.isin(t["family"], excluded)
        real = t["family"] < 0
        if not (a.real and a.arm == "jrank"):
            use &= ~real
        if a.drop_app:
            use &= t["app"] != a.drop_app
        word = t["word"][use]
        if a.arm == "jrank":
            hi, lo, w = prefs.make_pairs(word, t["z"][use], a.gap, 8, a.seed)
            hi, lo, w = prefs.filter_pairs(hi, lo, w, t["y"][use], a.pair_filter)
        else:
            hi, lo, w = prefs.make_pairs(word, t["y"][use].astype(float), 1.0, 8, a.seed, 1.0)
        n_pairs = len(hi)
        assert n_pairs > 200, f"only {n_pairs} pairs"
        px = torch.from_numpy(t["ids"][use]).to(dev)
        phi, plo = torch.from_numpy(hi).to(dev), torch.from_numpy(lo).to(dev)
        pw = torch.from_numpy(w).to(dev)
        # the same average pull in every arm, whatever the weights' scale
        pw = pw / pw.mean()
    print(json.dumps({"train_rows": len(x_all), "pairs": n_pairs}), flush=True)

    emb, d = SIZES[a.size]
    model = Student(emb, d).to(dev)
    params = sum(p.numel() for p in model.parameters())
    opt = torch.optim.AdamW(model.parameters(), lr=a.lr, weight_decay=0.01)
    n = len(x_all)
    steps = a.epochs * math.ceil(n / a.bs)
    warm = max(steps // 50, 1)
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: min(1.0, (s + 1) / warm) * 0.5 * (1 + math.cos(math.pi * min(s, steps) / steps)))
    g = torch.Generator(device=dev)
    g.manual_seed(a.seed)
    t0 = time.time()
    for ep in range(a.epochs):
        model.train()
        perm = torch.randperm(n, device=dev, generator=g)
        tot_ce = tot_rank = torch.zeros((), device=dev)
        count = 0
        t_ep = time.time()
        for i in range(0, n, a.bs):
            idx = perm[i:i + a.bs]
            xb = drop_segments(x_all[idx], a.seg_drop, g)
            pick = torch.rand(len(idx), 1, device=dev, generator=g) < a.struct_drop
            xb = torch.where(pick, x_a1[idx], xb)
            if n_pairs:
                k = torch.randint(0, n_pairs, (a.pair_bs,), device=dev, generator=g)
                xb = torch.cat([xb, px[phi[k]], px[plo[k]]])
            with torch.autocast(device_type=dev.type, dtype=torch.bfloat16, enabled=dev.type == "cuda"):
                logits = model.logits(xb)
            logits = logits.float()
            ce = nn.functional.cross_entropy(logits[:len(idx)], y_all[idx])
            loss = ce
            if n_pairs:
                s = logits[len(idx):, 1] - logits[len(idx):, 0]
                rank = (pw[k] * nn.functional.softplus(-(s[:a.pair_bs] - s[a.pair_bs:]))).mean()
                loss = ce + a.lam * rank
                tot_rank = tot_rank + rank.detach()
            tot_ce = tot_ce + ce.detach()
            count += 1
            if ep == 0 and count == 100:
                print(json.dumps({"ms_per_step": round((time.time() - t_ep) * 10, 1)}), flush=True)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
        print(json.dumps({"epoch": ep + 1, "ce": float(tot_ce) / count, "rank": float(tot_rank) / count,
                          "seconds": round(time.time() - t0, 1)}), flush=True)

    torch.save(model.state_dict(), run / "model.pt")
    cfg = {**vars(a), "emb": emb, "width": d, "layers": 2, "params": params, "pairs": n_pairs, "train_rows": n}
    json.dump(cfg, open(run / "config.json", "w"), indent=1)
    dv_ids, dv_y, _ = train.load(data / "dev", with_meta=False)
    dv_fam = np.fromfile(data / "dev.family.bin", dtype=np.uint8)
    dv_s = train.predict(model, dv_ids, dev)
    seen = ~np.isin(dv_fam, excluded)
    metrics = {"params": params, "dev_auc": train.auc(dv_s[seen], dv_y[seen]),
               "ops": train.operating_points(dv_s[seen], dv_y[seen])}
    if excluded:
        metrics["excluded_dev_auc"] = train.auc(dv_s[~seen], dv_y[~seen])
    for name in ["devpairs", "realdev", "heldout", "devhard"]:
        ids = np.fromfile(bundle / f"{name}.ids.bin", dtype="<i4").reshape(-1, SEQ)
        pred = spans(bundle / f"{name}.meta.jsonl", train.predict(model, ids, dev), run / f"{name}.pred.jsonl")
        if name == "devpairs":
            with open(bundle / "pairs.jsonl", encoding="utf-8") as fh:
                pairs = [json.loads(line) for line in fh if line.strip()]
            metrics["devpairs"] = train.pair_metrics(pairs, pred)
    json.dump(metrics, open(run / "metrics.json", "w"), indent=1)
    print(json.dumps({"params": params, "dev_auc": metrics["dev_auc"], "node": metrics["devpairs"]["node"],
                      "at_0.1%": metrics["ops"]["0.001"]}), flush=True)


if __name__ == "__main__":
    main()

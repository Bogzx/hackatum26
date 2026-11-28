"""Train one point of the size sweep: a Tiny model on the D1 training data, optionally distilled from a D1 teacher's
logits, quantization-aware (--qat) or pruned by magnitude (--sparsity). The recipe around it (structure dropout 0.5,
segment dropout 0.3, AdamW, warmup + cosine, 3 epochs) is the one D1 ships with (train.py).

Usage: python student.py --data <dir> --run <out dir> --vocab 4096 --emb 32 --width 64 --layers 2 --heads 4
       [--teacher <teacher run dir>] [--init <run dir>] [--qat t|q4|<emb>+<rest>] [--sparsity 0.9]
       [--holdout comms,media,...] [--seed 0] [--epochs 3] [--lr 2e-3]
Writes <run>/model.pt and <run>/config.json.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import time
from pathlib import Path

import numpy as np
import torch
from torch.func import functional_call
from torch.nn import functional as F

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import bfw
from model import build
from train import SEP, load, segments
from train_view import structure_off


def fake_quant(name: str, w: torch.Tensor, scheme: str) -> torch.Tensor:
    """Forward with the weights as the file would hold them, backward as if they were the float ones."""
    enc = bfw.tensor_enc(name, w, scheme)
    if enc not in ("q4", "t"):
        return w
    rows = w.reshape(w.shape[0], -1)
    a = rows.detach().abs()
    if enc == "t":
        keep = a > 0.7 * a.mean(dim=1, keepdim=True)
        s = (a * keep).sum(dim=1, keepdim=True) / keep.sum(dim=1, keepdim=True).clamp(min=1)
        q = torch.sign(rows.detach()) * keep * s
    else:
        s = (a.amax(dim=1, keepdim=True) * 0.8 / 7).clamp(min=1e-8)
        q = torch.clamp(torch.round(rows.detach() / s), -7, 7) * s
    return w + (q.reshape(w.shape) - w).detach()


def masks_for(model: torch.nn.Module, sparsity: float) -> dict[str, torch.Tensor]:
    """Magnitude pruning of every matrix (not biases, norms, positions) by the same share: a threshold per matrix,
    because the embedding's weights are many times larger than the layers'."""
    out = {}
    for n, p in model.named_parameters():
        if p.ndim >= 2 and n != "pos":
            a = p.detach().abs()
            thr = a.reshape(-1).kthvalue(max(int(sparsity * a.numel()), 1)).values
            out[n] = a > thr
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--run", required=True)
    ap.add_argument("--vocab", type=int, default=8192)
    ap.add_argument("--emb", type=int, default=128)
    ap.add_argument("--width", type=int, default=128)
    ap.add_argument("--layers", type=int, default=4)
    ap.add_argument("--heads", type=int, default=4)
    ap.add_argument("--teacher", default="")
    ap.add_argument("--init", default="")
    ap.add_argument("--qat", default="")
    ap.add_argument("--sparsity", type=float, default=0.0)
    ap.add_argument("--holdout", default="")
    ap.add_argument("--epochs", type=int, default=3)
    ap.add_argument("--bs", type=int, default=1024)
    ap.add_argument("--lr", type=float, default=2e-3)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--struct-drop", type=float, default=0.5)
    ap.add_argument("--seg-drop", type=float, default=0.3)
    ap.add_argument("--kd", type=float, default=0.7, help="weight of the teacher's soft labels")
    ap.add_argument("--temp", type=float, default=2.0)
    a = ap.parse_args()
    torch.manual_seed(a.seed)
    torch.set_num_threads(2)  # small batches; a pod can have few cores for its many users, and spinning threads slow all
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    data, run = Path(a.data), Path(a.run)
    run.mkdir(parents=True, exist_ok=True)

    ids, y, _ = load(data / "train", with_meta=False)
    if a.holdout:
        names = json.load(open(data / "families.json"))
        held = [names.index(f) for f in a.holdout.split(",")]
        fam = np.fromfile(data / "train.family.bin", dtype=np.uint8)
        assert len(fam) == len(ids), "family index does not match the data"
        keep = ~np.isin(fam, held)
        ids, y = ids[keep], y[keep]

    model = build({"vocab": a.vocab, "emb": a.emb, "width": a.width, "layers": a.layers, "heads": a.heads})
    if a.init:
        model.load_state_dict(torch.load(Path(a.init) / "model.pt", map_location="cpu"))
    model.to(dev)
    teacher = None
    if a.teacher:
        tcfg = json.load(open(Path(a.teacher) / "config.json"))
        # a train.py D1 config has no "emb": it is D1, emb = width
        teacher = build({"emb": tcfg["width"], **tcfg}, dropout=0.0)
        teacher.load_state_dict(torch.load(Path(a.teacher) / "model.pt", map_location="cpu"))
        teacher.to(dev).eval()
        held_t = tcfg.get("holdout", "")
        assert held_t == a.holdout, f"teacher held out {held_t!r}, student {a.holdout!r}: it would leak the families"

    masks = masks_for(model, a.sparsity) if a.sparsity > 0 else {}
    params = dict(model.named_parameters())

    def apply_masks() -> None:
        with torch.no_grad():
            for n, m in masks.items():
                params[n].mul_(m)

    apply_masks()
    # The pods are shared, often with a few GB free on the card: the data stays in host RAM (int16, ids < 8192)
    # and only the batch goes to the card.
    x_all = torch.from_numpy(ids.astype(np.int16))
    x_a1 = torch.from_numpy(structure_off(ids).astype(np.int16))
    seg = torch.from_numpy(segments(ids).astype(np.int8))
    pos = torch.arange(x_all.shape[1])[None, :]
    is_sep = x_all == SEP
    head_mask = (seg == 0) & (pos >= 3) & ~is_sep
    ctx_mask = (seg == 2) & ~is_sep
    y_all = torch.from_numpy(y.astype(np.int64))
    n = len(x_all)
    steps = a.epochs * math.ceil(n / a.bs)
    warm = max(steps // 50, 1)
    opt = torch.optim.AdamW(model.parameters(), lr=a.lr, weight_decay=0.01)
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: min(1.0, (s + 1) / warm) * 0.5 * (1 + math.cos(math.pi * min(s, steps) / steps)))
    g = torch.Generator()
    g.manual_seed(a.seed)
    t0 = time.time()
    for ep in range(a.epochs):
        model.train()
        perm = torch.randperm(n, generator=g)
        total = 0.0
        for i in range(0, n, a.bs):
            idx = perm[i:i + a.bs]
            r = torch.rand(len(idx), 2, generator=g)
            drop = (head_mask[idx] & (r[:, :1] < a.seg_drop)) | (ctx_mask[idx] & (r[:, 1:] < a.seg_drop))
            xb = torch.where(drop, torch.zeros_like(x_all[idx]), x_all[idx])
            pick = torch.rand(len(idx), 1, generator=g) < a.struct_drop
            xb = torch.where(pick, x_a1[idx], xb).int().to(dev)
            yb = y_all[idx].to(dev)
            soft = None
            if teacher is not None:
                with torch.no_grad(), torch.autocast(device_type=dev.type, dtype=torch.bfloat16,
                                                     enabled=dev.type == "cuda"):
                    soft = F.softmax(teacher.logits(xb).float() / a.temp, dim=-1)
            with torch.autocast(device_type=dev.type, dtype=torch.bfloat16, enabled=dev.type == "cuda"):
                if a.qat:
                    q = {n_: fake_quant(n_, p, a.qat) for n_, p in params.items()}
                    logits = functional_call(_Logits(model), {"m." + k: v for k, v in q.items()}, (xb,))
                else:
                    logits = model.logits(xb)
            logits = logits.float()
            loss = F.cross_entropy(logits, yb)
            if soft is not None:
                kd = -(soft * F.log_softmax(logits / a.temp, dim=-1)).sum(dim=-1).mean() * a.temp ** 2
                loss = (1 - a.kd) * loss + a.kd * kd
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            apply_masks()
            total += loss.item() * len(idx)
        print(json.dumps({"epoch": ep + 1, "loss": total / n, "seconds": round(time.time() - t0, 1)}), flush=True)
    cfg = {**model.config, **{k: v for k, v in vars(a).items() if k not in model.config}}
    torch.save(model.state_dict(), run / "model.pt")
    json.dump(cfg, open(run / "config.json", "w"), indent=1)
    print("DONE", flush=True)


class _Logits(torch.nn.Module):
    """functional_call runs forward; training needs the logits."""

    def __init__(self, m: torch.nn.Module):
        super().__init__()
        self.m = m

    def forward(self, ids: torch.Tensor) -> torch.Tensor:
        return self.m.logits(ids)


if __name__ == "__main__":
    main()

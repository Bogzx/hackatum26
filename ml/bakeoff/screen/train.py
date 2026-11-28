"""Train D1-S (model.py) and write its predictions on the bake-off bundle.

Usage: python train.py --data <dir with train-*/realneg prefixes (encode_full.sh)> --dev <data-v13>/dev
       --bundle <bake-off bundle> --run <out dir> [--screen-layers 2] [--holdout] [--epochs 4] [--seed 0]
--holdout trains without the five held-out families (needed for the held-out column). D1's augmentations apply per
candidate: --struct-drop (the structure-off view) and --seg-drop (blank the header, or label and neighbours).
"""

import argparse
import glob
import json
import math
import sys
import time
from pathlib import Path

import data
import numpy as np
import torch
from torch import nn

from model import ScreenReviewer

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent), str(HERE.parent.parent / "model" / "py")]
from preds import write_pred
from train_view import structure_off

HELDOUT = {"comms", "media", "orders", "travel", "wallet"}
SEP, REAL_REPEAT = 2, 30


def auc(s: np.ndarray, y: np.ndarray) -> float:
    order = np.argsort(s, kind="stable")
    ranks = np.empty(len(s))
    ranks[order] = np.arange(1, len(s) + 1)
    n1 = int(y.sum())
    return float((ranks[y == 1].sum() - n1 * (n1 + 1) / 2) / (n1 * (len(y) - n1)))


def load_train(prefixes: list[str], skip: set[str], family: dict[str, str]):
    ids, labels, node, parts = [], [], [], []
    total = 0
    for prefix in prefixes:
        i, y, n, screen, template = data.read(prefix)
        p = data.pieces(screen)
        p = p[[family.get(template[s], "") not in skip for s, _ in p]]
        p = p + [total, 0]
        copies = REAL_REPEAT if Path(prefix).name == "realneg" else 1
        parts.extend([p] * copies)
        ids.append(i), labels.append(y), node.append(n)
        total += len(i)
    return np.concatenate(ids), np.concatenate(labels), np.concatenate(node), np.concatenate(parts)


@torch.no_grad()
def predict(model: nn.Module, ids: torch.Tensor, node: torch.Tensor, parts: np.ndarray, dev) -> np.ndarray:
    model.eval()
    out = np.full(len(ids), np.nan)
    for group in data.batches(parts, np.arange(len(parts)), 4096):
        rows, slot = data.slots(group)
        r = torch.from_numpy(rows).to(dev)
        logits = model.logits(ids[r].long(), node[r].long(), torch.from_numpy(slot).to(dev)).double()
        out[rows] = torch.sigmoid(logits[:, 1] - logits[:, 0]).cpu().numpy()
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--dev", required=True)
    ap.add_argument("--bundle", required=True)
    ap.add_argument("--run", required=True)
    ap.add_argument("--screen-layers", type=int, default=2)
    ap.add_argument("--local-layers", type=int, default=2)
    ap.add_argument("--emb", type=int, default=64)
    ap.add_argument("--width", type=int, default=96)
    ap.add_argument("--holdout", action="store_true")
    ap.add_argument("--epochs", type=int, default=4)
    ap.add_argument("--bs", type=int, default=1024, help="candidates per step, whole screens")
    ap.add_argument("--lr", type=float, default=8e-4)
    ap.add_argument("--struct-drop", type=float, default=0.5)
    ap.add_argument("--seg-drop", type=float, default=0.3)
    ap.add_argument("--context-drop", type=float, default=0.0,
                    help="share of training screens whose candidates get their own vector instead of the screen's")
    ap.add_argument("--seed", type=int, default=0)
    a = ap.parse_args()
    torch.manual_seed(a.seed)
    rng = np.random.default_rng(a.seed)
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    run = Path(a.run)
    run.mkdir(parents=True, exist_ok=True)
    from templates import load_all

    family = {t.name: t.family for t in load_all().values()}
    prefixes = sorted(p[: -len(".ids.bin")] for p in glob.glob(a.data + "/*.ids.bin"))
    ids, y, node, parts = load_train(prefixes, HELDOUT if a.holdout else set(), family)
    print(f"train: {int(parts[:, 1].sum())} rows in {len(parts)} screen pieces from {len(prefixes)} files", flush=True)
    # dev AUC while training: the first 3000 screen pieces of the dev split whose family was trained on
    d_ids, d_y, d_node, d_screen, d_template = data.read(a.dev)
    d_parts = data.pieces(d_screen)
    seen = d_parts[[family.get(d_template[s], "") not in HELDOUT for s, _ in d_parts]]
    seen = seen[rng.permutation(len(seen))[:3000]]
    d_rows = np.concatenate([np.arange(s, s + n) for s, n in seen])
    d_ids_t = torch.from_numpy(d_ids).to(dev)
    d_node_t = torch.from_numpy(d_node).to(dev)
    del d_ids

    model = ScreenReviewer(a.emb, a.width, a.local_layers, a.screen_layers, context_drop=a.context_drop).to(dev)
    params = sum(p.numel() for p in model.parameters())
    print(f"params {params}", flush=True)
    opt = torch.optim.AdamW(model.parameters(), lr=a.lr, weight_decay=0.01)
    x = torch.from_numpy(ids).to(dev)
    x_off = torch.cat([torch.from_numpy(structure_off(c)).to(dev) for c in np.array_split(ids, 32)])
    # per position: 0 header, 1 node segment, 2 label and neighbours (ml/model/py/train.py, segments)
    seg = torch.from_numpy(np.concatenate([
        np.minimum(np.cumsum(c == SEP, axis=1) - (c == SEP), 2).astype(np.int8)
        for c in np.array_split(ids, 32)])).to(dev)
    y_t = torch.from_numpy(y.astype(np.int64)).to(dev)
    node_t = torch.from_numpy(node).to(dev)
    del ids
    pos = torch.arange(data.SEQ, device=dev)[None, :]
    total = int(parts[:, 1].sum())
    steps = a.epochs * math.ceil(total / a.bs)
    warm = max(steps // 50, 1)
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: min(1.0, (s + 1) / warm) * 0.5 * (1 + math.cos(math.pi * min(s, steps) / steps)))
    lossf = nn.CrossEntropyLoss()
    g = torch.Generator(device=dev)
    g.manual_seed(a.seed)
    t0, history = time.time(), []
    for ep in range(a.epochs):
        model.train()
        loss_sum, n_sum = 0.0, 0
        for group in data.batches(parts, rng.permutation(len(parts)), a.bs):
            rows, slot = data.slots(group)
            r = torch.from_numpy(rows).to(dev)
            xb, sb = x[r], seg[r]
            drop = torch.rand(len(r), 3, device=dev, generator=g)
            head = (sb == 0) & (pos >= 3) & (xb != SEP) & (drop[:, :1] < a.seg_drop)
            around = (sb == 2) & (xb != SEP) & (drop[:, 1:2] < a.seg_drop)
            xb = torch.where(head | around, torch.zeros_like(xb), xb)
            xb = torch.where(drop[:, 2:] < a.struct_drop, x_off[r], xb)
            # the encoder masks padding ids, so a blanked token is simply absent
            with torch.autocast(device_type=dev.type, dtype=torch.bfloat16, enabled=dev.type == "cuda"):
                logits = model.logits(xb.long(), node_t[r].long(), torch.from_numpy(slot).to(dev))
                loss = lossf(logits.float(), y_t[r])
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            loss_sum += loss.item() * len(rows)
            n_sum += len(rows)
        scores = predict(model, d_ids_t, d_node_t, seen, dev)
        h = {"epoch": ep + 1, "train_loss": loss_sum / n_sum, "dev_auc": auc(scores[d_rows], d_y[d_rows]),
             "seconds": round(time.time() - t0, 1)}
        history.append(h)
        print(json.dumps(h), flush=True)
        torch.save(model.state_dict(), run / "model.pt")

    for name in ["devpairs", "realdev", "devhard", "heldout"]:
        prefix = f"{a.bundle}/{name}"
        b_ids, _, b_node, b_screen, _ = data.read(prefix)
        s = predict(model, torch.from_numpy(b_ids).to(dev), torch.from_numpy(b_node).to(dev),
                    data.pieces(b_screen), dev)
        assert not np.isnan(s).any(), name
        write_pred(prefix + ".meta.jsonl", s, str(run / f"{name}.jsonl"))
    (run / "config.json").write_text(json.dumps({**vars(a), "params": params}, indent=1))
    (run / "metrics.json").write_text(json.dumps({"history": history}, indent=1))
    print("DONE", flush=True)


if __name__ == "__main__":
    main()

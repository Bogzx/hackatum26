"""E6, the factorized model: logit P(personal | w, c) = beta * pi(w) + g(c).

pi(w) is a fixed per-word prior from public frequency lists (a JSON table); g sees the candidate's word-blind ids
(`<split>.blind.bin` from e6-ids-cli.ts: every key that names the word is blanked or turned into "<prefix>@self"), so
it cannot learn which word sits in a slot. Loss:

    BCE(sigmoid(beta*pi + g), y) + lambda * softplus(m - (g(c+) - g(c-))) + mu * (g(c) - g(t(c)))^2

over candidates, same-string pairs (pair screens A/B, the same node text labelled differently) and layout twins
(e6_gen.py: a screen and its Gen.augment copy). Selection on dev only (held-out families, devpairs-v2, realdev).

Usage: python e6_train.py --data <dir with <split>.ids.bin/.blind.bin/.labels.bin/.cpos.bin/.meta.jsonl> --run <out>
       [--train ho-train --dev ho-dev --indev dev] [--prior pi.json] [--beta 1.0] [--learn-beta]
       [--lam 1.0] [--margin 1.0] [--mu 1.0] [--vocab 4096 --emb 32 --width 64 --layers 2]
       [--word-identity] [--epochs 4] [--seed 0]
Writes <run>/model.pt, config.json, metrics.json, <split>-logits.npy, devpairs-pred.jsonl, realdev-pred.jsonl.
"""

from __future__ import annotations

import argparse
import json
import math
import time
import unicodedata
from collections import defaultdict
from pathlib import Path

import numpy as np
import pairs_score
import torch
from lofo import auc, threshold_at  # tie-averaged AUC
from torch import nn
from torch.nn import functional as F

SEQ, PAD, CLS, SEP, BLANK, RESERVED = 64, 0, 1, 2, 3, 4
FPRS = [0.001, 0.01, 0.05]


class G(nn.Module):
    """The context net: a small transformer over remapped v3 ids, CLS -> one logit (no word identity)."""

    def __init__(self, vocab: int, emb: int, width: int, layers: int, heads: int = 4, dropout: float = 0.1):
        super().__init__()
        self.vocab = vocab
        self.emb = nn.Embedding(vocab, emb)
        self.proj = nn.Linear(emb, width) if emb != width else nn.Identity()
        self.pos = nn.Parameter(torch.randn(1, SEQ, width) * 0.02)
        layer = nn.TransformerEncoderLayer(width, heads, dim_feedforward=2 * width, dropout=dropout,
                                           batch_first=True, activation="gelu")
        self.enc = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
        self.head = nn.Linear(width, 1)

    def forward(self, ids: torch.Tensor) -> torch.Tensor:
        # v3 ids hash into 8192; fold them into this net's vocabulary (reserved ids stay), inside the graph.
        ids = torch.where(ids >= RESERVED, RESERVED + torch.remainder(ids - RESERVED, self.vocab - RESERVED), ids)
        h = self.enc(self.proj(self.emb(ids)) + self.pos)
        return self.head(h[:, 0, :]).squeeze(-1)


INVISIBLE = {0x00AD, 0x200B, 0x200C, 0x200D, 0x2060, 0xFEFF}


def word_key(w: str) -> str:
    return "".join(ch for ch in unicodedata.normalize("NFC", w) if ord(ch) not in INVISIBLE).lower()


def load(data: Path, split: str) -> dict:
    p = str(data / split)
    ids = np.fromfile(p + ".ids.bin", dtype="<i4").reshape(-1, SEQ)
    y = np.fromfile(p + ".labels.bin", dtype=np.uint8)
    cpos = np.fromfile(p + ".cpos.bin", dtype=np.uint8)
    with open(p + ".meta.jsonl", encoding="utf-8") as fh:
        meta = [json.loads(line) for line in fh]
    blind = np.fromfile(p + ".blind.bin", dtype="<i4").reshape(-1, SEQ)
    assert len(ids) == len(blind) == len(y) == len(cpos) == len(meta), split
    return {"ids": ids, "blind": blind, "y": y, "cpos": cpos, "meta": meta}


def view(d: dict, word_identity: bool) -> np.ndarray:
    """What g sees: the word-blind ids, or (the word-identity ablation) the plain v3 ids."""
    return d["ids"] if word_identity else d["blind"]


def priors(meta: list[dict], table: dict, k: int) -> np.ndarray:
    """[N, k] prior inputs per candidate: a table maps word -> float (k = 1) or word -> [k floats] (e.g. the name and
    the firm score separately); an unknown word gets 0."""
    zero = [0.0] * k
    rows = []
    for m in meta:
        v = table.get(word_key(m["word"]), zero)
        rows.append(v if isinstance(v, list) else [v])
    return np.array(rows, dtype=np.float32).reshape(len(meta), k)


def links(meta: list[dict], y: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Same-string pairs (i personal, j harmless: pair screens A/B, same node, offset and word, labels differ) and
    layout twins (i in a screen, j the same candidate in its augmented copy)."""
    where: dict[tuple, int] = {}
    for i, m in enumerate(meta):
        where[(m["screen"], m["node"], m["start"], m["word"])] = i
    pairs, twins = [], []
    for i, m in enumerate(meta):
        s = m["screen"]
        if s.startswith("pair_") and s.endswith("a"):
            j = where.get((s[:-1] + "b", m["node"], m["start"], m["word"]))
            if j is not None and y[i] != y[j]:
                pairs.append((i, j) if y[i] == 1 else (j, i))
        elif m.get("twin_of") and not s.endswith("~lookup"):  # a flat lookup variant renumbers node ids
            j = where.get((m["twin_of"], m["node"], m["start"], m["word"]))
            if j is not None:
                twins.append((j, i))
    return np.array(pairs, dtype=np.int64).reshape(-1, 2), np.array(twins, dtype=np.int64).reshape(-1, 2)


@torch.no_grad()
def g_scores(model: nn.Module, ids: np.ndarray, dev: torch.device, bs: int = 8192) -> np.ndarray:
    model.eval()
    out = [model(torch.from_numpy(ids[i:i + bs]).to(dev)).float().cpu().numpy() for i in range(0, len(ids), bs)]
    return np.concatenate(out) if out else np.zeros(0, np.float32)


def span_pred(meta: list[dict], logits: np.ndarray) -> dict[str, list[dict]]:
    pred: dict[str, list[dict]] = defaultdict(list)
    for m, z in zip(meta, logits):
        pred[f"{m['screen']}:{m['node']}"].append({"start": m["start"], "end": m["end"],
                                                    "score": float(1 / (1 + math.exp(-z)))})
    return pred


def pair_metrics(pairs: list[dict], pred: dict) -> dict:
    out = {}
    for name, keep in [("all", lambda p: True), ("node", lambda p: p["kind"] == "node"),
                       ("word", lambda p: p["kind"] == "word"), ("S", lambda p: p["range"] == "S")]:
        ps = [p for p in pairs if keep(p)]
        acc = [pairs_score.credit(pairs_score.score(pred, p["a"]), pairs_score.score(pred, p["b"])) for p in ps]
        lo, hi = pairs_score.interval(acc)
        out[name] = {"n": len(ps), "acc": sum(acc) / len(ps), "ci": [lo, hi]}
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--run", required=True)
    ap.add_argument("--train", default="ho-train")
    ap.add_argument("--dev", default="ho-dev")
    ap.add_argument("--indev", default="dev", help="dev rows of the trained families: thresholds are set here")
    ap.add_argument("--heldout", default="comms,media,orders,travel,wallet")
    ap.add_argument("--families", default="", help="families.json-style template -> family map (lofo.py)")
    ap.add_argument("--devpairs", default="devpairs")
    ap.add_argument("--pairs", default="/workspace/d2-e6/devpairs-v2/pairs.jsonl")
    ap.add_argument("--realdev", default="realdev")
    ap.add_argument("--prior", default="")
    ap.add_argument("--beta", type=float, default=1.0)
    ap.add_argument("--learn-beta", action="store_true")
    ap.add_argument("--lam", type=float, default=1.0)
    ap.add_argument("--margin", type=float, default=1.0)
    ap.add_argument("--mu", type=float, default=1.0)
    ap.add_argument("--vocab", type=int, default=4096)
    ap.add_argument("--emb", type=int, default=32)
    ap.add_argument("--width", type=int, default=64)
    ap.add_argument("--layers", type=int, default=2)
    ap.add_argument("--word-identity", action="store_true", help="ablation: g sees the word (= D1-style)")
    ap.add_argument("--prior-only", action="store_true", help="no context net: logit = pi(w) (beta 1, g = 0)")
    ap.add_argument("--epochs", type=int, default=4)
    ap.add_argument("--bs", type=int, default=1024)
    ap.add_argument("--pair-bs", type=int, default=256)
    ap.add_argument("--lr", type=float, default=1e-3)
    ap.add_argument("--seed", type=int, default=0)
    a = ap.parse_args()
    if a.prior_only:
        a.epochs, a.beta, a.learn_beta, a.lam, a.mu = 0, 1.0, False, 0.0, 0.0
    torch.manual_seed(a.seed)
    np.random.seed(a.seed)
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    data, run = Path(a.data), Path(a.run)
    run.mkdir(parents=True, exist_ok=True)

    table: dict = json.load(open(a.prior)) if a.prior else {}
    first = next(iter(table.values()), 0.0)
    kp = len(first) if isinstance(first, list) else 1

    tr = load(data, a.train)
    pr_pairs, pr_twins = links(tr["meta"], tr["y"])
    x_all = torch.from_numpy(view(tr, a.word_identity)).to(dev)
    y_all = torch.from_numpy(tr["y"].astype(np.float32)).to(dev)
    pi_all = torch.from_numpy(priors(tr["meta"], table, kp)).to(dev)
    pairs_t = torch.from_numpy(pr_pairs).to(dev)
    twins_t = torch.from_numpy(pr_twins).to(dev)
    print(json.dumps({"train": len(x_all), "positives": int(tr["y"].sum()), "pairs": len(pr_pairs),
                      "twins": len(pr_twins), "prior_hit": float(np.mean([word_key(m["word"]) in table
                                                                          for m in tr["meta"][:200000]]))}),
          flush=True)
    del tr

    model = G(a.vocab, a.emb, a.width, a.layers).to(dev)
    beta = nn.Parameter(torch.full((kp,), a.beta, device=dev), requires_grad=a.learn_beta)
    params = sum(p.numel() for p in model.parameters())
    opt = torch.optim.AdamW(list(model.parameters()) + ([beta] if a.learn_beta else []), lr=a.lr, weight_decay=0.01)
    n = len(x_all)
    steps = max(a.epochs * math.ceil(n / a.bs), 1)
    warm = max(steps // 50, 1)
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: min(1.0, (s + 1) / warm) * 0.5 * (1 + math.cos(math.pi * min(s, steps) / steps)))
    gen = torch.Generator(device=dev)
    gen.manual_seed(a.seed)
    t0 = time.time()
    history = []
    for ep in range(a.epochs):
        model.train()
        perm = torch.randperm(n, device=dev, generator=gen)
        tot = defaultdict(float)
        nb = 0
        for i in range(0, n, a.bs):
            idx = perm[i:i + a.bs]
            with torch.autocast(device_type=dev.type, dtype=torch.bfloat16, enabled=dev.type == "cuda"):
                z = model(x_all[idx]).float() + pi_all[idx] @ beta
                loss_bce = F.binary_cross_entropy_with_logits(z, y_all[idx])
                loss = loss_bce
                if a.lam > 0 and len(pairs_t):
                    pk = pairs_t[torch.randint(0, len(pairs_t), (a.pair_bs,), device=dev, generator=gen)]
                    d = model(x_all[pk[:, 0]]).float() - model(x_all[pk[:, 1]]).float()
                    loss_pair = F.softplus(a.margin - d).mean()
                    loss = loss + a.lam * loss_pair
                    tot["pair"] += loss_pair.item()
                if a.mu > 0 and len(twins_t):
                    tk = twins_t[torch.randint(0, len(twins_t), (a.pair_bs,), device=dev, generator=gen)]
                    loss_inv = (model(x_all[tk[:, 0]]).float() - model(x_all[tk[:, 1]]).float()).pow(2).mean()
                    loss = loss + a.mu * loss_inv
                    tot["inv"] += loss_inv.item()
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            tot["bce"] += loss_bce.item()
            nb += 1
        h = {"epoch": ep + 1, **{k: v / nb for k, v in tot.items()}, "beta": beta.tolist(), "s": round(time.time() - t0)}
        history.append(h)
        print(json.dumps(h), flush=True)
    del x_all

    def logits(split: str) -> tuple[dict, np.ndarray, np.ndarray]:
        d = load(data, split)
        gz = np.zeros(len(d["y"]), np.float32) if a.prior_only else g_scores(model, view(d, a.word_identity), dev)
        z = gz + priors(d["meta"], table, kp) @ beta.detach().cpu().numpy()
        np.save(run / f"{split}-logits.npy", z)
        np.save(run / f"{split}-g.npy", gz)
        return d, z, gz

    metrics: dict = {"params": params, "history": history, "beta": beta.tolist()}
    held = set(a.heldout.split(","))
    fam_of = json.load(open(a.families)) if a.families else {}
    ind, zi, _ = logits(a.indev)
    keep = np.array([fam_of.get(m["template"], "") not in held for m in ind["meta"]])
    thr = {str(f): threshold_at(zi[keep], ind["y"][keep], f) for f in FPRS}
    metrics["indev"] = {"n": int(keep.sum()), "auc": auc(zi[keep], ind["y"][keep])}
    hd, zh, gh = logits(a.dev)
    metrics["heldout"] = {"n": len(zh), "positives": int(hd["y"].sum()), "auc": auc(zh, hd["y"]),
                          "at_in_fpr": {f: {"recall": float((zh[hd["y"] == 1] >= t).mean()),
                                            "fpr": float((zh[hd["y"] == 0] >= t).mean())} for f, t in thr.items()},
                          "g_only_auc": None if a.prior_only else auc(gh, hd["y"])}
    dp, zp, gp = logits(a.devpairs)
    with open(a.pairs, encoding="utf-8") as fh:
        pairs = [json.loads(line) for line in fh if line.strip()]
    pred = span_pred(dp["meta"], zp)
    metrics["devpairs"] = pair_metrics(pairs, pred)
    # pi = 0: the context net alone (the node scorer takes a min over a node's words, so pi can move the argmin and
    # prior+g pair accuracy is not g's alone).
    metrics["devpairs_g_only"] = None if a.prior_only else pair_metrics(pairs, span_pred(dp["meta"], gp))
    with open(run / "devpairs-pred.jsonl", "w", encoding="utf-8") as fh:
        for k, v in pred.items():
            fh.write(json.dumps({"id": k, "spans": v}) + "\n")
    if (data / f"{a.realdev}.ids.bin").exists():
        rd, zr, _ = logits(a.realdev)
        with open(run / "realdev-pred.jsonl", "w", encoding="utf-8") as fh:
            for k, v in span_pred(rd["meta"], zr).items():
                fh.write(json.dumps({"id": k, "spans": v}) + "\n")
        metrics["realdev"] = {"n": len(zr), "positives": int(rd["y"].sum()),
                              "auc": auc(zr, rd["y"]) if 0 < rd["y"].sum() < len(zr) else None,
                              "fpr_at_in_fpr": {f: float((zr[rd["y"] == 0] >= t).mean()) for f, t in thr.items()}}
    metrics["thresholds"] = thr
    cfg = {k: v for k, v in vars(a).items()}
    cfg.update({"arch": "e6-g", "encoder": "pii-encode-v3 word-blind (e6-encode.ts blindKeys)" if not a.word_identity else "pii-encode-v3",
                "net_vocab": model.vocab, "seq": SEQ, "beta_final": beta.tolist(), "prior_inputs": kp})
    torch.save(model.state_dict(), run / "model.pt")
    json.dump(cfg, open(run / "config.json", "w"), indent=1)
    json.dump(metrics, open(run / "metrics.json", "w"), indent=1)
    print(json.dumps({"params": params, "heldout_auc": metrics["heldout"]["auc"],
                      "recall@1%": metrics["heldout"]["at_in_fpr"]["0.01"]["recall"],
                      "pairs": {k: round(v["acc"], 4) for k, v in metrics["devpairs"].items()},
                      "pairs_g_only": {k: round(v["acc"], 4) for k, v in (metrics["devpairs_g_only"] or {}).items()},
                      "realdev": metrics.get("realdev")}), flush=True)


if __name__ == "__main__":
    main()

"""BX: a byte-level reviewer. Each of a candidate's 64 pii-encode-v3 keys (ENCODING.md, from keys-cli.ts, so the
model sees exactly the floor's masked view) becomes a vector from the hashed UTF-8 byte n-grams of its value plus an
embedding of its slot kind (the key's prefix: c, t, tu, n, r, f, ...); a small transformer over the 64 slot vectors
reads the CLS slot. No vocabulary and no tokenizer: an unseen word in any script still gets a vector from its bytes.

    python bx.py prep --keys <keys dir> --v13 <data-v13 dir> --out <prep dir>
    python bx.py train --prep <prep dir> --run <run dir> [--buckets 4096] [--dim 32] [--layers 2] [--epochs 3]
                       [--seed 0] [--struct-drop 0.5] [--seg-drop 0.3] [--holdout-family <family>]

prep checks that every keys row hashes to the same 64 ids as data-v13 (same candidates, same order), so labels,
meta and families come from data-v13 unchanged. train writes model.pt, config.json, metrics.json, dev-scores.npy,
devpairs-pred.jsonl, realdev-pred.jsonl (the realdev:score / pairs_score.py prediction format).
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

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "model" / "py"))

SEQ = 64
PAD_KEY, CLS_KEY, SEP_KEY = "[PAD]", "[CLS]", "[SEP]"
PAD, CLS, SEP = 0, 1, 2
VOCAB = 8192
NMAX = 5  # byte n-grams of length 1..NMAX, plus the whole value
GMAX = 48  # grams kept per key (a value longer than ~10 bytes keeps its short grams and the whole value)
TRAIN_SHARDS, DEV_SHARDS, REPEAT_REAL = 32, 8, 30


def read_json(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def write_json(path, obj) -> None:
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, indent=1)


def fnv1a32_bytes(b: bytes) -> int:
    h = 2166136261
    for x in b:
        h = ((h ^ x) * 16777619) & 0xFFFFFFFF
    return h


def fnv1a32_utf16(s: str) -> int:
    """ENCODING.md's hash (over UTF-16 code units), only to check keys against data-v13's ids."""
    h = 2166136261
    b = s.encode("utf-16-le")
    for i in range(0, len(b), 2):
        h = ((h ^ (b[i] | (b[i + 1] << 8))) * 16777619) & 0xFFFFFFFF
    return h


def v3_id(key: str) -> int:
    return {PAD_KEY: PAD, CLS_KEY: CLS, SEP_KEY: SEP}.get(key, 4 + fnv1a32_utf16(key) % (VOCAB - 4))


def split_key(key: str) -> tuple[str, str]:
    if key in (PAD_KEY, CLS_KEY, SEP_KEY):
        return key, ""
    p, _, v = key.partition(":")
    return p, v


def grams(value: str, buckets: int, mode: str = "all") -> list[int]:
    """Hashed byte n-grams of \\x02 value \\x03 (1..NMAX bytes) and the whole value; bucket 0 is padding.
    mode "ngrams": no whole-value gram; "whole": only the whole value (a hashed word id, the D3-like control)."""
    if not value:
        return []
    b = b"\x02" + value.encode("utf-8") + b"\x03"
    if mode == "whole":
        return [1 + fnv1a32_bytes(b"\xff" + b) % (buckets - 1)]
    out = []
    for n in range(1, NMAX + 1):
        for i in range(len(b) - n + 1):
            out.append(1 + fnv1a32_bytes(bytes([n]) + b[i : i + n]) % (buckets - 1))
    if len(b) > NMAX and mode == "all":
        out.append(1 + fnv1a32_bytes(b"\xff" + b) % (buckets - 1))
    return out


class KeyTable:
    """Every distinct key string seen so far, in first-seen order; PAD, CLS, SEP are rows 0, 1, 2."""

    def __init__(self, keys: list[str] | None = None):
        self.keys = keys or [PAD_KEY, CLS_KEY, SEP_KEY]
        self.index = {k: i for i, k in enumerate(self.keys)}

    def ids(self, row: list[str]) -> list[int]:
        out = []
        for k in row:
            i = self.index.get(k)
            if i is None:
                i = self.index[k] = len(self.keys)
                self.keys.append(k)
            out.append(i)
        return out


def read_keys(path: Path, table: KeyTable) -> np.ndarray:
    with open(path, encoding="utf-8") as fh:
        rows = [table.ids(json.loads(line)) for line in fh if line.strip()]
    return np.array(rows, dtype=np.int32).reshape(-1, SEQ)


def prep(a: argparse.Namespace) -> None:
    keys_dir, v13, out = Path(a.keys), Path(a.v13), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    table = KeyTable()
    parts = {
        "train": [keys_dir / f"train-{k}.keys.jsonl" for k in range(TRAIN_SHARDS)],
        "dev": [keys_dir / f"dev-{k}.keys.jsonl" for k in range(DEV_SHARDS)],
        "realneg": [keys_dir / "realneg.keys.jsonl"],
        "devpairs": [keys_dir / "devpairs.keys.jsonl"],
        "realdev": [keys_dir / "realdev.keys.jsonl"],
    }
    arrs = {s: np.concatenate([read_keys(p, table) for p in ps]) for s, ps in parts.items()}
    arrs["train"] = np.concatenate([arrs["train"]] + [arrs["realneg"]] * REPEAT_REAL)
    key_v3 = np.array([v3_id(k) for k in table.keys], dtype=np.int32)
    for s in ["train", "dev", "devpairs", "realdev", "realneg"]:
        ref = np.fromfile(v13 / f"{s}.ids.bin", dtype="<i4").reshape(-1, SEQ)
        assert ref.shape == arrs[s].shape, (s, ref.shape, arrs[s].shape)
        bad = int((key_v3[arrs[s]] != ref).any(1).sum())
        assert bad == 0, f"{s}: {bad} rows differ from data-v13"
        np.save(out / f"{s}.kidx.npy", arrs[s])
        print(f"{s}: {len(ref)} rows match data-v13", flush=True)
    write_json(out / "keys.json", table.keys)
    write_json(out / "source.json", {"v13": str(v13), "keys": str(keys_dir)})
    print(f"{len(table.keys)} distinct keys", flush=True)


GOLDEN_EXTRA = [
    "c:straße",
    "t:łódź",
    "n:北京",
    "nu:Xx",
    "to::",
    "c:emoji😀x",
    "l:überweisungsbetrag",
    "[SEP]",
    "r:",
]


def golden(a: argparse.Namespace) -> None:
    """grams-golden.json: gram buckets of real keys (every 120th of prep's key table) and a few hand-picked ones in
    other scripts, for grams.ts (the phone's side) to match."""
    keys = read_json(Path(a.prep) / "keys.json")[::120] + GOLDEN_EXTRA
    cases = []
    for k in keys:
        p, v = split_key(k)
        g = grams(v, a.buckets)
        cases.append({"key": k, "prefix": p, "grams": g if len(g) <= GMAX else g[: GMAX - 1] + [g[-1]]})
    with open(a.out, "w", encoding="utf-8") as fh:
        fh.write(
            json.dumps(
                {"buckets": a.buckets, "nmax": NMAX, "gmax": GMAX, "cases": cases},
                ensure_ascii=False,
                separators=(",", ":"),
            ).replace("},{", "},\n{")
            + "\n"
        )
    print(f"{len(cases)} keys -> {a.out}")


def heldout(a: argparse.Namespace) -> None:
    """The bake-off's heldout set (ml/bakeoff/LEADERBOARD.md) is a subset of data-v13's dev rows: find each of its
    candidates among the dev rows and check its 64 ids, so heldout.kidx.npy is the same rows in the bundle's order."""
    prep_dir, bundle = Path(a.prep), Path(a.bundle)
    v13 = Path(read_json(prep_dir / "source.json")["v13"])
    keys = read_json(prep_dir / "keys.json")
    dv = np.load(prep_dir / "dev.kidx.npy")
    where = {}
    for i, m in enumerate(read_meta(v13 / "dev.meta.jsonl")):
        where.setdefault((m["screen"], m["node"], m["start"], m["end"]), i)
    rows = [
        where[(m["screen"], m["node"], m["start"], m["end"])]
        for m in read_meta(bundle / "heldout.meta.jsonl")
    ]
    out = dv[rows]
    ref = np.fromfile(bundle / "heldout.ids.bin", dtype="<i4").reshape(-1, SEQ)
    key_v3 = np.array([v3_id(k) for k in keys], dtype=np.int32)
    bad = int((key_v3[out] != ref).any(1).sum())
    assert bad == 0, f"heldout: {bad} rows differ from the bundle"
    np.save(prep_dir / "heldout.kidx.npy", out)
    print(f"heldout: {len(out)} rows match the bundle", flush=True)


def gram_table(
    keys: list[str], buckets: int, prefixes: dict[str, int], mode: str = "all"
) -> tuple[np.ndarray, np.ndarray]:
    g = np.zeros((len(keys), GMAX), dtype=np.int64)
    pre = np.zeros(len(keys), dtype=np.int64)
    for i, k in enumerate(keys):
        p, v = split_key(k)
        pre[i] = prefixes.setdefault(p, len(prefixes))
        gs = grams(v, buckets, mode)
        if len(gs) > GMAX:
            gs = gs[: GMAX - 1] + [gs[-1]]
        g[i, : len(gs)] = gs
    return g, pre


def structure_off(x: np.ndarray) -> np.ndarray:
    """D1's A1 view (train_view.py) on key rows: CLS, s:, q: and the node segment packed from position 3."""
    out = np.full_like(x, PAD)
    for i, row in enumerate(x):
        seps = np.flatnonzero(row == SEP)
        packed = np.concatenate([row[0:3], row[seps[0] : seps[1] + 1]])
        out[i, : len(packed)] = packed
    return out


def build_model(n_prefix: int, buckets: int, dim: int, layers: int, heads: int, ff: int):
    import torch
    from torch import nn

    class BX(nn.Module):
        def __init__(self) -> None:
            super().__init__()
            self.gram = nn.Embedding(buckets, dim, padding_idx=0)
            self.pre = nn.Embedding(n_prefix, dim)
            self.pos = nn.Parameter(torch.randn(1, SEQ, dim) * 0.02)
            layer = nn.TransformerEncoderLayer(
                dim, heads, dim_feedforward=ff, dropout=0.1, batch_first=True, activation="gelu"
            )
            self.enc = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
            self.norm = nn.LayerNorm(dim)
            self.head = nn.Linear(dim, 2)

        def slots(self, g: torch.Tensor, pre: torch.Tensor) -> torch.Tensor:
            """g: (..., GMAX) gram buckets, pre: (...) prefix ids -> (..., dim)."""
            n = (g > 0).sum(-1, keepdim=True).clamp(min=1).float()
            return self.gram(g).sum(-2) / n.sqrt() + self.pre(pre)

        def logits_from(self, g: torch.Tensor, pre: torch.Tensor) -> torch.Tensor:
            """g: (B, 64, GMAX), pre: (B, 64): the on-device form (grams computed from the key bytes)."""
            h = self.enc(self.norm(self.slots(g, pre)) + self.pos)
            return self.head(h[:, 0, :])

        def forward(self, g: torch.Tensor, pre: torch.Tensor) -> torch.Tensor:
            return torch.softmax(self.logits_from(g, pre), dim=-1)

    return BX()


def batch_logits(model, kb, g_all, pre_all):
    """Training form: embed each distinct key of the batch once, then gather."""
    import torch

    uniq, inv = torch.unique(kb, return_inverse=True)
    s = model.slots(g_all[uniq], pre_all[uniq])
    x = model.norm(s)[inv]
    h = model.enc(x + model.pos)
    return model.head(h[:, 0, :])


def predict(model, kidx: np.ndarray, g_all, pre_all, dev, bs: int = 8192) -> np.ndarray:
    import torch

    model.eval()
    out = []
    with torch.no_grad():
        for i in range(0, len(kidx), bs):
            kb = torch.from_numpy(kidx[i : i + bs].astype(np.int64)).to(dev)
            out.append(torch.softmax(batch_logits(model, kb, g_all, pre_all), -1)[:, 1].float().cpu().numpy())
    return np.concatenate(out)


def pred_lines(meta: list[dict], scores: np.ndarray) -> dict[str, list[dict]]:
    pred: dict[str, list[dict]] = defaultdict(list)
    for m, s in zip(meta, scores):
        pred[f"{m['screen']}:{m['node']}"].append({"start": m["start"], "end": m["end"], "score": float(s)})
    return pred


def write_pred(path: Path, pred: dict[str, list[dict]], wanted: set[str] | None = None) -> None:
    with open(path, "w", encoding="utf-8") as fh:
        for k, v in pred.items():
            if wanted is None or k in wanted:
                fh.write(json.dumps({"id": k, "spans": v}) + "\n")


def node_ids(path: str) -> set[str] | None:
    """The scorer's node ids (it rejects any other id), or None for no filter."""
    if not path:
        return None
    with open(path, encoding="utf-8") as fh:
        return {r["id"] for r in map(json.loads, fh) if r.get("kind") == "node"}


def read_meta(path: Path) -> list[dict]:
    with open(path, encoding="utf-8") as fh:
        return [json.loads(line) for line in fh]


def train(a: argparse.Namespace) -> None:
    import lofo
    import torch
    from torch import nn
    from train import auc, operating_points, pair_metrics

    torch.manual_seed(a.seed)
    np.random.seed(a.seed)
    torch.set_num_threads(a.threads)
    dev = torch.device("cuda" if torch.cuda.is_available() and not a.cpu else "cpu")
    prep_dir, run = Path(a.prep), Path(a.run)
    run.mkdir(parents=True, exist_ok=True)
    src = read_json(prep_dir / "source.json")
    v13 = Path(src["v13"])
    keys = read_json(prep_dir / "keys.json")
    prefixes: dict[str, int] = {}
    g_np, pre_np = gram_table(keys, a.buckets, prefixes, a.grams)
    g_all, pre_all = torch.from_numpy(g_np).to(dev), torch.from_numpy(pre_np).to(dev)

    tr = np.load(prep_dir / "train.kidx.npy")
    tr_y = np.fromfile(v13 / "train.labels.bin", dtype=np.uint8)
    dv = np.load(prep_dir / "dev.kidx.npy")
    dv_y = np.fromfile(v13 / "dev.labels.bin", dtype=np.uint8)
    dv_meta = read_meta(v13 / "dev.meta.jsonl")
    dp = np.load(prep_dir / "devpairs.kidx.npy")
    dp_meta = read_meta(v13 / "devpairs.meta.jsonl")
    rd = np.load(prep_dir / "realdev.kidx.npy")
    rd_meta = read_meta(v13 / "realdev.meta.jsonl")
    assert len(tr) == len(tr_y) and len(dv) == len(dv_y) == len(dv_meta)
    if a.keep:
        keep = np.fromfile(a.keep, dtype=np.uint8).astype(bool)
        assert len(keep) == len(tr), "keep mask does not match the train rows"
        tr, tr_y = tr[keep], tr_y[keep]
    dv_held = None
    if a.holdout_family:
        names = read_json(v13 / "families.json")
        fid = names.index(a.holdout_family)
        tr_fam = np.fromfile(v13 / "train.family.bin", dtype=np.uint8)
        dv_held = np.fromfile(v13 / "dev.family.bin", dtype=np.uint8) == fid
        tr, tr_y = tr[tr_fam != fid], tr_y[tr_fam != fid]
    with open(a.pairs, encoding="utf-8") as fh:
        pairs = [json.loads(line) for line in fh if line.strip()]

    model = build_model(len(prefixes), a.buckets, a.dim, a.layers, a.heads, a.ff or 2 * a.dim).to(dev)
    params = sum(p.numel() for p in model.parameters())
    print(
        json.dumps({"params": params, "keys": len(keys), "prefixes": len(prefixes), "train_rows": len(tr)}),
        flush=True,
    )
    opt = torch.optim.AdamW(model.parameters(), lr=a.lr, weight_decay=0.01)
    # Training rows stay in host memory (a batch is copied per step), so a run needs well under 1 GB of GPU memory.
    x_all = torch.from_numpy(tr)
    if a.struct_drop > 0:
        x_a1 = torch.from_numpy(structure_off(tr))
    posi = torch.arange(SEQ, device=dev)[None, :]
    c_prefix = prefixes["c"]
    y_all = torch.from_numpy(tr_y.astype(np.int64))
    n = len(x_all)
    steps = a.epochs * math.ceil(n / a.bs)
    warm = max(steps // 50, 1)
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: min(1.0, (s + 1) / warm) * 0.5 * (1 + math.cos(math.pi * min(s, steps) / steps))
    )
    lossf = nn.CrossEntropyLoss()
    gen = torch.Generator()
    gen.manual_seed(a.seed)
    t0 = time.time()
    history = []
    for ep in range(a.epochs):
        model.train()
        perm = torch.randperm(n, generator=gen)
        total = 0.0
        for i in range(0, n, a.bs):
            idx = perm[i : i + a.bs]
            xb = x_all[idx].to(dev, non_blocking=True).long()
            if a.seg_drop > 0:
                is_sep = xb == SEP
                seg = (torch.cumsum(is_sep.int(), 1) - is_sep.int()).clamp(max=2)
                head_mask = (seg == 0) & (posi >= 3) & ~is_sep  # keep CLS, s:, q: and the SEPs
                ctx_mask = (seg == 2) & ~is_sep
                r = torch.rand(len(idx), 2, generator=gen).to(dev)
                drop = (head_mask & (r[:, :1] < a.seg_drop)) | (ctx_mask & (r[:, 1:] < a.seg_drop))
                xb = torch.where(drop, torch.zeros_like(xb), xb)
            if a.struct_drop > 0:
                pick = (torch.rand(len(idx), 1, generator=gen) < a.struct_drop).to(dev)
                xb = torch.where(pick, x_a1[idx].to(dev, non_blocking=True).long(), xb)
            if a.cand_drop > 0:
                # blank the candidate's own word (its c: slot; s: keeps its shape), so context has to carry the row
                pick = (torch.rand(len(idx), 1, generator=gen) < a.cand_drop).to(dev)
                xb = torch.where(pick & (pre_all[xb] == c_prefix), torch.zeros_like(xb), xb)
            loss = lossf(batch_logits(model, xb, g_all, pre_all), y_all[idx].to(dev))
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            total += loss.item() * len(idx)
            if (i // a.bs) % a.log_every == 0:
                print(
                    json.dumps(
                        {
                            "epoch": ep + 1,
                            "step": i // a.bs,
                            "of": math.ceil(n / a.bs),
                            "seconds": round(time.time() - t0, 1),
                        }
                    ),
                    flush=True,
                )
        dv_s = predict(model, dv, g_all, pre_all, dev)
        pm = pair_metrics(pairs, pred_lines(dp_meta, predict(model, dp, g_all, pre_all, dev)))
        h = {
            "epoch": ep + 1,
            "train_loss": total / n,
            "dev_auc": auc(dv_s, dv_y),
            "pairs_node": pm["node"]["acc"],
            "pairs_all": pm["all"]["acc"],
            "seconds": round(time.time() - t0, 1),
        }
        history.append(h)
        print(json.dumps(h), flush=True)

    dv_s = predict(model, dv, g_all, pre_all, dev)
    np.save(run / "dev-scores.npy", dv_s)
    dp_pred = pred_lines(dp_meta, predict(model, dp, g_all, pre_all, dev))
    write_pred(run / "devpairs-pred.jsonl", dp_pred)
    write_pred(
        run / "realdev-pred.jsonl",
        pred_lines(rd_meta, predict(model, rd, g_all, pre_all, dev)),
        node_ids(a.realdev_nodes),
    )
    if a.bundle:
        ho = np.load(prep_dir / "heldout.kidx.npy")
        ho_meta = read_meta(Path(a.bundle) / "heldout.meta.jsonl")
        write_pred(run / "heldout-pred.jsonl", pred_lines(ho_meta, predict(model, ho, g_all, pre_all, dev)))
    ops = operating_points(dv_s, dv_y)
    unseen = set(read_json(v13 / "split.json")["unseen"])
    is_unseen = np.array([m["word"].lower() in unseen for m in dv_meta])
    pos = dv_y == 1
    slices = {
        name: {f: float((dv_s[mask] >= op["threshold"]).mean()) for f, op in ops.items()}
        for name, mask in [("seen_pos", pos & ~is_unseen), ("unseen_pos", pos & is_unseen)]
    }
    metrics = {
        "params": params,
        "dev_auc": auc(dv_s, dv_y),
        "operating_points": ops,
        "recall_by_slice_at_fpr": slices,
        "pairs": pair_metrics(pairs, dp_pred),
        "history": history,
    }
    if dv_held is not None:
        metrics["holdout"] = {"family": a.holdout_family, **lofo.holdout_report(dv_s, dv_y, dv_held)}
    cfg = {k: v for k, v in vars(a).items() if k != "func"}
    cfg.update(
        {
            "arch": "bx",
            "nmax": NMAX,
            "gmax": GMAX,
            "seq": SEQ,
            "prefixes": prefixes,
            "encoder": "pii-encode-v3",
        }
    )
    torch.save(model.state_dict(), run / "model.pt")
    write_json(run / "config.json", cfg)
    write_json(run / "metrics.json", metrics)
    print(
        json.dumps(
            {
                "params": params,
                "dev_auc": metrics["dev_auc"],
                "pairs": metrics["pairs"],
                "holdout": metrics.get("holdout"),
            }
        ),
        flush=True,
    )


def predict_keys(a: argparse.Namespace) -> None:
    """Prediction file for any screens' keys (keys-cli.ts output) and the matching ids-cli.ts meta: keys the run never
    saw get their vectors from their bytes like any other."""
    import torch

    run, prep_dir = Path(a.run), Path(a.prep)
    cfg = read_json(run / "config.json")
    table = KeyTable(read_json(prep_dir / "keys.json"))
    kidx = np.load(a.kidx) if a.kidx else read_keys(Path(a.keys), table)
    meta = read_meta(Path(a.meta))
    assert len(kidx) == len(meta), (len(kidx), len(meta))
    prefixes = dict(cfg["prefixes"])
    g_np, pre_np = gram_table(table.keys, cfg["buckets"], prefixes, cfg.get("grams", "all"))
    assert len(prefixes) == len(cfg["prefixes"]), "a key prefix the run never saw"
    model = build_model(
        len(prefixes), cfg["buckets"], cfg["dim"], cfg["layers"], cfg["heads"], cfg["ff"] or 2 * cfg["dim"]
    )
    model.load_state_dict(
        packed_state(run / "bx.packed.npz") if a.packed else torch.load(run / "model.pt", map_location="cpu")
    )
    dev = torch.device("cpu")
    p = predict(model, kidx, torch.from_numpy(g_np), torch.from_numpy(pre_np), dev)
    write_pred(Path(a.out), pred_lines(meta, p), node_ids(a.nodes))
    print(f"{len(meta)} candidates, {len(table.keys)} keys -> {a.out}", flush=True)


def packed_state(path: Path) -> dict:
    """The weights exactly as bx.packed.npz stores them (int8 gram table x fp16 row scale, the rest fp16), as fp32."""
    import torch

    z = np.load(path)
    q, scale = z["gram_q"], z["gram_scale"]
    out = {"gram.weight": torch.from_numpy(q.astype(np.float32) * scale.astype(np.float32)[:, None])}
    out.update(
        {k: torch.from_numpy(z[k].astype(np.float32)) for k in z.files if k not in ("gram_q", "gram_scale")}
    )
    return out


def ship(a: argparse.Namespace) -> None:
    """A model dir masker can run with bx_predict.py (numpy + onnxruntime, no torch): bx.packed.npz (the shipped
    weights), bx.onnx made from exactly those weights (dequantized), config.json, SHA256SUMS."""
    import hashlib
    import shutil

    import torch

    run, out = Path(a.run), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    cfg = read_json(run / "config.json")
    model = build_model(
        len(cfg["prefixes"]),
        cfg["buckets"],
        cfg["dim"],
        cfg["layers"],
        cfg["heads"],
        cfg["ff"] or 2 * cfg["dim"],
    )
    model.load_state_dict(packed_state(run / "bx.packed.npz"))
    model.eval()
    g = torch.zeros((2, SEQ, GMAX), dtype=torch.int64)
    pre = torch.zeros((2, SEQ), dtype=torch.int64)
    torch.onnx.export(
        model,
        (g, pre),
        str(out / "bx.onnx"),
        input_names=["grams", "prefix"],
        output_names=["p"],
        dynamic_axes={"grams": {0: "n"}, "prefix": {0: "n"}, "p": {0: "n"}},
        opset_version=17,
        dynamo=False,
    )
    shutil.copy(run / "bx.packed.npz", out / "bx.packed.npz")
    keep = {k: cfg[k] for k in ["buckets", "dim", "layers", "heads", "ff", "nmax", "gmax", "seq", "prefixes"]}
    keep["grams"] = cfg.get("grams", "all")
    keep.update({"run": run.name, "encoder": "pii-encode-v3 keys (keys-cli.ts)", "seed": cfg["seed"]})
    write_json(out / "config.json", keep)
    with open(out / "SHA256SUMS", "w", encoding="utf-8") as fh:
        fh.writelines(
            f"{hashlib.sha256((out / f).read_bytes()).hexdigest()}  {f}\n"
            for f in ["bx.packed.npz", "bx.onnx", "config.json"]
        )
    print((out / "SHA256SUMS").read_text(), end="")


def export(a: argparse.Namespace) -> None:
    """ONNX of the on-device form (inputs: gram buckets and prefix ids of the 64 keys, computed from the key bytes),
    its agreement with torch on realdev, bytes on disk (fp32, and int8 weights via onnxruntime's dynamic
    quantization), and CPU ms per realdev screen (one onnxruntime thread, all of a screen's candidates in one call)."""
    import onnxruntime as ort
    import torch

    run, prep_dir = Path(a.run), Path(a.prep)
    cfg = read_json(run / "config.json")
    v13 = Path(read_json(prep_dir / "source.json")["v13"])
    keys = read_json(prep_dir / "keys.json")
    prefixes = dict(cfg["prefixes"])
    g_np, pre_np = gram_table(keys, cfg["buckets"], prefixes, cfg.get("grams", "all"))
    model = build_model(
        len(cfg["prefixes"]),
        cfg["buckets"],
        cfg["dim"],
        cfg["layers"],
        cfg["heads"],
        cfg["ff"] or 2 * cfg["dim"],
    )
    model.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
    model.eval()
    rd = np.load(prep_dir / "realdev.kidx.npy")
    rd_meta = read_meta(v13 / "realdev.meta.jsonl")
    g = torch.from_numpy(g_np[rd[:4]])
    pre = torch.from_numpy(pre_np[rd[:4]])
    onnx_path = run / "bx.onnx"
    torch.onnx.export(
        model,
        (g, pre),
        str(onnx_path),
        input_names=["grams", "prefix"],
        output_names=["p"],
        dynamic_axes={"grams": {0: "n"}, "prefix": {0: "n"}, "p": {0: "n"}},
        opset_version=17,
        dynamo=False,
    )
    out = {"onnx_fp32_bytes": onnx_path.stat().st_size, "params": sum(p.numel() for p in model.parameters())}
    try:
        from onnxruntime.quantization import QuantType, quantize_dynamic

        q_path = run / "bx.int8.onnx"
        quantize_dynamic(str(onnx_path), str(q_path), weight_type=QuantType.QInt8)
        out["onnx_int8_bytes"] = q_path.stat().st_size
    except Exception as e:  # noqa: BLE001 - size is reported as missing, not guessed
        out["onnx_int8_error"] = repr(e)[:200]
        q_path = None
    so = ort.SessionOptions()
    so.intra_op_num_threads = 1
    so.inter_op_num_threads = 1
    by_screen: dict[str, list[int]] = defaultdict(list)
    for i, m in enumerate(rd_meta):
        by_screen[m["screen"]].append(i)
    for name, path in [("fp32", onnx_path), ("int8", q_path)]:
        if path is None:
            continue
        sess = ort.InferenceSession(str(path), so, providers=["CPUExecutionProvider"])
        ps = np.zeros(len(rd), dtype=np.float32)
        times = []
        for _ in range(3):
            for rows in by_screen.values():
                t0 = time.perf_counter()
                p = sess.run(["p"], {"grams": g_np[rd[rows]], "prefix": pre_np[rd[rows]]})[0]
                times.append(time.perf_counter() - t0)
                ps[rows] = p[:, 1]
        with torch.no_grad():
            ref = model(torch.from_numpy(g_np[rd]), torch.from_numpy(pre_np[rd]))[:, 1].numpy()
        out[name] = {
            "ms_per_screen_median": 1000 * float(np.median(times)),
            "ms_per_screen_p90": 1000 * float(np.quantile(times, 0.9)),
            "max_abs_diff_vs_torch": float(np.abs(ps - ref).max()),
            "screens": len(by_screen),
        }
        if name == "int8":
            write_pred(run / "realdev-pred.int8.jsonl", pred_lines(rd_meta, ps), node_ids(a.realdev_nodes))
    out["packed"] = pack(model, run, g_np, pre_np, prep_dir, v13, a)
    write_json(run / "export.json", out)
    print(json.dumps(out), flush=True)


def pack(
    model, run: Path, g_np: np.ndarray, pre_np: np.ndarray, prep_dir: Path, v13: Path, a: argparse.Namespace
) -> dict:
    """bx.packed.npz: the gram table as int8 with one fp16 scale per row, every other weight fp16. The model is
    reloaded from exactly those values and re-run on devpairs and realdev, so the packed row is measured."""
    import torch
    from train import pair_metrics

    sd = {k: v.detach().float().numpy() for k, v in model.state_dict().items()}
    table = sd.pop("gram.weight")
    scale = (np.abs(table).max(1) / 127.0).astype(np.float16)
    safe = np.where(scale.astype(np.float32) > 0, scale.astype(np.float32), 1.0)
    q = np.clip(np.round(table / safe[:, None]), -127, 127).astype(np.int8)
    rest = {k: v.astype(np.float16) for k, v in sd.items()}
    path = run / "bx.packed.npz"
    np.savez(path, gram_q=q, gram_scale=scale, **rest)
    model.load_state_dict(packed_state(path))
    model.eval()
    res = {"bytes": path.stat().st_size}
    with open(a.pairs, encoding="utf-8") as fh:
        pairs = [json.loads(line) for line in fh if line.strip()]
    for split, nodes in [("devpairs", ""), ("realdev", a.realdev_nodes)]:
        kidx = np.load(prep_dir / f"{split}.kidx.npy")
        meta = read_meta(v13 / f"{split}.meta.jsonl")
        with torch.no_grad():
            p = model(torch.from_numpy(g_np[kidx]), torch.from_numpy(pre_np[kidx]))[:, 1].numpy()
        pred = pred_lines(meta, p)
        write_pred(run / f"{split}-pred.packed.jsonl", pred, node_ids(nodes))
        if split == "devpairs":
            res["pairs_node"] = pair_metrics(pairs, pred)["node"]
    return res


def main() -> None:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(required=True)
    p = sub.add_parser("prep")
    p.add_argument("--keys", required=True)
    p.add_argument("--v13", required=True)
    p.add_argument("--out", required=True)
    p.set_defaults(func=prep)
    t = sub.add_parser("train")
    t.add_argument("--prep", required=True)
    t.add_argument("--run", required=True)
    t.add_argument("--buckets", type=int, default=4096)
    t.add_argument("--dim", type=int, default=32)
    t.add_argument("--layers", type=int, default=2)
    t.add_argument("--heads", type=int, default=4)
    t.add_argument("--ff", type=int, default=0)
    t.add_argument("--epochs", type=int, default=3)
    t.add_argument("--bs", type=int, default=1024)
    t.add_argument("--lr", type=float, default=2e-3)
    t.add_argument("--seed", type=int, default=0)
    t.add_argument("--struct-drop", type=float, default=0.5)
    t.add_argument("--seg-drop", type=float, default=0.3)
    t.add_argument("--holdout-family", default="")
    t.add_argument("--grams", default="all", choices=["all", "ngrams", "whole"])
    t.add_argument(
        "--cand-drop", type=float, default=0.0, help="per row, chance to blank the candidate's c: key"
    )
    t.add_argument(
        "--keep", default="", help="uint8 per train row, 1 = train on it (the bundle's train.keep.bin)"
    )
    t.add_argument("--bundle", default="", help="bake-off bundle dir: also write heldout-pred.jsonl")
    t.add_argument("--pairs", default="/workspace/shared/devpairs-v2/pairs.jsonl")
    t.add_argument("--realdev-nodes", default="/workspace/shared/realdev/nodes.jsonl")
    t.add_argument("--threads", type=int, default=16)
    t.add_argument("--log-every", type=int, default=100)
    t.add_argument("--cpu", action="store_true")
    t.set_defaults(func=train)
    gd = sub.add_parser("golden")
    gd.add_argument("--prep", required=True)
    gd.add_argument("--out", required=True)
    gd.add_argument("--buckets", type=int, default=2048)
    gd.set_defaults(func=golden)
    h = sub.add_parser("heldout")
    h.add_argument("--prep", required=True)
    h.add_argument("--bundle", required=True)
    h.set_defaults(func=heldout)
    q = sub.add_parser("predict")
    q.add_argument("--prep", required=True)
    q.add_argument("--run", required=True)
    q.add_argument("--keys", default="", help="keys-cli.ts output")
    q.add_argument("--kidx", default="", help="or rows of prep's key table (e.g. prep/heldout.kidx.npy)")
    q.add_argument("--packed", action="store_true", help="use bx.packed.npz, not model.pt")
    q.add_argument("--meta", required=True)
    q.add_argument("--out", required=True)
    q.add_argument("--nodes", default="")
    q.set_defaults(func=predict_keys)
    sh = sub.add_parser("ship")
    sh.add_argument("--run", required=True)
    sh.add_argument("--out", required=True)
    sh.set_defaults(func=ship)
    e = sub.add_parser("export")
    e.add_argument("--prep", required=True)
    e.add_argument("--run", required=True)
    e.add_argument("--realdev-nodes", default="/workspace/shared/realdev/nodes.jsonl")
    e.add_argument("--pairs", default="/workspace/shared/devpairs-v2/pairs.jsonl")
    e.set_defaults(func=export)
    a = ap.parse_args()
    a.func(a)


if __name__ == "__main__":
    main()

"""Train the tree reviewer (LightGBM, CPU) on features.ts matrices, export it in the compact .bfgb format and write
prediction files. Never reads the frozen or the pairs set.

Usage: python gbdt.py --data <dir> --run <dir> [--drop prefix|*suffix,...] [--only prefix,...] [--holdout-app <bundle>] [--leaves 31] [--rounds 400] [--lr 0.1]
         [--ff 0.4] [--min-leaf 200] [--holdout-family <f,f,...>] [--max-kb 0] [--threads 48] [--seed 0]
<run> gets model.txt, model.bfgb, metrics.json, devpairs-pred.jsonl, realdev-pred.jsonl.
"""

from __future__ import annotations

import argparse
import json
import math
import struct
import sys
import time
from collections import defaultdict
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "model" / "py"))

import lofo  # noqa: E402
import pairs_score  # noqa: E402

MAGIC = b"BFGB"
LEAF = 0xFFFF
CATEGORICAL = 0x8000


def load(data: Path, split: str) -> tuple[np.ndarray, np.ndarray, list[dict]]:
    """Matrix (memory-mapped), labels and the whole meta; small splits only (see meta_templates)."""
    names = json.loads((data / "features.json").read_text())["names"]
    x = np.memmap(data / f"{split}.x.bin", dtype="<i2", mode="r").reshape(-1, len(names))
    y = np.fromfile(data / f"{split}.labels.bin", dtype=np.uint8)
    with open(data / f"{split}.meta.jsonl", encoding="utf-8") as fh:
        meta = [json.loads(line) for line in fh]
    assert len(x) == len(y) == len(meta), split
    return x, y, meta


# --- the compact format ------------------------------------------------------------------------------------------
# header: "BFGB", u16 trees, then per tree: u32 byte length + nodes in preorder (little-endian).
# leaf: u16 0xFFFF, f16 value.  split: u16 feature (bit 15: categorical), u16 offset of the right child from this
# node's first byte, then i16 threshold (x <= t goes left) or u16 n + n x u16 categories (x in the set goes left).

def pack_node(node: dict) -> bytes:
    if "leaf_value" in node:
        return struct.pack("<He", LEAF, node["leaf_value"])
    left, right = pack_node(node["left_child"]), pack_node(node["right_child"])
    feature = node["split_feature"]
    if node["decision_type"] == "==":
        cats = [int(v) for v in str(node["threshold"]).split("||")]
        body = struct.pack(f"<H{len(cats)}H", len(cats), *cats)
        feature |= CATEGORICAL
    else:
        assert node["decision_type"] == "<=", node["decision_type"]
        # features are integers, so x <= threshold is x <= floor(threshold)
        body = struct.pack("<h", max(-32768, min(32767, math.floor(node["threshold"]))))
    head = 4 + len(body)
    return struct.pack("<HH", feature, head + len(left)) + body + left + right


def pack(dump: dict, max_bytes: int = 0) -> tuple[bytes, int]:
    """All trees, or the longest prefix of them that fits max_bytes. Returns (file, trees)."""
    trees: list[bytes] = []
    size = len(MAGIC) + 2
    for t in dump["tree_info"]:
        body = pack_node(t["tree_structure"])
        if max_bytes and size + 4 + len(body) > max_bytes:
            break
        trees.append(struct.pack("<I", len(body)) + body)
        size += len(trees[-1])
    return MAGIC + struct.pack("<H", len(trees)) + b"".join(trees), len(trees)


def unpack_predict(blob: bytes, x: np.ndarray) -> np.ndarray:
    """The reference reader: raw score sum -> probability. For the parity check against LightGBM."""
    assert blob[:4] == MAGIC
    (n_trees,) = struct.unpack_from("<H", blob, 4)
    roots, at = [], 6
    for _ in range(n_trees):
        (length,) = struct.unpack_from("<I", blob, at)
        roots.append(at + 4)
        at += 4 + length
    assert at == len(blob)
    out = np.zeros(len(x))
    for i, row in enumerate(x.tolist()):
        total = 0.0
        for p in roots:
            while True:
                (head,) = struct.unpack_from("<H", blob, p)
                if head == LEAF:
                    total += struct.unpack_from("<e", blob, p + 2)[0]
                    break
                (right,) = struct.unpack_from("<H", blob, p + 2)
                v = row[head & 0x7FFF]
                if head & CATEGORICAL:
                    (n,) = struct.unpack_from("<H", blob, p + 4)
                    left = v in struct.unpack_from(f"<{n}H", blob, p + 6)
                    size = 6 + 2 * n
                else:
                    left = v <= struct.unpack_from("<h", blob, p + 4)[0]
                    size = 6
                p += size if left else right
        out[i] = 1.0 / (1.0 + math.exp(-total))
    return out


# --- training ----------------------------------------------------------------------------------------------------

def matrix_labels(data: Path, split: str) -> tuple[np.ndarray, np.ndarray]:
    names = json.loads((data / "features.json").read_text())["names"]
    x = np.memmap(data / f"{split}.x.bin", dtype="<i2", mode="r").reshape(-1, len(names))
    y = np.fromfile(data / f"{split}.labels.bin", dtype=np.uint8)
    assert len(x) == len(y), split
    return x, y


def meta_templates(data: Path, split: str) -> list[dict]:
    """Only what families_of reads: millions of whole meta dicts are gigabytes."""
    names: dict[str, dict] = {}
    with open(data / f"{split}.meta.jsonl", encoding="utf-8") as fh:
        return [names.setdefault(t, {"template": t}) for t in (json.loads(line)["template"] for line in fh)]


def spans(meta: list[dict], scores: np.ndarray, wanted: set[str] | None = None) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = defaultdict(list)
    for m, s in zip(meta, scores):
        key = f"{m['screen']}:{m['node']}"
        if wanted is None or key in wanted:
            out[key].append({"start": m["start"], "end": m["end"], "score": float(s)})
    return out


def write_pred(path: Path, pred: dict[str, list[dict]]) -> None:
    with open(path, "w", encoding="utf-8") as fh:
        for k, v in pred.items():
            fh.write(json.dumps({"id": k, "spans": v}) + "\n")


def matches(name: str, pattern: str) -> bool:
    """A column-name prefix, or with a leading * a suffix."""
    return name.endswith(pattern[1:]) if pattern.startswith("*") else name.startswith(pattern)


def operating_points(scores: np.ndarray, labels: np.ndarray) -> dict:
    out = {}
    for fpr in lofo.FPRS:
        thr = lofo.threshold_at(scores, labels, fpr)
        out[str(fpr)] = {"threshold": thr, "recall": float((scores[labels == 1] >= thr).mean())}
    return out


def families_of(meta: list[dict]) -> np.ndarray:
    from templates import load_all

    by_template = {t.name: t.family for t in load_all().values()}
    return np.array([lofo.family_of(m["template"].split("~")[0], by_template) for m in meta])


def train(a: argparse.Namespace) -> None:
    import lightgbm as lgb

    data, run = Path(a.data), Path(a.run)
    run.mkdir(parents=True, exist_ok=True)
    spec = json.loads((data / "features.json").read_text())
    names = spec["names"]
    drop = [p for p in a.drop.split(",") if p]
    only = [p for p in a.only.split(",") if p]
    keep = [i for i, n in enumerate(names) if not any(matches(n, p) for p in drop)
            and (not only or any(matches(n, p) for p in only))]
    cats = set(spec["categorical"])

    x, y = matrix_labels(data, "train")
    xd, yd = matrix_labels(data, "dev")
    rows = np.ones(len(y), bool)
    held = None
    if a.holdout_family:
        out = a.holdout_family.split(",")
        rows = ~np.isin(families_of(meta_templates(data, "train")), out)
        dev_family = families_of(meta_templates(data, "dev"))
        assert all((dev_family == f).any() for f in out) and (~rows).any(), a.holdout_family
        held = np.isin(dev_family, out)
    # real stock negatives, repeated as in the encoder models' data
    rx, ry, rmeta = load(data, "realneg")
    idx = np.flatnonzero(rows)
    if a.holdout_app:
        # leave one app out: its real stock screens go too
        with open(a.realneg_screens, encoding="utf-8") as fh:
            app = {r["screen"]: r["raw"]["app"] for r in map(json.loads, fh)}
        other = np.array([app[m["screen"]] != a.holdout_app for m in rmeta])
        print(f"real negatives: {int((~other).sum())} of {len(other)} rows are {a.holdout_app}, dropped")
        rx, ry = rx[other], ry[other]
    matrix = np.empty((len(idx) + a.real_repeat * len(ry), len(keep)), np.float32)
    for lo in range(0, len(idx), 200_000):
        matrix[lo:lo + len(idx[lo:lo + 200_000])] = x[idx[lo:lo + 200_000]][:, keep]
    for r in range(a.real_repeat):
        matrix[len(idx) + r * len(ry): len(idx) + (r + 1) * len(ry)] = rx[:, keep]
    labels = np.concatenate([y[idx], np.tile(ry, a.real_repeat)])

    # columns dropped here keep their index in the model, so the phone computes one vector for every variant
    full_names = [names[i] for i in keep]
    # a categorical column keeps its --cat-bins most frequent values apart; the rest share a bin
    bins = [a.cat_bins if i in cats else 255 for i in keep]
    params = {
        "objective": "binary", "num_leaves": a.leaves, "learning_rate": a.lr, "feature_fraction": a.ff,
        "bagging_fraction": 0.7, "bagging_freq": 1, "min_data_in_leaf": a.min_leaf, "lambda_l2": a.l2,
        "max_bin_by_feature": bins, "max_cat_threshold": a.max_cat, "cat_smooth": 20, "cat_l2": 20, "min_data_per_group": 100,
        "num_threads": a.threads, "seed": a.seed, "deterministic": True, "force_row_wise": True, "verbosity": -1,
        "metric": "auc",
    }
    ds = lgb.Dataset(matrix, labels, feature_name=full_names, free_raw_data=True, params=params,
                     categorical_feature=[j for j, i in enumerate(keep) if i in cats])
    sample = np.random.default_rng(0).choice(len(yd), min(len(yd), 150_000), replace=False)
    sample.sort()
    valid = lgb.Dataset(xd[sample][:, keep].astype(np.float32), yd[sample], reference=ds, params=params)
    # training reads only the binned dataset: build it now and free the float matrix (8 bytes -> 1 per value)
    ds.construct()
    del matrix
    ds.data = None
    t0 = time.time()
    booster = lgb.train(params, ds, a.rounds, valid_sets=[valid], valid_names=["dev"],
                        callbacks=[lgb.log_evaluation(50)])
    seconds = time.time() - t0
    booster.save_model(str(run / "model.txt"))

    dump = booster.dump_model()
    for t in dump["tree_info"]:
        remap(t["tree_structure"], keep)
    blob, trees = pack(dump, a.max_kb * 1000)
    (run / "model.bfgb").write_bytes(blob)

    def score(m: np.ndarray) -> np.ndarray:
        return booster.predict(m[:, keep].astype(np.float32), num_iteration=trees, num_threads=a.threads)

    dev_scores = np.concatenate([score(xd[lo:lo + 100_000]) for lo in range(0, len(xd), 100_000)])
    metrics: dict = {"args": vars(a), "rows": int(len(labels)), "features": len(keep), "trees": trees,
                     "bytes": len(blob), "train_seconds": seconds, "dev_auc": lofo.auc(dev_scores, yd),
                     "dev_at_fpr": operating_points(dev_scores, yd)}
    if held is not None:
        metrics["holdout"] = lofo.holdout_report(dev_scores, yd, held)

    for split in ["devpairs", "realdev"]:
        sx, _, smeta = load(data, split)
        s = score(np.asarray(sx))
        got = unpack_predict(blob, np.asarray(sx)[:300])
        metrics[f"parity_{split}"] = float(np.abs(got - s[:300]).max())
        wanted = None
        if split == "realdev" and a.realdev_nodes:
            with open(a.realdev_nodes, encoding="utf-8") as fh:
                wanted = {r["id"] for r in map(json.loads, fh) if r.get("kind") == "node"}
        pred = spans(smeta, s, wanted)
        write_pred(run / f"{split}-pred.jsonl", pred)
        if split == "devpairs":
            with open(a.pairs, encoding="utf-8") as fh:
                pairs = [json.loads(line) for line in fh if line.strip()]
            for name, kind in [("all", None), ("node", "node"), ("word", "word")]:
                acc = [pairs_score.credit(pairs_score.score(pred, p["a"]), pairs_score.score(pred, p["b"]))
                       for p in pairs if kind is None or p["kind"] == kind]
                lo, hi = pairs_score.interval(acc)
                metrics[f"devpairs_{name}"] = {"n": len(acc), "acc": sum(acc) / len(acc), "ci": [lo, hi]}

    gain = booster.feature_importance("gain", iteration=trees)
    order = np.argsort(gain)[::-1]
    metrics["importance_gain"] = {full_names[i]: float(gain[i] / gain.sum()) for i in order[:60]}
    groups: dict[str, float] = defaultdict(float)
    for n, g in zip(full_names, gain):
        groups[n.split("_")[0]] += float(g / gain.sum())
    metrics["importance_groups"] = dict(sorted(groups.items(), key=lambda kv: -kv[1]))
    (run / "metrics.json").write_text(json.dumps(metrics, indent=1))
    np.save(run / "dev-scores.npy", dev_scores.astype(np.float32))
    short = {k: metrics[k] for k in ["trees", "bytes", "train_seconds", "dev_auc", "devpairs_node", "devpairs_all",
                                     "parity_realdev"]}
    if held is not None:
        short["holdout_auc"] = metrics["holdout"]["auc"]
    short["dev_recall_fpr0.001"] = metrics["dev_at_fpr"]["0.001"]["recall"]
    print(json.dumps(short))


def remap(node: dict, keep: list[int]) -> None:
    """Split features back to their index in the full feature vector."""
    if "split_feature" in node:
        node["split_feature"] = keep[node["split_feature"]]
        remap(node["left_child"], keep)
        remap(node["right_child"], keep)


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--run", required=True)
    ap.add_argument("--drop", default="")
    ap.add_argument("--only", default="")
    ap.add_argument("--holdout-app", default="", help="also drop this bundle's real negatives")
    ap.add_argument("--realneg-screens",
                    default="/workspace/ml-model/repo-v13/ml/model/out/realneg.jsonl")
    ap.add_argument("--leaves", type=int, default=31)
    ap.add_argument("--rounds", type=int, default=400)
    ap.add_argument("--lr", type=float, default=0.1)
    ap.add_argument("--ff", type=float, default=0.4)
    ap.add_argument("--l2", type=float, default=1.0)
    ap.add_argument("--min-leaf", type=int, default=200)
    ap.add_argument("--max-cat", type=int, default=32)
    ap.add_argument("--cat-bins", type=int, default=255)
    ap.add_argument("--real-repeat", type=int, default=30)
    ap.add_argument("--holdout-family", default="")
    ap.add_argument("--max-kb", type=int, default=0)
    ap.add_argument("--threads", type=int, default=48)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--pairs", default="/workspace/shared/devpairs-v2/pairs.jsonl")
    ap.add_argument("--realdev-nodes", default="/workspace/shared/realdev/nodes.jsonl")
    train(ap.parse_args(argv))


if __name__ == "__main__":
    main()

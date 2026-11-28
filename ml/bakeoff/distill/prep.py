"""Everything the student trainer needs besides ml-model's data dir (CPU, run once per labelling state):

  <out>/teach.npz      one row per judged candidate: ids [64], word (index), z (judge log-odds), y (construction,
                       -1 for real screens), family (data dir's index, -1 real), app (real screens only)
  <out>/a1.npy         the structure-off view of every train row (struct dropout), computed once

Usage: python prep.py --data <data dir> --judge <out/train.jsonl or .part.jsonl> --out <dir>
         [--real <ids prefix> <judge jsonl> <screens.jsonl>]...   (train-real, train-mate)
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "model" / "py"))
from train_view import structure_off  # noqa: E402

import prefs  # noqa: E402

SEQ = 64


def key(m: dict) -> tuple[str, int, int]:
    return m["screen"], m["node"], m["start"]


def judged(path: str) -> dict[tuple, dict]:
    out = {}
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            if line.endswith("\n"):
                r = json.loads(line)
                out[key(r)] = r
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--judge", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--real", nargs=3, action="append", default=[], metavar=("IDS_PREFIX", "JUDGE", "SCREENS"),
                    help="judged real screens; repeat per source")
    a = ap.parse_args()
    data, out = Path(a.data), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    ids = np.fromfile(data / "train.ids.bin", dtype="<i4").reshape(-1, SEQ)
    y = np.fromfile(data / "train.labels.bin", dtype=np.uint8)
    fam = np.fromfile(data / "train.family.bin", dtype=np.uint8)
    j = judged(a.judge)
    rows: dict[tuple, tuple[int, dict]] = {}
    with open(data / "train.meta.jsonl", encoding="utf-8") as fh:
        for i, line in enumerate(fh):
            m = json.loads(line)
            r = j.get(key(m))
            if r is not None:
                assert r["word"] == m["word"], (r, m)
                rows[key(m)] = (i, r)
    assert len(rows) == len(j), f"{len(j) - len(rows)} judged candidates are not in the train split"
    idx = np.array([i for i, _ in rows.values()])
    recs = [r for _, r in rows.values()]
    assert (y[idx] == np.array([r["construction"] for r in recs])).all(), "labels differ from construction"
    t_ids, words = ids[idx], [r["word"].lower() for r in recs]
    z, t_y = prefs.logit(np.array([r["p"] for r in recs])), y[idx].astype(np.int8)
    t_fam, app = fam[idx].astype(np.int16), [""] * len(recs)
    for prefix, jpath, screens in a.real:
        apps = {}
        with open(screens, encoding="utf-8") as fh:
            for line in fh:
                rec = json.loads(line)
                apps[rec["screen"]] = rec["raw"]["app"]
        rj = judged(jpath)
        r_ids = np.fromfile(prefix + ".ids.bin", dtype="<i4").reshape(-1, SEQ)
        with open(prefix + ".meta.jsonl", encoding="utf-8") as fh:
            meta = [json.loads(line) for line in fh]
        have = [i for i, m in enumerate(meta) if key(m) in rj and rj[key(m)]["word"] == m["word"]]
        print(f"real {prefix}: {len(have)} of {len(rj)} judged candidates match this encoding's {len(meta)}")
        t_ids = np.concatenate([t_ids, r_ids[have]])
        words += [meta[i]["word"].lower() for i in have]
        z = np.concatenate([z, prefs.logit(np.array([rj[key(meta[i])]["p"] for i in have]))])
        t_y = np.concatenate([t_y, np.full(len(have), -1, np.int8)])
        t_fam = np.concatenate([t_fam, np.full(len(have), -1, np.int16)])
        app += [apps[meta[i]["screen"]] for i in have]
    vocab = {w: k for k, w in enumerate(sorted(set(words)))}
    w = np.array([vocab[x] for x in words])
    np.savez(out / "teach.npz", ids=t_ids, word=w, z=z, y=t_y, family=t_fam, app=np.array(app))

    # what the teacher knows against construction, on the pairs the control arm trains on
    gen = t_y >= 0
    hi, lo, _ = prefs.make_pairs(w[gen], t_y[gen].astype(float), 1.0, 8, 0, 1.0)
    d = z[gen][hi] - z[gen][lo]
    jhi, jlo, _ = prefs.make_pairs(w[gen], z[gen], 2.0, 8, 0)
    dy = t_y[gen][jhi].astype(int) - t_y[gen][jlo]
    order = np.argsort(z[gen])
    ranks = np.empty(len(order))
    ranks[order] = np.arange(1, len(order) + 1)
    pos = t_y[gen] == 1
    stats = {
        "judged": int(gen.sum()), "real": int((~gen).sum()), "words": len(vocab), "personal": int(pos.sum()),
        "judge_word_auc": float((ranks[pos].sum() - pos.sum() * (pos.sum() + 1) / 2) / (pos.sum() * (~pos).sum())),
        "construction_pairs_judge_agrees": float((d > 0).mean()),
        "construction_pairs_judge_agrees_by_2": float((d >= 2).mean()),
        "construction_pairs_judge_reverses_by_2": float((d <= -2).mean()),
        "judge_pairs_label_agrees": float((dy > 0).mean()), "judge_pairs_same_label": float((dy == 0).mean()),
        "judge_pairs_label_reverses": float((dy < 0).mean()),
    }
    (out / "teach.json").write_text(json.dumps(stats, indent=1) + "\n")
    print(json.dumps(stats))
    if not (out / "a1.npy").exists():
        np.save(out / "a1.npy", structure_off(ids))


if __name__ == "__main__":
    main()

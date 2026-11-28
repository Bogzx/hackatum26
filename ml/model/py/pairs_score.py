"""Pairwise accuracy on a pairs set: for each pair, does the private instance of the string score higher than the
harmless one? A tie counts 0.5. A member's score, as masker's pairs scorer in floor + model mode: the lowest score
over the predicted spans inside S (a reviewer's spans are the allow-listed words; every other word of S is hidden
by the floor and counts 1), 1.0 when S has no candidate word. Prediction files use the frozen set's format ({"id", "spans": [{"start", "end", "score"}]},
code points).

Usage: python pairs_score.py --pairs <pairs.jsonl> --pred <name>=<file.jsonl> [--pred ...] [--threshold 0.5]
"""

import argparse
import json
import random
from collections import defaultdict


def load_pred(path: str) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                p = json.loads(line)
                out[p["id"]] = p["spans"]
    return out


def score(pred: dict[str, list[dict]], side: dict) -> float:
    low = 1.0
    for s in pred.get(side["id"], []):
        if s["start"] < side["end"] and side["start"] < s["end"]:
            low = min(low, float(s["score"]))
    return low


def credit(a: float, b: float) -> float:
    return 1.0 if a > b else 0.5 if a == b else 0.0


def interval(xs: list[float], reps: int = 1000, seed: int = 0) -> tuple[float, float]:
    r = random.Random(seed)
    n = len(xs)
    means = sorted(sum(xs[r.randrange(n)] for _ in range(n)) / n for _ in range(reps))
    return means[int(0.025 * reps)], means[int(0.975 * reps) - 1]


def report(name: str, pairs: list[dict], pred: dict, threshold: float) -> list[str]:
    groups: dict[str, list[dict]] = defaultdict(list)
    for p in pairs:
        groups["all"].append(p)
        groups[f"kind={p['kind']}"].append(p)
        groups[f"range={p['range']}"].append(p)
    rows = []
    for g in ["all", "kind=node", "kind=word", "range=L", "range=R", "range=S"]:
        ps = groups.get(g, [])
        if not ps:
            continue
        acc = [credit(score(pred, p["a"]), score(pred, p["b"])) for p in ps]
        thr = [((score(pred, p["a"]) >= threshold) + (score(pred, p["b"]) < threshold)) / 2 for p in ps]
        lo, hi = interval(acc)
        rows.append(f"| {name} | {g} | {len(ps)} | {100 * sum(acc) / len(ps):.1f} [{100 * lo:.1f}, {100 * hi:.1f}] "
                    f"| {100 * sum(thr) / len(ps):.1f} |")
    return rows


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pairs", required=True)
    ap.add_argument("--pred", action="append", required=True)
    ap.add_argument("--threshold", type=float, default=0.5)
    a = ap.parse_args()
    with open(a.pairs, encoding="utf-8") as fh:
        pairs = [json.loads(line) for line in fh if line.strip()]
    print(f"| system | slice | pairs | pairwise acc % [95% CI] | acc at threshold {a.threshold} % |")
    print("|---|---|---|---|---|")
    for spec in a.pred:
        name, path = spec.split("=", 1)
        for row in report(name, pairs, load_pred(path), a.threshold):
            print(row)


if __name__ == "__main__":
    main()

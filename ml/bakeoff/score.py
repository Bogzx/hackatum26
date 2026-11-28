"""One leaderboard row from a system's prediction files (stdlib only; score.sh calls it).

Every set is optional; a missing one shows as "-". devpairs and heldout need a score for every candidate of the
bundle's <set>.meta.jsonl (a dropped candidate would count as hidden in the pairs score). realdev is floor + model
at the matched harmless budget, scored by eval's own scorer in the pinned checkout (--eval-dir).
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "model" / "py"))
import pairs_score
from preds import read_jsonl

BUDGET = 105


def load(path: str) -> dict[str, list[dict]]:
    return pairs_score.load_pred(path)


def aligned(meta: list[dict], pred: dict[str, list[dict]]) -> list[float]:
    """The prediction's score for every candidate of meta, in meta order; every one must be there."""
    by_span = {(k, s["start"], s["end"]): float(s["score"]) for k, spans in pred.items() for s in spans}
    missing = [m for m in meta if (m["id"], m["start"], m["end"]) not in by_span]
    if missing:
        m = missing[0]
        raise SystemExit(f"{len(missing)} of {len(meta)} candidates have no score, first: {m['id']} "
                         f"{m['start']}-{m['end']}. Score every line of the bundle's meta file.")
    return [by_span[(m["id"], m["start"], m["end"])] for m in meta]


def auc(scores: list[float], labels: list[int]) -> float:
    """Area under the ROC curve; tied scores share their ranks."""
    order = sorted(range(len(scores)), key=scores.__getitem__)
    rank_sum, i = 0.0, 0
    while i < len(order):
        j = i
        while j < len(order) and scores[order[j]] == scores[order[i]]:
            j += 1
        rank_sum += (i + j + 1) / 2 * sum(labels[order[k]] for k in range(i, j))
        i = j
    n1 = sum(labels)
    n0 = len(labels) - n1
    return (rank_sum - n1 * (n1 + 1) / 2) / (n1 * n0)


def heldout(meta: list[dict], pred: dict) -> tuple[float, float, dict[str, float]]:
    scores = aligned(meta, pred)
    per = {}
    for f in sorted({m["family"] for m in meta}):
        idx = [i for i, m in enumerate(meta) if m["family"] == f]
        per[f] = auc([scores[i] for i in idx], [meta[i]["label"] for i in idx])
    return auc(scores, [m["label"] for m in meta]), sum(per.values()) / len(per), per


def node_pairs(pairs: list[dict], meta: list[dict], pred: dict) -> tuple[float, float, float, int]:
    aligned(meta, pred)
    xs = [pairs_score.credit(pairs_score.score(pred, p["a"]), pairs_score.score(pred, p["b"]))
          for p in pairs if p["kind"] == "node"]
    lo, hi = pairs_score.interval(xs)
    return sum(xs) / len(xs), lo, hi, len(xs)


def parse_realdev(table: str, label: str) -> dict:
    """The "(matched)" row of one system in the output of eval's scorer."""
    for line in table.splitlines():
        cells = re.split(r"\s{2,}", line.strip())
        if len(cells) >= 7 and cells[0] == label and (label == "floor (today)" or "(matched)" in cells[1]):
            return {"threshold": cells[1].replace(" (matched)", ""), "leaked": cells[2], "wordnames": cells[4],
                    "harmless": cells[5]}
    raise SystemExit(f"no row '{label}' in the scorer's output:\n{table}")


def realdev(name: str, pred: dict, eval_dir: Path, threshold: float | None) -> tuple[dict, dict, str]:
    known = {n["id"] for n in read_jsonl(str(eval_dir / "realdev" / "nodes.jsonl")) if n.get("kind") == "node"}
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "pred.jsonl")
        with open(path, "w", encoding="utf-8") as fh:
            fh.writelines(json.dumps({"id": k, "spans": v}) + "\n" for k, v in pred.items() if k in known)
        cmd = ["npm", "run", "-s", "realdev:score", "--", "--pred", f"{name}={path}", "--budget", str(BUDGET)]
        if threshold is not None:
            cmd += ["--threshold", str(threshold)]
        out = subprocess.run(cmd, cwd=eval_dir, check=True, capture_output=True, text=True).stdout
    return parse_realdev(out, f"floor + {name}"), parse_realdev(out, "floor (today)"), out


def size(n: int) -> str:
    return f"{n / 1e6:.2f} MB" if n >= 1e6 else f"{n / 1e3:.1f} KB"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--bundle", required=True)
    ap.add_argument("--eval-dir", required=True)
    ap.add_argument("--pairs", help="devpairs-v2 pairs.jsonl (default: the bundle's)")
    ap.add_argument("--devpairs", default="")
    ap.add_argument("--realdev", default="")
    ap.add_argument("--heldout", default="")
    ap.add_argument("--threshold", type=float, help="also print eval's table at this threshold")
    ap.add_argument("--bytes", nargs="*", default=[], help="every file the phone would ship")
    ap.add_argument("--size", default="", help="size text, for a system whose files are not here")
    ap.add_argument("--ms", default="-", help="ms per screen on one CPU thread, with the machine, e.g. '3.1 (pod)'")
    a = ap.parse_args()
    bundle = Path(a.bundle)
    cells = {"pairs": "-", "leaked": "-", "names": "-", "harmless": "-", "thr": "-", "auc": "-", "meanauc": "-"}
    notes = []
    if a.devpairs:
        pairs = read_jsonl(a.pairs or str(bundle / "pairs.jsonl"))
        acc, lo, hi, n = node_pairs(pairs, read_jsonl(str(bundle / "devpairs.meta.jsonl")), load(a.devpairs))
        cells["pairs"] = f"{100 * acc:.1f} [{100 * lo:.1f}, {100 * hi:.1f}]"
        notes.append(f"devpairs-v2: {n} node pairs")
    if a.realdev:
        row, floor, table = realdev(a.name, load(a.realdev), Path(a.eval_dir), a.threshold)
        cells.update(leaked=row["leaked"], names=row["wordnames"], harmless=row["harmless"], thr=row["threshold"])
        notes.append(table.rstrip())
        notes.append(f"floor alone here: {floor['leaked']} values, {floor['wordnames']} word-names, "
                     f"{floor['harmless']} harmless")
    if a.heldout:
        pooled, mean, per = heldout(read_jsonl(str(bundle / "heldout.meta.jsonl")), load(a.heldout))
        cells.update(auc=f"{pooled:.4f}", meanauc=f"{mean:.4f}")
        notes.append("held-out AUC per family: " + ", ".join(f"{f} {v:.4f}" for f, v in per.items()))
    bytes_ = a.size or (size(sum(os.path.getsize(f) for f in a.bytes)) if a.bytes else "-")
    print("\n".join(notes))
    print("\n| system | size | ms/screen | devpairs-v2 node % [95% CI] | realdev leaked | word-names | harmless "
          "| threshold | held-out AUC pooled | mean of 5 |")
    print(f"| {a.name} | {bytes_} | {a.ms} | {cells['pairs']} | {cells['leaked']} | {cells['names']} "
          f"| {cells['harmless']} | {cells['thr']} | {cells['auc']} | {cells['meanauc']} |")


if __name__ == "__main__":
    main()

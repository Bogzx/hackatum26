"""One leaderboard row from a system's prediction files (stdlib only; score.sh calls it).

Every set is optional; a missing one shows as "-". devpairs and heldout need a score for every candidate of the
bundle's <set>.meta.jsonl (a dropped candidate would count as hidden in the pairs score). realdev and devhard are
floor + model, scored with eval's own code in the pinned checkout (--eval-dir, through rd.mts):
  realdev  at most floor + 17 harmless words (--budget overrides the number), also leave-one-app-out;
  devhard  recall at 0.1 percentage points of added false-positive rate: at most floor + floor(0.001 x harmless
           words) harmless words, at a real threshold (no interpolation).
ms per screen is measured here with time_onnx.py and only counts on the named machine.
"""

import argparse
import json
import os
import re
import socket
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "model" / "py"))
import pairs_score
from preds import read_jsonl

EXTRA = 17  # realdev: harmless words a model may add to the floor's own (3.0 % of 571)
DEVHARD_FPR = 0.001
TIMING_HOST = "dev1"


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


def eval_set(eval_dir: Path, name: str, pred: str, budget: list[str], threshold: float | None = None,
             loao: bool = False) -> dict:
    """rd.mts on one realdev-format set of the pinned eval directory."""
    cmd = [str(eval_dir / "node_modules" / ".bin" / "tsx"), str(HERE / "rd.mts"), "--eval-dir", str(eval_dir),
           "--set", str(eval_dir / name), "--pred", str(Path(pred).resolve()), *budget]
    if threshold is not None:
        cmd += ["--threshold", repr(threshold)]
    if loao:
        cmd.append("--loao")
    run = subprocess.run(cmd, cwd=eval_dir, capture_output=True, text=True, check=False)
    if run.returncode != 0:
        raise SystemExit(f"{name}: {run.stderr.strip()}")
    return json.loads(run.stdout)


def devhard_extra(eval_dir: Path) -> int:
    """floor(0.001 x the set's harmless words): the words a model may add at 0.1 points of false-positive rate."""
    probe = eval_set(eval_dir, "devhard", os.devnull, ["--extra", "0"])
    return int(DEVHARD_FPR * probe["floor"]["harmless"])


def realdev_cells(r: dict) -> dict:
    if r["matched"]["kind"] != "ok":
        return {"leaked": "infeasible", "names": "infeasible", "harmless": "infeasible", "thr": "infeasible"}
    m = r["matched"]
    t = float(m["threshold"])
    return {"leaked": f"{m['leaked']}/{m['values']}", "names": f"{m['wordNamesLeaked']}/{m['wordNames']}",
            "harmless": f"{m['harmlessHidden']}/{m['harmless']}",
            "thr": "none" if t == float("inf") else repr(t)}


def loao_cell(r: dict) -> str:
    x = r["loao"]
    if x["kind"] != "ok":
        return "infeasible"
    return (f"{x['leaked']}/{x['values']} ({x['wordNamesLeaked']}/{x['wordNames']}) at "
            f"{x['harmlessHidden']}/{x['harmless']}")


def devhard_cell(r: dict) -> str:
    if r["matched"]["kind"] != "ok":
        return "infeasible"
    m = r["matched"]
    caught = m["values"] - m["leaked"]
    return (f"{100 * caught / m['values']:.1f} ({caught}/{m['values']}) at +"
            f"{m['harmlessHidden'] - r['floor']['harmlessHidden']}/{m['harmless']}")


def timing(onnx: str, bundle: Path, python: str) -> str:
    """ms per screen from time_onnx.py, one thread; only the named machine's number is comparable."""
    if not onnx or socket.gethostname() != TIMING_HOST:
        return "not measured"
    out = subprocess.run([python, str(HERE / "time_onnx.py"), "--onnx", onnx, "--bundle", str(bundle)],
                         check=True, capture_output=True, text=True, env={**os.environ, "OMP_NUM_THREADS": "1"}).stdout
    print(out.strip())
    return re.search(r"p50 ([0-9.]+) ms", out).group(1)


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
    ap.add_argument("--devhard", default="")
    ap.add_argument("--budget", type=int, help=f"realdev harmless words (default: the floor's count + {EXTRA})")
    ap.add_argument("--threshold", type=float, help="also print the realdev counts at this threshold")
    ap.add_argument("--bytes", nargs="*", default=[], help="every file the phone would ship")
    ap.add_argument("--size", default="", help="size text, for a system whose files are not here")
    ap.add_argument("--onnx", default="", help="the ONNX model to time (D1-shaped, or one screen per call)")
    ap.add_argument("--time-python", default=sys.executable, help="a python with numpy and onnxruntime")
    ap.add_argument("--json", default="", help="also write every number, thresholds at full precision, here")
    a = ap.parse_args()
    bundle = Path(a.bundle)
    cells = {k: "-" for k in ["pairs", "leaked", "names", "harmless", "thr", "loao", "devhard", "auc", "meanauc"]}
    notes, record = [], {"name": a.name}
    if a.devpairs:
        pairs = read_jsonl(a.pairs or str(bundle / "pairs.jsonl"))
        acc, lo, hi, n = node_pairs(pairs, read_jsonl(str(bundle / "devpairs.meta.jsonl")), load(a.devpairs))
        cells["pairs"] = f"{100 * acc:.1f} [{100 * lo:.1f}, {100 * hi:.1f}]"
        record["devpairs"] = {"acc": acc, "lo": lo, "hi": hi, "pairs": n}
        notes.append(f"devpairs-v2: {n} node pairs")
    if a.realdev:
        budget = ["--extra", str(EXTRA)] if a.budget is None else ["--budget", str(a.budget)]
        r = eval_set(Path(a.eval_dir), "realdev", a.realdev, budget, a.threshold, loao=True)
        cells.update(realdev_cells(r), loao=loao_cell(r))
        record["realdev"] = r
        f = r["floor"]
        notes.append(f"realdev: budget {r['budget']} harmless words (--budget {r['budget']}); floor alone "
                     f"{f['leaked']}/{f['values']} values, {f['wordNamesLeaked']}/{f['wordNames']} word-names, "
                     f"{f['harmlessHidden']}/{f['harmless']} harmless")
        if a.threshold is not None:
            x = r["fixed"]
            notes.append(f"realdev at {a.threshold!r}: {x['leaked']}/{x['values']} values, "
                         f"{x['wordNamesLeaked']}/{x['wordNames']} word-names, {x['harmlessHidden']}/{x['harmless']}")
    if a.devhard:
        extra = devhard_extra(Path(a.eval_dir))
        r = eval_set(Path(a.eval_dir), "devhard", a.devhard, ["--extra", str(extra)])
        cells["devhard"] = devhard_cell(r)
        record["devhard"] = r
        notes.append(f"devhard: budget {r['budget']} (floor {r['floor']['harmlessHidden']} + {extra}), floor alone "
                     f"leaks {r['floor']['leaked']}/{r['floor']['values']}; threshold "
                     f"{r['matched'].get('threshold', '-')}")
    if a.heldout:
        pooled, mean, per = heldout(read_jsonl(str(bundle / "heldout.meta.jsonl")), load(a.heldout))
        cells.update(auc=f"{pooled:.4f}", meanauc=f"{mean:.4f}")
        record["heldout"] = {"pooled": pooled, "mean": mean, "families": per}
        notes.append("held-out AUC per family: " + ", ".join(f"{f} {v:.4f}" for f, v in per.items()))
    bytes_ = a.size or (size(sum(os.path.getsize(f) for f in a.bytes)) if a.bytes else "-")
    ms = timing(a.onnx, bundle, a.time_python)
    record.update(size=bytes_, ms=ms)
    if a.json:
        Path(a.json).write_text(json.dumps(record, indent=1))
    print("\n".join(notes))
    print("\n| system | size | ms/screen (dev1) | devpairs-v2 node % [95% CI] | realdev leaked | word-names "
          "| harmless | threshold | LOAO leaked (word-names) at harmless | devhard recall % at +0.1 pt "
          "| held-out AUC pooled | mean of 5 |")
    print(f"| {a.name} | {bytes_} | {ms} | {cells['pairs']} | {cells['leaked']} | {cells['names']} "
          f"| {cells['harmless']} | {cells['thr']} | {cells['loao']} | {cells['devhard']} | {cells['auc']} "
          f"| {cells['meanauc']} |")


if __name__ == "__main__":
    main()

"""One leaderboard row from a system's prediction files (stdlib only; score.sh calls it).

Every set is optional; a missing one shows as "-". devpairs and heldout need a score for every candidate of the
bundle's <set>.meta.jsonl (a dropped candidate would count as hidden in the pairs score). realdev and devhard are
floor + model, scored with eval's own code in the pinned checkout (--eval-dir, through rd.mts):
  realdev  at most floor + 17 harmless words (--budget overrides the number), also leave-one-app-out;
  devhard  recall at 0.1 percentage points of added false-positive rate: at most floor + floor(0.001 x harmless
           words) harmless words, at a real threshold (no interpolation).
Every realdev and devhard number comes twice. PRIMARY excludes clock times (readable by design): DATE values are
read as relabel.py reads them (a clock time alone is dropped, a date with a time keeps the date), then "all types"
with the labels as they are. Harmless words, budgets and thresholds are the same in both.
ms per screen is measured here with time_onnx.py and only counts on the named machine.
"""

import argparse
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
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


def clock_view(nodes: list[dict]) -> dict[str, list[dict]]:
    """Per node id whose values change when clock times are not personal: the remaining value spans. Node spans
    count UTF-16 units, relabel.py counts code points."""
    import relabel

    out = {}
    for n in nodes:
        if n.get("kind") != "node" or not any(s["type"] == "DATE" for s in n["spans"]):
            continue
        text = n["text"]
        units = [0]
        for ch in text:
            units.append(units[-1] + (2 if ord(ch) > 0xFFFF else 1))
        values = [{**s, "node": 0, "start": units.index(s["start"]), "end": units.index(s["end"])}
                  for s in n["spans"]]
        new = relabel.relabel({"raw": {"nodes": [{"id": 0, "text": text}]}, "values": values})["values"]
        spans = [{**{k: v for k, v in s.items() if k != "node"}, "start": units[s["start"]], "end": units[s["end"]],
                  "value": text[s["start"] : s["end"]]} for s in new]
        if [(s["start"], s["end"]) for s in spans] != [(s["start"], s["end"]) for s in n["spans"]]:
            out[n["id"]] = spans
    return out


def eval_set(eval_dir: Path, name: str, pred: str, budget: list[str], threshold: float | None = None,
             loao: bool = False) -> dict:
    """rd.mts on one realdev-format set of the pinned eval directory."""
    cmd = [str(eval_dir / "node_modules" / ".bin" / "tsx"), str(HERE / "rd.mts"), "--eval-dir", str(eval_dir),
           "--set", str(eval_dir / name), "--pred", str(Path(pred).resolve()), *budget]
    if threshold is not None:
        cmd += ["--threshold", repr(threshold)]
    if loao:
        cmd.append("--loao")
    with tempfile.NamedTemporaryFile("w", suffix=".json", encoding="utf-8") as fh:
        json.dump(clock_view(read_jsonl(str(eval_dir / name / "nodes.jsonl"))), fh)
        fh.flush()
        run = subprocess.run([*cmd, "--view", fh.name], cwd=eval_dir, capture_output=True, text=True, check=False)
    if run.returncode != 0:
        raise SystemExit(f"{name}: {run.stderr.strip()}")
    return json.loads(run.stdout)


def devhard_extra(eval_dir: Path) -> int:
    """floor(0.001 x the set's harmless words): the words a model may add at 0.1 points of false-positive rate."""
    probe = eval_set(eval_dir, "devhard", os.devnull, ["--extra", "0"])
    return int(DEVHARD_FPR * probe["floor"]["harmless"])


def realdev_cells(r: dict) -> dict:
    if r["matched"]["kind"] != "ok":
        return dict.fromkeys(["primary", "leaked", "names", "harmless", "thr"], "infeasible")
    m = r["matched"]
    t = float(m["threshold"])
    return {"primary": f"{m['view']['leaked']}/{m['view']['values']}", "leaked": f"{m['leaked']}/{m['values']}",
            "names": f"{m['wordNamesLeaked']}/{m['wordNames']}", "harmless": f"{m['harmlessHidden']}/{m['harmless']}",
            "thr": "none" if t == float("inf") else repr(t)}


def loao_cells(r: dict) -> dict:
    x = r["loao"]
    if x["kind"] != "ok":
        return {"loaoprimary": "infeasible", "loao": "infeasible"}
    return {"loaoprimary": f"{x['viewLeaked']}/{x['viewValues']}",
            "loao": f"{x['leaked']}/{x['values']} ({x['wordNamesLeaked']}/{x['wordNames']}) at "
                    f"{x['harmlessHidden']}/{x['harmless']}"}


def devhard_cells(r: dict) -> dict:
    if r["matched"]["kind"] != "ok":
        return {"devhardprimary": "infeasible", "devhard": "infeasible"}
    m = r["matched"]

    def recall(x: dict) -> str:
        caught = x["values"] - x["leaked"]
        return f"{100 * caught / x['values']:.1f} ({caught}/{x['values']})"

    return {"devhardprimary": recall(m["view"]),
            "devhard": f"{recall(m)} at +{m['harmlessHidden'] - r['floor']['harmlessHidden']}/{m['harmless']}"}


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
    cells = dict.fromkeys(["pairs", "primary", "leaked", "names", "harmless", "thr", "loaoprimary", "loao",
                           "devhardprimary", "devhard", "auc", "meanauc"], "-")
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
        cells.update(**realdev_cells(r), **loao_cells(r))
        record["realdev"] = r
        f = r["floor"]
        notes.append(f"realdev excluding clock times: floor alone {f['view']['leaked']}/{f['view']['values']} values")
        notes.append(f"realdev: budget {r['budget']} harmless words (--budget {r['budget']}); floor alone "
                     f"{f['leaked']}/{f['values']} values, {f['wordNamesLeaked']}/{f['wordNames']} word-names, "
                     f"{f['harmlessHidden']}/{f['harmless']} harmless")
        if a.threshold is not None:
            x = r["fixed"]
            notes.append(f"realdev at {a.threshold!r}: {x['view']['leaked']}/{x['view']['values']} values excluding "
                         f"clock times; all types {x['leaked']}/{x['values']} values, "
                         f"{x['wordNamesLeaked']}/{x['wordNames']} word-names, {x['harmlessHidden']}/{x['harmless']}")
    if a.devhard:
        extra = devhard_extra(Path(a.eval_dir))
        r = eval_set(Path(a.eval_dir), "devhard", a.devhard, ["--extra", str(extra)])
        cells.update(devhard_cells(r))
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
    columns = [("system", a.name), ("size", bytes_), ("ms/screen (dev1)", ms),
               ("devpairs-v2 node % [95% CI]", cells["pairs"]),
               ("realdev leaked, excl. clock times (PRIMARY)", cells["primary"]),
               ("realdev leaked, all types", cells["leaked"]), ("word-names", cells["names"]),
               ("harmless", cells["harmless"]), ("threshold", cells["thr"]),
               ("LOAO leaked, excl. clock times", cells["loaoprimary"]),
               ("LOAO all types (word-names) at harmless", cells["loao"]),
               ("devhard recall % excl. clock times at +0.1 pt", cells["devhardprimary"]),
               ("devhard recall % all types", cells["devhard"]), ("held-out AUC pooled", cells["auc"]),
               ("mean of 5", cells["meanauc"])]
    print("\n| " + " | ".join(c[0] for c in columns) + " |")
    print("| " + " | ".join(c[1] for c in columns) + " |")


if __name__ == "__main__":
    main()

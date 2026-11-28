"""Leave-one-app-out table: for each fold (an oh_* family and its stock app), the model trained with every app ("seen")
against the model trained without the family and without the app's train-real screens ("unseen"), seed mean and
[min, max], on two dev sets:

- synthetic: the family's own generated dev rows (AUC; recall and FPR at the other families' FPR-0.1% threshold);
- realdev: the app's real screens (harmless words hidden and personal words caught, at a threshold set on the other
  apps' realdev harmless words at --rd-fpr, and at 0.5; the mean score of the app's harmless words).

Writes <out>.md (tables) and <out>.json (every number per run, for the writer's figures).
Usage: python ml/loao/summ_loao.py --data <build.py out dir> --runs <runs dir> --out <prefix> [--rd-fpr 0.02]
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np

# The scorer's PRIMARY view (orch1, 2026-11-28): spans that are only a clock time are left out (labels untouched);
# the same pattern as ml/model/py/relabel.py TIME and core's clock-time rule (#337).
TIME = re.compile(r"\b[0-2]?[0-9]:[0-5][0-9](?::[0-5][0-9])?\b(?:\s?(?:[AaPp]\.?[Mm]\.?)(?!\w))?")

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "model" / "py"))
import lofo


def clock_only(data: Path) -> list[bool]:
    """Per realdev candidate (in score_run.py's row order): it overlaps gold spans and all of them are DATE spans
    that are only a clock time, so the PRIMARY view leaves it out."""
    nodes = {}
    with open(data / "realdev-nodes.jsonl", encoding="utf-8") as fh:
        for line in fh:
            rec = json.loads(line)
            if rec.get("kind") == "node":
                nodes[rec["id"]] = rec
    out = []
    with open(data / "realdev-candidates.jsonl", encoding="utf-8") as fh:
        for line in fh:
            c = json.loads(line)
            hit = [sp for sp in nodes[c["id"]]["spans"] if c["start"] < sp["end"] and sp["start"] < c["end"]]
            out.append(bool(hit) and all(sp["type"] == "DATE" and TIME.fullmatch(sp["value"].strip()) for sp in hit))
    return out


def realdev_report(rows: list[dict], app: str, rd_fpr: float) -> dict:
    s = np.array([r["score"] for r in rows])
    y = np.array([r["personal"] for r in rows], dtype=np.uint8)
    mine = np.array([r["app"] in app.split("+") for r in rows])
    thr = lofo.threshold_at(s[~mine], y[~mine], rd_fpr)
    harm, pers = mine & (y == 0), mine & (y == 1)
    out = {"harmless": int(harm.sum()), "personal": int(pers.sum()), "threshold": thr,
           "harmless_mean_score": float(s[harm].mean()) if harm.any() else None}
    for name, t in [("at_other_apps_fpr", thr), ("at_0.5", 0.5)]:
        out[name] = {"harmless_hidden": int((s[harm] >= t).sum()), "personal_caught": int((s[pers] >= t).sum()),
                     "flagged_words": sorted({rows[i]["word"] for i in np.flatnonzero(harm & (s >= t))})}
    out["auc"] = lofo.auc(s[mine], y[mine]) if pers.any() and harm.any() else None
    return out


def ms(xs: list[float], d: int = 3) -> str:
    xs = [x for x in xs if x is not None]
    if not xs:
        return "-"
    return f"{np.mean(xs):.{d}f} [{min(xs):.{d}f}, {max(xs):.{d}f}]" if len(xs) > 1 else f"{xs[0]:.{d}f}"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--runs", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--rd-fpr", type=float, default=0.02)
    a = ap.parse_args()
    data, runs = Path(a.data), Path(a.runs)
    folds = json.load(open(data / "folds.json"))
    names = json.load(open(data / "base" / "families.json"))
    dv_y = np.fromfile(data / "base" / "dev.labels.bin", dtype=np.uint8)
    dv_fam = np.fromfile(data / "base" / "dev.family.bin", dtype=np.uint8)
    drop = clock_only(data)
    print(f"realdev candidates whose only gold spans are clock times (left out of PRIMARY): {sum(drop)}")
    res: dict = {}
    for fold, f in folds.items():
        if not f["holdout_family"]:
            continue
        fam, app = f["holdout_family"], f["app"]
        held = dv_fam == names.index(fam)
        res[fam] = {"app": app}
        for side, prefix in [("seen", "all"), ("unseen", fold)]:
            per = []
            for run in sorted(runs.glob(f"{prefix}-s*")):
                if not (run / "realdev-cands.json").exists():
                    continue
                s = np.load(run / "dev-scores.npy")
                rows = json.load(open(run / "realdev-cands.json"))
                assert len(rows) == len(drop), "realdev-cands.json does not match the candidate file"
                primary = [r for r, d in zip(rows, drop) if not d]
                per.append({"run": run.name, "synthetic": lofo.holdout_report(s, dv_y, held),
                            "realdev": realdev_report(primary, app, a.rd_fpr),
                            "realdev_all_types": realdev_report(rows, app, a.rd_fpr)})
            res[fam][side] = per
    json.dump(res, open(a.out + ".json", "w"), indent=1)

    lines = [f"Realdev threshold: the other apps' realdev harmless words at FPR {a.rd_fpr}. Mean [min, max] over seeds.",
             f"Realdev columns are the PRIMARY view (clock-time-only DATE spans left out: {sum(drop)} candidates); "
             "the all-types view is in the JSON" + (" and identical." if not any(drop) else "."), ""]
    lines.append("| family (app) | model | seeds | synth AUC | synth recall | synth FPR | realdev harmless hidden "
                 "| realdev personal caught | harmless hidden at 0.5 | mean harmless score |")
    lines.append("|---|---|---|---|---|---|---|---|---|---|")
    for fam, r in res.items():
        for side in ["seen", "unseen"]:
            per = r.get(side, [])
            if not per:
                continue
            rd0 = per[0]["realdev"]
            syn = [p["synthetic"] for p in per]
            rd = [p["realdev"] for p in per]
            lines.append(
                f"| {fam} ({r['app']}) | {side} | {len(per)} | {ms([x['auc'] for x in syn])} "
                f"| {ms([x['at_in_fpr']['0.001']['recall'] for x in syn])} | {ms([x['at_in_fpr']['0.001']['fpr'] for x in syn])} "
                f"| {ms([x['at_other_apps_fpr']['harmless_hidden'] for x in rd], 1)} / {rd0['harmless']} "
                f"| {ms([x['at_other_apps_fpr']['personal_caught'] for x in rd], 1)} / {rd0['personal']} "
                f"| {ms([x['at_0.5']['harmless_hidden'] for x in rd], 1)} / {rd0['harmless']} "
                f"| {ms([x['harmless_mean_score'] for x in rd])} |")
    lines += ["", "Harmless words hidden on the app's realdev screens (first seed, at the other apps' threshold):", ""]
    for fam, r in res.items():
        for side in ["seen", "unseen"]:
            if r.get(side):
                w = r[side][0]["realdev"]["at_other_apps_fpr"]["flagged_words"]
                lines.append(f"- {fam} {side}: {', '.join(w) if w else '(none)'}")
    open(a.out + ".md", "w").write("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()

"""The Pareto table: every point's JSON plus masker's realdev scorer on its predictions, as CSV, markdown and an SVG
figure (standard library only).

Usage: python table.py <points dir> <eval dir at the candidates' core commit> <out dir>
<eval dir> is the repo's eval/ at the commit the realdev ids were encoded with.
realdev "matched": floor + model at the lowest threshold where it hides at most the floor's own harmless words + 17.
A point is marked * when no smaller file has both a higher held-out AUC and a higher node-pair accuracy.
"""

from __future__ import annotations

import csv
import json
import math
import subprocess
import sys
from pathlib import Path

EXTRA_WORDS = 17  # realdev budget: the floor's own harmless-hidden count at the scoring core commit, plus 17
COLUMNS = ["name", "bytes", "gzip_bytes", "params", "nonzero", "vocab", "emb", "width", "layers", "node_acc",
           "node_lo", "node_hi", "ho_auc", "dev_auc", "rd_budget", "rd_leaked", "rd_leaked_all", "rd_word_names", "rd_harmless",
           "rd_threshold", "rd05_leaked", "rd05_leaked_all", "rd05_harmless", "pareto"]


def realdev(eval_dir: str, preds: list[Path]) -> list[dict]:
    """js/src/rd-cli.ts run from the eval directory, so its tsx and the scorer of that commit are the ones used."""
    cli = Path(__file__).resolve().parents[2] / "js" / "src" / "rd-cli.ts"
    out = subprocess.run(["npx", "tsx", str(cli), ".", str(EXTRA_WORDS),
                          *[str(p.resolve()) for p in preds]],
                         cwd=eval_dir, check=True, capture_output=True, text=True).stdout
    rows = []
    for line in out.splitlines():
        r = json.loads(line)
        m, h = r["matched"], r["at_half"]
        rows.append({"rd_budget": r["budget"], "rd_leaked": f"{m['leaked']}/{m['values']}",
                     "rd_leaked_all": f"{m['all_leaked']}/{m['all_values']}",
                     "rd_word_names": f"{m['word_leaked']}/{m['word_names']}",
                     "rd_harmless": f"{m['harmless_hidden']}/{m['harmless']}",
                     # repr: every digit, so the row can be repeated with --threshold
                     "rd_threshold": repr(r["threshold"]) if r["threshold"] != "none" else "none",
                     "rd05_leaked": f"{h['leaked']}/{h['values']}",
                     "rd05_leaked_all": f"{h['all_leaked']}/{h['all_values']}",
                     "rd05_harmless": f"{h['harmless_hidden']}/{h['harmless']}"})
    assert len(rows) == len(preds), out
    return rows


def mark_pareto(rows: list[dict]) -> None:
    for r in rows:
        r["pareto"] = "" if any(
            o is not r and o["bytes"] <= r["bytes"] and o["ho_auc"] >= r["ho_auc"] and o["node_acc"] >= r["node_acc"]
            and (o["bytes"], o["ho_auc"], o["node_acc"]) != (r["bytes"], r["ho_auc"], r["node_acc"])
            for o in rows) else "*"


def svg(rows: list[dict], path: Path) -> None:
    """Two panels over file size (log scale): node-pair accuracy and held-out-family AUC; the frontier is joined."""
    w, h, left, top, gap = 900, 360, 60, 30, 70
    pw = (w - 2 * left - gap) / 2
    xs = [math.log10(r["bytes"]) for r in rows]
    x0, x1 = math.floor(min(xs) * 2) / 2, math.ceil(max(xs) * 2) / 2
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" font-family="sans-serif" '
             f'font-size="11"><rect width="{w}" height="{h}" fill="white"/>']
    for k, (key, title) in enumerate([("node_acc", "node-pair accuracy (devpairs-v2)"),
                                      ("ho_auc", "held-out-family AUC")]):
        ox = left + k * (pw + gap)
        lo = math.floor(min(r[key] for r in rows) * 20) / 20
        px = lambda b: ox + (math.log10(b) - x0) / (x1 - x0) * pw
        py = lambda v: top + (1 - (v - lo) / (1 - lo)) * (h - top - 50)
        parts.append(f'<text x="{ox}" y="{top - 12}" font-size="13">{title}</text>')
        for i in range(6):
            v = lo + (1 - lo) * i / 5
            parts.append(f'<line x1="{ox}" x2="{ox + pw}" y1="{py(v)}" y2="{py(v)}" stroke="#ddd"/>'
                         f'<text x="{ox - 6}" y="{py(v) + 4}" text-anchor="end">{v:.2f}</text>')
        for b, label in [(1e4, "10 kB"), (3e4, "30 kB"), (1e5, "100 kB"), (3e5, "300 kB"), (1e6, "1 MB"),
                         (3e6, "3 MB"), (1e7, "10 MB")]:
            if x0 <= math.log10(b) <= x1:
                parts.append(f'<text x="{px(b)}" y="{h - 32}" text-anchor="middle">{label}</text>')
        parts.append(f'<text x="{ox + pw / 2}" y="{h - 12}" text-anchor="middle">weight file, bytes (log)</text>')
        best, front = -1.0, []
        for r in sorted(rows, key=lambda r: (r["bytes"], -r[key])):
            if r[key] > best:
                best = r[key]
                front.append(r)
        parts.append('<polyline fill="none" stroke="#1f77b4" stroke-width="1.5" points="' +
                     " ".join(f'{px(r["bytes"]):.1f},{py(r[key]):.1f}' for r in front) + '"/>')
        for r in rows:
            on = r in front
            parts.append(f'<circle cx="{px(r["bytes"]):.1f}" cy="{py(r[key]):.1f}" r="{3.5 if on else 2.5}" '
                         f'fill="{"#1f77b4" if on else "#999"}"><title>{r["name"]}: {r["bytes"]} B, {r[key]:.4f}'
                         f'</title></circle>')
    path.write_text("".join(parts) + "</svg>\n")


def markdown(rows: list[dict]) -> str:
    out = ["| point | file bytes | params | node pairs % [95%] | held-out AUC | realdev leaked, no clock times / all "
           "types (budget floor + 17) | word names / harmless | threshold | at 0.5: leaked / all, harmless "
           "| frontier |", "|---|---|---|---|---|---|---|---|---|---|"]
    for r in rows:
        out.append(f"| {r['name']} | {r['bytes']:,} | {r['params']:,} | {100 * r['node_acc']:.1f} "
                   f"[{100 * r['node_lo']:.1f}, {100 * r['node_hi']:.1f}] | {r['ho_auc']:.3f} | "
                   f"{r['rd_leaked']} / {r['rd_leaked_all']} | {r['rd_word_names']} / {r['rd_harmless']} | "
                   f"{r['rd_threshold']} | {r['rd05_leaked']} / {r['rd05_leaked_all']}, {r['rd05_harmless']} | "
                   f"{r['pareto']} |")
    return "\n".join(out) + "\n"


def main() -> None:
    points, eval_dir, out = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    found = sorted(points.glob("*.json"))
    scored = realdev(eval_dir, [f.with_name(f.stem + ".realdev.jsonl") for f in found])
    for f, rd in zip(found, scored):
        p = json.loads(f.read_text())
        rows.append({**{k: p[k] for k in ("name", "bytes", "gzip_bytes", "params", "nonzero", "node_acc", "dev_auc")},
                     **{k: p["config"][k] for k in ("vocab", "emb", "width", "layers")},
                     "node_lo": p["node_ci"][0], "node_hi": p["node_ci"][1], "ho_auc": p["holdout"]["auc"],
                     **rd})
    rows.sort(key=lambda r: -r["bytes"])
    mark_pareto(rows)
    with open(out / "pareto.csv", "w", newline="", encoding="utf-8") as fh:
        wr = csv.DictWriter(fh, COLUMNS, lineterminator="\n")
        wr.writeheader()
        wr.writerows({k: r[k] for k in COLUMNS} for r in rows)
    (out / "pareto.md").write_text(markdown(rows))
    svg(rows, out / "pareto.svg")
    print(markdown(rows))


if __name__ == "__main__":
    main()

"""The Pareto table: every point's JSON plus masker's realdev scorer on its predictions, as CSV, markdown and an SVG
figure (standard library only).

Usage: python table.py <points dir> <eval dir at the candidates' core commit> <out dir>
<eval dir> is the repo's eval/ at the commit the realdev ids were encoded with (it runs `npm run realdev:score`).
realdev "matched": floor + model at the threshold where it hides at most as many harmless words as the floor alone.
A point is marked * when no smaller file has both a higher held-out AUC and a higher node-pair accuracy.
"""

from __future__ import annotations

import csv
import json
import math
import re
import subprocess
import sys
from pathlib import Path

ROW = re.compile(r"^floor \+ (\S+)\s+(\S+)( \(matched\))?\s+(\d+)/(\d+)\s+\d+/\d+\s+(\d+)/(\d+)\s+(\d+)/(\d+)")
COLUMNS = ["name", "bytes", "gzip_bytes", "params", "nonzero", "vocab", "emb", "width", "layers", "node_acc",
           "node_lo", "node_hi", "ho_auc", "dev_auc", "rd_leaked", "rd_word_names", "rd_harmless", "rd_threshold",
           "rd05_leaked", "rd05_harmless", "pareto"]


def realdev(eval_dir: str, name: str, pred: Path) -> dict:
    out = subprocess.run(["npm", "run", "-s", "realdev:score", "--", "--pred", f"{name}={pred.resolve()}",
                          "--threshold", "0.5"], cwd=eval_dir, check=True, capture_output=True, text=True).stdout
    got: dict = {}
    for line in out.splitlines():
        m = ROW.match(line)
        if not m:
            continue
        leaked, values, word, words, hidden, harmless = m.group(4, 5, 6, 7, 8, 9)
        if m.group(3):
            got.update(rd_leaked=f"{leaked}/{values}", rd_word_names=f"{word}/{words}",
                       rd_harmless=f"{hidden}/{harmless}", rd_threshold=m.group(2))
        else:
            got.update(rd05_leaked=f"{leaked}/{values}", rd05_harmless=f"{hidden}/{harmless}")
    assert "rd_leaked" in got and "rd05_leaked" in got, f"unreadable scorer output for {name}:\n{out}"
    return got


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
    out = ["| point | file bytes | params | node pairs % [95%] | held-out AUC | realdev leaked / word names / "
           "harmless (matched) | at 0.5: leaked, harmless | frontier |", "|---|---|---|---|---|---|---|---|"]
    for r in rows:
        out.append(f"| {r['name']} | {r['bytes']:,} | {r['params']:,} | {100 * r['node_acc']:.1f} "
                   f"[{100 * r['node_lo']:.1f}, {100 * r['node_hi']:.1f}] | {r['ho_auc']:.3f} | "
                   f"{r['rd_leaked']} / {r['rd_word_names']} / {r['rd_harmless']} | {r['rd05_leaked']}, "
                   f"{r['rd05_harmless']} | {r['pareto']} |")
    return "\n".join(out) + "\n"


def main() -> None:
    points, eval_dir, out = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    for f in sorted(points.glob("*.json")):
        p = json.loads(f.read_text())
        rows.append({**{k: p[k] for k in ("name", "bytes", "gzip_bytes", "params", "nonzero", "node_acc", "dev_auc")},
                     **{k: p["config"][k] for k in ("vocab", "emb", "width", "layers")},
                     "node_lo": p["node_ci"][0], "node_hi": p["node_ci"][1], "ho_auc": p["holdout"]["auc"],
                     **realdev(eval_dir, p["name"], points / f"{p['name']}.realdev.jsonl")})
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

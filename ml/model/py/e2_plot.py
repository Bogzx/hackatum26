"""E2 figure: layout variety (number of training template families) vs transfer, from e2_summ.py's CSV. Plain SVG,
no plotting library, so it rebuilds anywhere. Two panels: AUC on the 5 held-out families, and the share of
realdev's harmless words hidden at the threshold set on the trained families (FPR 1% there). Lines: mean over
seeds; bars: min to max.

Usage: python e2_plot.py <e2.csv> <out.svg>
"""

from __future__ import annotations

import csv
import sys
from collections import defaultdict

K = ["1", "2", "4", "8", "12", "12g"]
LABEL = {"12g": "12+g"}
SERIES = {"D1": ("#2a6fdb", "D1 (full structure)"), "A1": ("#d9822b", "A1 (node text only)")}
PANELS = [("held_auc", "AUC, 5 held-out families", None), ("realdev_fpr_fpr1", "realdev harmless words hidden", None)]
W, H, PAD_L, PAD_R, PAD_T, PAD_B, GAP = 340, 240, 52, 12, 34, 40, 36


def esc(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;")


def panel(x0: float, key: str, title: str, data: dict) -> list[str]:
    vals = [v for (_, _, kk), vs in data.items() if kk == key for v in vs]
    lo, hi = min(vals), max(vals)
    span = (hi - lo) or 1.0
    lo, hi = lo - 0.08 * span, hi + 0.08 * span
    pw, ph = W - PAD_L - PAD_R, H - PAD_T - PAD_B
    xs = {k: x0 + PAD_L + pw * (i + 0.5) / len(K) for i, k in enumerate(K)}

    def y(v: float) -> float:
        return PAD_T + ph * (1 - (v - lo) / (hi - lo))

    out = [f'<text x="{x0 + PAD_L}" y="18" class="t">{esc(title)}</text>',
           f'<line x1="{x0 + PAD_L}" y1="{PAD_T + ph}" x2="{x0 + W - PAD_R}" y2="{PAD_T + ph}" class="ax"/>']
    for i in range(5):
        v = lo + (hi - lo) * i / 4
        out.append(f'<line x1="{x0 + PAD_L}" y1="{y(v):.1f}" x2="{x0 + W - PAD_R}" y2="{y(v):.1f}" class="g"/>')
        out.append(f'<text x="{x0 + PAD_L - 6}" y="{y(v) + 4:.1f}" class="l" text-anchor="end">{v:.3f}</text>')
    for k in K:
        out.append(f'<text x="{xs[k]:.1f}" y="{PAD_T + ph + 16}" class="l" text-anchor="middle">{LABEL.get(k, k)}</text>')
    out.append(f'<text x="{x0 + PAD_L + pw / 2}" y="{H - 6}" class="l" text-anchor="middle">training template '
               'families (same number of rows)</text>')
    for arch, (color, _) in SERIES.items():
        pts = []
        for k in K:
            v = data.get((arch, k, key))
            if not v:
                continue
            m = sum(v) / len(v)
            pts.append((xs[k], y(m)))
            out.append(f'<line x1="{xs[k]:.1f}" y1="{y(min(v)):.1f}" x2="{xs[k]:.1f}" y2="{y(max(v)):.1f}" '
                       f'stroke="{color}" stroke-width="2" opacity="0.5"/>')
            out.append(f'<circle cx="{xs[k]:.1f}" cy="{y(m):.1f}" r="3.5" fill="{color}"><title>{arch} k={k}: '
                       f'{m:.4f} (n={len(v)})</title></circle>')
        if len(pts) > 1:
            d = " ".join(f"{px:.1f},{py:.1f}" for px, py in pts)
            out.append(f'<polyline points="{d}" fill="none" stroke="{color}" stroke-width="2"/>')
    return out


def main() -> None:
    data: dict[tuple[str, str, str], list[float]] = defaultdict(list)
    with open(sys.argv[1]) as fh:
        for r in csv.DictReader(fh):
            for key, _, _ in PANELS:
                data[(r["arch"], r["k"], key)].append(float(r[key]))
    total_w = 2 * W + GAP
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total_w} {H + 22}" width="{total_w}" '
             f'height="{H + 22}" font-family="Helvetica, Arial, sans-serif">',
             '<style>.t{font-size:13px;font-weight:600;fill:#222}.l{font-size:10px;fill:#555}'
             '.ax{stroke:#888}.g{stroke:#e4e4e4}</style>', f'<rect width="{total_w}" height="{H + 22}" fill="#fff"/>']
    for i, (key, title, _) in enumerate(PANELS):
        parts += panel(i * (W + GAP), key, title, data)
    lx = PAD_L
    for arch, (color, name) in SERIES.items():
        parts.append(f'<rect x="{lx}" y="{H + 8}" width="10" height="10" fill="{color}"/>')
        parts.append(f'<text x="{lx + 14}" y="{H + 17}" class="l">{esc(name)}</text>')
        lx += 150
    parts.append("</svg>")
    open(sys.argv[2], "w").write("\n".join(parts) + "\n")


if __name__ == "__main__":
    main()

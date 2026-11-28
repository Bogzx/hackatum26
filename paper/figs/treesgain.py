"""Figure 14: which kinds of evidence the 100 KB trees use. Run: python paper/figs/treesgain.py.
Reads only paper/data/treesgain.csv; regenerate it with paper/data/make_treesgain.py."""
import csv
from pathlib import Path

import style

style.apply()
import matplotlib.pyplot as plt

DATA = Path(__file__).resolve().parents[1] / 'data' / 'treesgain.csv'
with DATA.open(newline='') as f:
    rows = list(csv.DictReader(line for line in f if not line.startswith('#')))
rows.sort(key=lambda r: float(r['gain_share_pct']))
C = style.C
fig, ax = plt.subplots(figsize=(style.W2, 2.9))
vals = [float(r['gain_share_pct']) for r in rows]
ax.barh(range(len(rows)), vals, color=C['model'], height=0.65)
for i, (r, v) in enumerate(zip(rows, vals)):
    ax.text(v + 0.5, i, f"{v:.1f}%  ({r['n_columns']} column{'s' if r['n_columns'] != '1' else ''})", va='center', fontsize=7)
ax.set_yticks(range(len(rows)))
ax.set_yticklabels([r['group'] for r in rows], fontsize=7.5)
ax.set_xlim(0, 36)
ax.set_xlabel('Share of total split gain (%)')
style.save(fig, 'treesgain')

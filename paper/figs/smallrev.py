"""Figure 15: three ways to about 100 KB, on dev data. Run: python paper/figs/smallrev.py.
Reads only paper/data/smallrev.csv; regenerate it with paper/data/make_smallrev.py."""
import csv
from pathlib import Path

import style

style.apply()
import matplotlib.pyplot as plt

DATA = Path(__file__).resolve().parents[1] / 'data' / 'smallrev.csv'
with DATA.open(newline='') as f:
    rows = list(csv.DictReader(line for line in f if not line.startswith('#')))
C = style.C
# family -> (colour, marker, legend text); a frozen-set marker per system goes here after 02:00, not drawn now
FAM = {'trees': (C['ours'], '^', 'trees (.bfgb)'), 'E9': (C['model'], 'o', 'E9 student (BFW1)'),
       'D1': (C['floor'], 's', 'D1 reference (.onnx)'), 'newmean': (C['neutral'], 'D', 'newmean nano (q4 .onnx)')}
fig, axes = plt.subplots(1, 2, figsize=(style.W2, 3.0))
for ax, key, ylabel, ylim in ((axes[0], 'ho_auc', 'Held-out-family AUC (pooled)', (0.79, 0.99)),
                              (axes[1], 'rd_leaked', 'Realdev values leaked, of 63', (-0.4, 3.4))):
    if key == 'rd_leaked':
        ax.set_yticks([0, 1, 2, 3])
    for fam, (color, marker, text) in FAM.items():
        rs = [r for r in rows if r['family'] == fam]
        ax.scatter([int(r['bytes']) for r in rs], [float(r[key]) for r in rs], color=color, marker=marker, s=22,
                   label=text, zorder=4 if fam == 'trees' else 3, linewidths=0)
    ax.set_xscale('log')
    ax.set_xlim(3.5e4, 1.4e7)
    ax.set_ylim(*ylim)
    ax.set_xlabel('File bytes (file kind in the legend)')
    ax.set_ylabel(ylabel)
d1 = next(r for r in rows if r['family'] == 'D1')
axes[0].annotate('D1', (int(d1['bytes']), float(d1['ho_auc'])), textcoords='offset points', xytext=(0, 6),
                 fontsize=6.5, ha='center')
axes[0].set_title('Held-out families', fontsize=9)
axes[1].set_title('Realdev, floor + 17 budget', fontsize=9)
handles, labels = axes[0].get_legend_handles_labels()
fig.legend(handles, labels, loc='outside lower center', ncol=4, fontsize=6.8)
axes[1].text(0.98, 0.04, 'dev sets; threshold set\non realdev; one seed', transform=axes[1].transAxes, ha='right', va='bottom', fontsize=6.3, color=C['neutral'])
style.save(fig, 'smallrev')

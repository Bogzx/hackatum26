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
AP = dict(arrowstyle='-', lw=0.5, color='#333333', shrinkA=0, shrinkB=3)
# headline point -> (text, text position per panel); sizes are real, so only the text moves
NOTES = {
    's100pc': ('trees s100pc 99.9 KB', {'ho_auc': ((1.6e5, 0.984), 'left'), 'rd_leaked': ((1.9e5, -0.62), 'left')}),
    's32-nokd.q4': ('E9 s32-nokd.q4 92,632 B', {'ho_auc': ((3.8e4, 0.905), 'left'), 'rd_leaked': ((3.8e4, -0.62), 'left')}),
    'D1 reference': ('D1 7.46 MB', {'ho_auc': ((3.5e6, 0.905), 'center'), 'rd_leaked': ((7e6, 2.75), 'center')}),
    'newmean nano': ('newmean nano 2.6 MB', {'ho_auc': ((1.9e6, 0.865), 'right'), 'rd_leaked': ((1.0e6, 2.8), 'right')}),
}
for ax, key, ylabel, ylim in ((axes[0], 'ho_auc', 'Held-out-family AUC (pooled)', (0.79, 0.99)),
                              (axes[1], 'rd_leaked', 'Realdev values leaked, of 63', (-0.9, 3.4))):
    for fam, (color, marker, text) in FAM.items():
        rs = [r for r in rows if r['family'] == fam]
        big = fam == 'trees'
        ax.scatter([int(r['bytes']) for r in rs], [float(r[key]) for r in rs], marker=marker,
                   s=34 if big else 20, facecolors=color if not big else 'none', edgecolors=color if not big else C['ours'],
                   linewidths=1.2 if big else 0.4, label=text, zorder=4 if big else 3, alpha=1)
    for r in rows:
        if r['name'] in NOTES:
            label, pos = NOTES[r['name']]
            xy, ha = pos[key]
            if key == 'rd_leaked' and r['family'] in ('trees', 'E9'):
                label = label.replace(' 9', '\n9')
            ax.annotate(label, (int(r['bytes']), float(r[key])), xytext=xy, ha=ha, va='center', fontsize=6.3,
                        arrowprops=dict(AP, relpos=(0.0, 0.5) if ha == 'left' else ((1.0, 0.5) if ha == 'right' else (0.5, 0.5))),
                        zorder=5)
    ax.set_xscale('log')
    ax.set_xlim(3.5e4, 1.4e7)
    ax.set_ylim(*ylim)
    ax.set_xlabel('File bytes (file kind in the legend)')
    ax.set_ylabel(ylabel)
    if key == 'rd_leaked':
        ax.set_yticks([0, 1, 2, 3])
axes[0].text(0.03, 0.03, 'E9 points: own held-out runs (data-v11r).\nOthers: bake-off leaderboard. Same five\nheld-out families, different training data.',
             transform=axes[0].transAxes, ha='left', va='bottom', fontsize=6.3, color='#444444')
axes[0].set_title('Held-out families', fontsize=9)
axes[1].set_title('Realdev, floor + 17 budget', fontsize=9)
handles, labels = axes[0].get_legend_handles_labels()
fig.legend(handles, labels, loc='outside lower center', ncol=4, fontsize=6.8)
axes[1].text(0.98, 0.04, 'dev sets; threshold set\non realdev; one seed', transform=axes[1].transAxes, ha='right', va='bottom', fontsize=6.3, color=C['neutral'])
style.save(fig, 'smallrev')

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
fig, axes = plt.subplots(1, 2, figsize=(style.W2, 3.3))
AP = dict(arrowstyle='-', lw=0.5, color='#333333', shrinkA=0, shrinkB=3)
# headline point -> (text, text position per panel); sizes are real, so only the text moves
NOTES = {
    's100pc': ('trees s100pc 99.9 KB', {'ho_auc': ((1.6e5, 0.984), 'left'), 'rd_leaked': ((1.9e5, -0.62), 'left')}),
    's32-s2.q4': ('E9 pick s32-s2.q4 92,632 B', {'ho_auc': ((1.5e5, 0.923), 'left'), 'rd_leaked': ((9.5e4, 3.65), 'left')}),
    'D1 reference': ('D1 7.46 MB', {'ho_auc': ((3.5e6, 0.905), 'center'), 'rd_leaked': ((7e6, 2.75), 'center')}),
    'newmean nano': ('newmean nano 2.6 MB', {'ho_auc': ((1.9e6, 0.865), 'right'), 'rd_leaked': ((2.6e6, 1.45), 'center')}),
}
for ax, key, ylabel, ylim in ((axes[0], 'ho_auc', 'Held-out-family AUC (pooled)', (0.79, 0.99)),
                              (axes[1], 'rd_leaked', 'Realdev values leaked, of 63', (-0.9, 4.0))):
    for fam, (color, marker, text) in FAM.items():
        rs = [r for r in rows if r['family'] == fam and r['name'] != 's32-s2.q4']
        big = fam == 'trees'
        ax.scatter([int(r['bytes']) for r in rs], [float(r[key]) for r in rs], marker=marker,
                   s=34 if big else 20, facecolors=color if not big else 'none', edgecolors=color if not big else C['ours'],
                   linewidths=1.2 if big else 0.4, label=text, zorder=4 if big else 3, alpha=1)
    lo_k, hi_k = ('rd_min', 'rd_max') if key == 'rd_leaked' else ('ho_min', 'ho_max')
    for r in rows:
        if r[lo_k]:
            x, lo, hi = int(r['bytes']), float(r[lo_k]), float(r[hi_k])
            tr = r['family'] == 'trees'
            ax.vlines(x, lo, hi, color=C['ours'] if tr else C['neutral'], lw=2.5, alpha=0.9 if tr else 0.45, zorder=5 if tr else 2)
            ax.hlines([lo, hi], x * (0.85 if tr else 0.93), x * (1.17 if tr else 1.07), color=C['ours'] if tr else C['neutral'],
                      lw=1.2 if tr else 1, alpha=1 if tr else 0.8, zorder=5 if tr else 2)
    pk = next(r for r in rows if r['name'] == 's32-s2.q4')
    ax.scatter([int(pk['bytes'])], [float(pk[key])], marker='*', s=70, color=C['bad'], zorder=6)
    for r in rows:
        if r['name'] in NOTES:
            label, pos = NOTES[r['name']]
            xy, ha = pos[key]
            if key == 'rd_leaked' and r['family'] in ('trees', 'E9'):
                label = label.replace(' 9', '\n9')
            if key == 'rd_leaked' and r['name'] == 's100pc':
                label = 'trees s100pc 99.9 KB,\n0/63 in 3 of 3 seeds'
            ax.annotate(label, (int(r['bytes']), float(r[key])), xytext=xy, ha=ha, va='center', fontsize=6.3,
                        arrowprops=dict(AP, relpos=(0.0, 0.5) if ha == 'left' else ((1.0, 0.5) if ha == 'right' else (0.5, 0.5))),
                        zorder=5)
    ax.set_xscale('log')
    ax.set_xlim(1.1e4, 1.4e7)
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
from matplotlib.lines import Line2D
handles += [Line2D([], [], color=C['bad'], marker='*', ls='', ms=7), Line2D([], [], color=C['neutral'], lw=2.5, alpha=0.45)]
labels += ['star: E9 pre-registered pick', 'bar: range over 3 seeds (green: trees)']
fig.legend(handles, labels, loc='outside lower center', ncol=3, fontsize=6.6)
axes[1].text(0.98, 0.17, 'dev sets; threshold set\non realdev. Bar: 3 seeds;\nno bar: one seed.', transform=axes[1].transAxes, ha='right', va='bottom', fontsize=6.3, color=C['neutral'])
style.save(fig, 'smallrev')

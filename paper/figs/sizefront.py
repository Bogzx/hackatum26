"""Figure 10: size frontier of the PII reviewer. Run: python paper/figs/sizefront.py.
Reads only paper/data/sizefront.csv; regenerate it with paper/data/make_sizefront.py."""
import csv
from pathlib import Path

import style

style.apply()
import matplotlib.pyplot as plt

DATA = Path(__file__).resolve().parents[1] / 'data' / 'sizefront.csv'
with DATA.open(newline='') as f:
    rows = list(csv.DictReader(line for line in f if not line.startswith('#')))
C = style.C
scored = [r for r in rows if r['ho_auc']]
ms = next(r for r in rows if r['name'] == 'd1.ms')
front = sorted((r for r in scored if r['pareto'] == 'yes'), key=lambda r: int(r['bytes']))
off = [r for r in scored if r['pareto'] != 'yes']
fig, axes = plt.subplots(1, 3, figsize=(style.W2, 2.7))
LABELS = {'d1.fp32': 'D1 fp32', 's32-nokd.q4': 'no-KD q4, 92,632 B'}
OFFS = {'d1.fp32': (-14, 6), 's32-nokd.q4': (34, -14)}


def panel(ax, key, title, ylabel, ylim, err=False):
    def xy(rs):
        return [int(r['bytes']) for r in rs], [float(r[key]) for r in rs]
    # this panel's own frontier: smallest-first, keep a point only if it beats every smaller file
    best, step = -1.0, []
    for r in sorted(scored, key=lambda r: (int(r['bytes']), -float(r[key]))):
        if float(r[key]) > best:
            best = float(r[key])
            step.append(r)
    sx, sy = xy(step)
    ax.step(sx, sy, where='post', color=C['model'], lw=1, zorder=2)
    ax.scatter(*xy(off), s=14, facecolors='none', edgecolors=C['neutral'], marker='s', linewidths=0.8, zorder=3)
    ax.scatter(*xy(front), s=14, color=C['model'], marker='o', zorder=4)
    if err:
        ax.vlines(*xy(front)[:1], [float(r['node_lo']) for r in front], [float(r['node_hi']) for r in front],
                  color=C['model'], lw=0.6, zorder=1)
    for r in scored:
        if r['name'] in LABELS:
            ax.annotate(LABELS[r['name']], (int(r['bytes']), float(r[key])), textcoords='offset points',
                        xytext=LABELS[r['name']] and OFFS[r['name']], ha='center', fontsize=6.5)
    ax.axvline(int(ms['bytes']), color=C['string'], ls=':', lw=1)
    ax.set_xscale('log')
    ax.set_xlim(7e4, 1.2e7)
    ax.set_ylim(*ylim)
    ax.set_xlabel('File bytes (BFW1)')
    ax.set_ylabel(ylabel)
    ax.set_title(title, fontsize=9)


panel(axes[0], 'ho_auc', 'Held-out AUC', 'AUC', (0.88, 0.965))
panel(axes[1], 'node_acc', 'Node pairs', '% [95% interval]', (93, 99), err=True)
ax = axes[2]
for r in scored:
    on = r['pareto'] == 'yes'
    ax.scatter(int(r['bytes']), int(r['rd_leaked']), s=14, marker='o' if on else 's', zorder=3,
               facecolors=C['model'] if on else 'none', edgecolors=C['model'] if on else C['neutral'], linewidths=0.8)
ax.axvline(int(ms['bytes']), color=C['string'], ls=':', lw=1)
ax.text(int(ms['bytes']) * 0.85, 2.7, 'D1 .ms\n7,439,536 B', ha='right', fontsize=6.3, color=C['string'])
ax.set_xscale('log')
ax.set_xlim(7e4, 1.2e7)
ax.set_ylim(-0.3, 3.3)
ax.set_yticks([0, 1, 2, 3])
ax.set_xlabel('File bytes (BFW1)')
ax.set_ylabel('Values leaked, of 63')
ax.set_title('Realdev leaks', fontsize=9)
style.save(fig, 'sizefront')

"""Figure 12: what the unfactorized detector costs inside the accessibility extension, on the emulator."""
import csv
from pathlib import Path

import style

style.apply()
import matplotlib.pyplot as plt

rows = list(csv.DictReader(open(Path(__file__).resolve().parents[1] / 'data' / 'phone.csv')))
P = {k: [r for r in rows if r['panel'] == k] for k in ('screen', 'memory', 'file')}
C = style.C
fig, (a, b, c) = plt.subplots(1, 3, figsize=(style.W2, 2.5), gridspec_kw={'width_ratios': [1.3, 1, 1]})

x = [int(r['label']) for r in P['screen']]
lo = [float(r['low']) for r in P['screen']]
hi = [float(r['high']) for r in P['screen']]
mid = [(l + h) / 2 for l, h in zip(lo, hi)]
a.errorbar(x, mid, yerr=[[m - l for m, l in zip(mid, lo)], [h - m for m, h in zip(mid, hi)]], color=C['model'],
           marker='o', capsize=2)
for xi, m, l, h in zip(x, mid, lo, hi):
    a.annotate(f'{l:g}' if l == h else f'{l:g}-{h:g}', (xi, m), textcoords='offset points', xytext=(-4, 5), ha='right', fontsize=7)
a.set_xticks(x)
a.set_xlabel('Candidates on the screen')
a.set_ylabel('ms per screen')
a.set_ylim(0, 550)
a.set_xlim(8, 52)
a.set_title('Time (emulator)', fontsize=9)


def bars(ax, rs, color, title, ylim, ylabel):
    labels = [r['label'] for r in rs]
    vals = [float(r['low']) for r in rs]
    ax.bar(range(len(vals)), vals, color=color, width=0.6, hatch='//' if color == C['string'] else None)
    for i, v in enumerate(vals):
        ax.text(i, v + ylim * 0.02, f'{v:.1f}' if v > 10 else f'{v:.2f}', ha='center', fontsize=7)
    ax.set_xticks(range(len(vals)))
    ax.set_xticklabels([l.replace(' ', '\n') for l in labels], fontsize=7)
    ax.set_ylim(0, ylim)
    ax.set_ylabel(ylabel)
    ax.set_title(title, fontsize=9)


bars(b, P['memory'], C['ours'], 'Memory (emulator)', 100, 'MB, process PSS')
bars(c, P['file'], C['model'], 'Model file', 9, 'MB')
c.set_xlim(-0.6, 1.9)
c.add_patch(plt.Rectangle((0.7, 0), 0.7, 9, fc='none', ec=C['ours'], ls='--', lw=1.1))
c.text(1.05, 4.5, 'E6:\nnot yet\nmeasured', ha='center', fontsize=6, color=C['ours'])
style.save(fig, 'phone')

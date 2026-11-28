"""Figure 2: the agent sees only placeholders; House Rules reads the screen and types real values only where they belong."""
import csv
import re
from pathlib import Path

import style
from _diagram import arrow, box, canvas

style.apply()
import matplotlib.pyplot as plt

rows = list(csv.DictReader(open(Path(__file__).resolve().parents[1] / 'data' / 'system.csv')))
T = {r['key']: re.sub(r'<(\w+?)_(\d)>', r'$\\langle$\1$\\_$\2$\\rangle$', r['text'].replace('\\n', '\n')) for r in rows}
C = style.C
W, H = style.W2, 3.3
fig = plt.figure(figsize=(W, H), constrained_layout=False)
ax = canvas(fig, W, H)

# House Rules frame, then what is inside it
box(ax, 1.3, 0.15, 3.55, 3.0, '', color=C['ours'], fill='#f2faf7', lw=1.4)
ax.text(3.075, 2.95, T['layer'], ha='center', va='center', fontsize=8.5, color=C['ours'])

box(ax, 0.05, 1.95, 1.05, 0.75, T['screen'], color=C['neutral'], fs=7)
box(ax, 1.45, 2.3, 1.3, 0.38, T['floor'], color=C['floor'], fs=7)
box(ax, 1.45, 1.8, 1.3, 0.38, T['model'], color=C['model'], fs=7, ls='--')
box(ax, 3.05, 1.85, 1.65, 0.85, T['masked'], color=C['ours'], fs=7)

box(ax, 5.1, 1.85, 1.15, 0.85, T['cloud'], color=C['bad'], fs=7)
box(ax, 5.1, 0.75, 1.15, 0.7, T['action'], color=C['bad'], fs=7, ls='--')

box(ax, 3.05, 0.75, 1.65, 0.7, T['sink'], color=C['ours'], fs=7)
box(ax, 1.45, 0.3, 1.35, 0.42, T['vault'], color=C['ours'], fs=7, ls='--')
box(ax, 0.05, 0.75, 1.05, 0.7, T['field'], color=C['good'], fs=7)
box(ax, 3.05, 0.22, 1.65, 0.38, T['refused'], color=C['bad'], fs=7, ls='--')

arrow(ax, (1.1, 2.4), (1.45, 2.49))
arrow(ax, (1.1, 2.25), (1.45, 2.0))
arrow(ax, (2.75, 2.49), (3.05, 2.4), color=C['floor'])
arrow(ax, (2.75, 1.99), (3.05, 2.15), color=C['model'])
arrow(ax, (4.7, 2.27), (5.1, 2.27))
ax.text(4.9, 2.37, T['l_masked'], fontsize=6.5, ha='center')
arrow(ax, (5.67, 1.85), (5.67, 1.45), color=C['bad'], ls='--')
arrow(ax, (5.1, 1.1), (4.7, 1.1), color=C['bad'], ls='--')
arrow(ax, (3.05, 1.1), (1.1, 1.1), color=C['good'])
ax.text(2.1, 1.2, T['l_type'], fontsize=6.5, ha='center', color=C['good'])
arrow(ax, (2.1, 0.72), (2.1, 1.07), color=C['ours'], ls='--')
arrow(ax, (3.88, 0.75), (3.88, 0.6), color=C['bad'], ls='--')
ax.text(0.05, 0.06, T['note'], fontsize=6.3, color=C['neutral'], va='center')
style.save(fig, 'system')

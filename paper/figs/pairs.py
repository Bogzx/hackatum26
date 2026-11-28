"""Figure 3: the same word on two screens, private on one and harmless on the other; a string-only score cannot tell them apart."""
import csv
from pathlib import Path

import style
from _diagram import arrow, box, canvas, rect

style.apply()
import matplotlib.pyplot as plt

rows = list(csv.DictReader(open(Path(__file__).resolve().parents[1] / 'data' / 'pairs.csv')))
C = style.C
W, H = style.W2, 3.0
fig = plt.figure(figsize=(W, H), constrained_layout=False)
ax = canvas(fig, W, H)


def phone(x, screen, head, verdict, color, ls):
    box(ax, x, 0.85, 1.75, 1.95, '', color='#555555', lw=1.2)
    ax.text(x + 0.875, 2.65, head, ha='center', va='center', fontsize=7, color='#555555')
    y = 2.3
    for r in (r for r in rows if r['screen'] == screen):
        hit = r['role'] == 'target'
        if r['role'] == 'title':
            ax.text(x + 0.875, y + 0.1, r['text'], ha='center', va='center', fontsize=7.5)
        else:
            ax.text(x + 0.15, y + 0.1, r['text'], ha='left', va='center', fontsize=7)
        if hit:
            rect(ax, x + 0.1, y - 0.04, 1.55, 0.28, color=color, ls=ls, lw=1.1)
        y -= 0.33
    ax.text(x + 0.875, 1.05, verdict, ha='center', va='center', fontsize=7.5, color=color)


phone(0.15, 'bank', 'Bank app (schematic)', 'private: who you paid', C['bad'], '-')
phone(2.15, 'shop', 'Shop app (schematic)', 'harmless: the shop itself', C['good'], '--')

ax.text(2.0, 0.4, 'Same word, same string: a score f(w) of the word alone is equal on both.', ha='center',
        fontsize=7.3, va='center')
box(ax, 4.3, 1.25, 1.85, 1.45, '', color=C['model'], fill='#f3f8fc')
ax.text(5.225, 2.5, 'What the model adds', ha='center', fontsize=7.5, color=C['model'])
ax.text(5.225, 2.0, r'$\mathrm{logit}\,p(w,c^{+})-\mathrm{logit}\,p(w,c^{-})$', ha='center', fontsize=7.3)
ax.text(5.225, 1.7, r'$=\ g(c^{+})-g(c^{-})$', ha='center', fontsize=7.8)
ax.text(5.225, 1.4, 'the word cancels; only context decides', ha='center', fontsize=6.5, color=C['neutral'])
arrow(ax, (3.95, 2.1), (4.3, 2.1), color=C['model'])
for xs, ys in (([1.025, 1.025], [0.85, 0.7]), ([1.025, 3.95], [0.7, 0.7]), ([3.025, 3.025], [0.85, 0.7]), ([3.95, 3.95], [0.7, 2.1])):
    ax.plot(xs, ys, color=C['model'], lw=1, ls='-')
box(ax, 4.3, 0.2, 1.85, 0.7, 'String-only f(w):\npair accuracy exactly 1/2', color=C['string'], fs=7.3)
arrow(ax, (3.9, 1.5), (4.3, 0.6), color=C['string'], ls='--')
style.save(fig, 'pairs')

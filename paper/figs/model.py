"""Figure 4: the factorized model adds a word lookup to a context score, summed in log-odds."""
import csv
from pathlib import Path

import style
from _diagram import arrow, box, canvas, rect

style.apply()
import matplotlib.pyplot as plt

rows = {r['key']: r for r in csv.DictReader(open(Path(__file__).resolve().parents[1] / 'data' / 'model.csv'))}
C = style.C
W, H = style.W2, 3.4
fig = plt.figure(figsize=(W, H), constrained_layout=False)
ax = canvas(fig, W, H)

# input token row: candidate token blanked
ax.text(0.05, 3.25, 'Input: 64 hashed ids per node', fontsize=7.5, va='center')
toks = ['[CLS]', 's:shape', 'g:title', 'c:market', 'l:label', 'n:near']
x = 0.05
for i, t in enumerate(toks):
    blank = t == 'c:market'
    box(ax, x, 2.85, 0.62, 0.3, t, color=C['bad'] if blank else C['neutral'], fs=5.8, ls='--' if blank else '-',
        fill='#fbeee6' if blank else '#ffffff')
    if blank:
        ax.plot([x + 0.05, x + 0.57], [2.9, 3.1], color=C['bad'], lw=1)
    x += 0.68
ax.text(0.05, 2.7, "candidate's identity blanked:\ng sees its shape, not the word", fontsize=6.3, color=C['bad'], va='center')

# g path
box(ax, 0.05, 1.45, 1.8, 0.65, r'$g_\theta(c)$: transformer, 2 layers,' + '\nwidth 64, 4 heads; word identity blanked', color=C['model'], fs=7)
arrow(ax, (0.95, 2.62), (0.95, 2.1), color=C['model'])
# pi path
box(ax, 2.2, 2.4, 1.15, 0.3, r'word $w$ = market', color=C['string'], fs=6.8)
arrow(ax, (2.4, 2.85), (2.55, 2.7), color=C['string'], ls='--')
box(ax, 2.2, 1.45, 1.15, 0.65, r'$\pi(w)$' + '\nlookup table\n(unknown word: 0)', color=C['string'], fs=6.8)
arrow(ax, (2.775, 2.4), (2.775, 2.1), color=C['string'])
# sum
box(ax, 2.0, 0.35, 1.8, 0.6, r'$\mathrm{logit}\,p=\beta\,\pi(w)+g_\theta(c)$', color=C['ours'], fs=7.5)
arrow(ax, (0.95, 1.45), (2.1, 0.95), color=C['model'])
arrow(ax, (2.775, 1.45), (2.775, 0.95), color=C['string'], ls='--')
ax.text(0.05, 0.15, 'Summed in log-odds: the word itself enters through the lookup; g sees its shape.', fontsize=6.3, color=C['neutral'], va='center')

# size panel
ax.text(4.5, 3.2, 'File size (MB)', fontsize=7.5, va='center')
mx = 1.3 / float(rows['size_unfact']['value'])
ax.add_patch(plt.Rectangle((4.5, 2.45), float(rows['size_unfact']['value']) * mx, 0.3, fc=C['model'], ec=C['model'], lw=0.8))
ax.text(4.5 + 1.3 + 0.05, 2.6, '7.44', fontsize=7, va='center')
ax.text(4.5, 2.9, rows['size_unfact']['text'], fontsize=6.5, va='center')
ax.add_patch(plt.Rectangle((4.5, 1.65), float(rows['size_target']['value']) * mx, 0.3, fc='none', ec=C['ours'], lw=1.1, ls='--'))
ax.text(4.5 + 0.26 * mx + 0.05, 1.8, r'$\leq$ 0.26', fontsize=7, va='center')
ax.text(4.5, 2.1, rows['size_target']['text'], fontsize=6.5, va='center')
ax.text(4.5, 1.2, 'Factorized-model results are not yet\nmeasured; the hollow bar is the design\ntarget, not a result.', fontsize=6.3,
        color=C['neutral'], va='center')
style.save(fig, 'model')

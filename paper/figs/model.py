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

# size panel: file bytes on a log axis, dots (not bars) because a bar on a log axis misreads
ins = fig.add_axes([4.75 / W, 0.55 / H, 1.45 / W, 1.9 / H])
ins.set_xscale('log')
ins.set_xlim(0.1, 12)
ins.set_ylim(-0.3, 2.9)
ins.set_yticks([])
ins.spines['left'].set_visible(False)
ins.set_xticks([0.1, 1, 10])
ins.set_xticklabels(['0.1', '1', '10'], fontsize=7)
ins.set_xlabel('MB, log scale', fontsize=7)
ins.axvline(float(rows['size_target']['value']), color=C['ours'], ls='--', lw=1.1)
ins.text(0.26 * 0.93, 2.85, r'target $\leq$ 0.26,' + '\nnot met', fontsize=6.3, color=C['ours'], ha='right', va='top')
LAB = {'size_unfact': 'Unfactorized .ms', 'size_e6': 'E6 g.ms, network only'}
for y, key, color in ((1.5, 'size_unfact', C['model']), (0.4, 'size_e6', C['model'])):
    v = float(rows[key]['value'])
    ins.plot([v], [y], 'o', color=color, ms=5)
    ins.text(v, y + 0.25, LAB[key] + f'\n{v:g} MB', fontsize=6.3, ha='right' if key == 'size_unfact' else 'center', va='bottom')
ax.text(4.5, 3.2, 'File size, measured .ms files', fontsize=7.5, va='center')
ax.text(4.5, 0.15, 'No accuracy is shown for E6 yet.', fontsize=6.3, color=C['neutral'], va='center')
style.save(fig, 'model')

#!/usr/bin/env python3
"""Figure 6: realdev leakage and harmless masking across named rule commits.
Run: python paper/figs/leaks.py. Reads only paper/data/leaks.csv; regenerate with make_leaks.py.
"""
import csv
from pathlib import Path

import style

style.apply()
import matplotlib.pyplot as plt
from matplotlib.patches import Patch
from matplotlib.ticker import MaxNLocator

DATA = Path(__file__).resolve().parents[1] / 'data' / 'leaks.csv'


def main():
    with DATA.open(newline='') as f:
        rows = list(csv.DictReader(f))
    commits = list(dict.fromkeys(r['commit'] for r in rows))
    stages = {c: next(r for r in rows if r['commit'] == c) for c in commits}
    if len({r['dataset_sha256'] for r in rows}) != 1:
        raise ValueError('the comparison requires identical development data')
    kinds = [('NAME', 'Names', style.C['model'], ''),
             ('SENSITIVE', 'Sensitive phrase', style.C['bad'], '...'),
             ('DATE', 'Clock-bearing DATE spans', '#ffffff', '////')]
    unshown = [r for r in rows if r['kind'] not in {k[0] for k in kinds} and int(r['leaked']) > 0]
    if unshown:
        raise ValueError('new leaking types must be represented, not silently dropped')
    fig, axes = plt.subplots(1, 2, figsize=(style.W2, 3.35), gridspec_kw={'width_ratios': [1.2, 1]})
    labels = [stages[c]['stage'] + '\n' + c[:7] for c in commits]
    left = [0] * len(commits)
    for kind, label, color, hatch in kinds:
        counts = [sum(int(r['leaked']) for r in rows if r['commit'] == c and r['kind'] == kind) for c in commits]
        axes[0].barh(range(len(commits)), counts, left=left, height=.56, label=label,
                     color=color, edgecolor='#444444', hatch=hatch)
        if counts[-1]:
            axes[0].text(left[-1] + counts[-1]/2, len(commits)-1, str(counts[-1]),
                         ha='center', va='center', fontsize=7, color='white' if kind == 'NAME' else '#111111')
        left = [a+b for a, b in zip(left, counts)]
    for y, count in enumerate(left):
        axes[0].text(count+.5, y, str(count), va='center', fontsize=9)
    axes[0].set_yticks(range(len(commits)), labels)
    axes[0].set_xlim(0, max(left)*1.18)
    axes[0].set_xlabel('Visible gold-labelled values')
    axes[0].set_title('(a) Leak anatomy', loc='left')
    hidden = [int(stages[c]['harmless_hidden']) for c in commits]
    axes[1].barh(range(len(commits)), hidden, height=.56, color=style.C['neutral'], edgecolor='#444444')
    for y, count in enumerate(hidden):
        axes[1].text(count+1, y, str(count), va='center', fontsize=9)
    axes[1].set_yticks(range(len(commits)), [''] * len(commits))
    axes[1].set_xlim(0, max(hidden)*1.18)
    axes[1].set_xlabel('Harmless words hidden')
    axes[1].set_title('(b) UI masking cost', loc='left')
    for ax in axes:
        ax.invert_yaxis()
        ax.xaxis.set_major_locator(MaxNLocator(integer=True, nbins=4))
        ax.grid(axis='x')
        ax.tick_params(axis='y', length=0)
    handles = [Patch(facecolor=c, edgecolor='#444444', hatch=h, label=l) for _, l, c, h in kinds]
    fig.legend(handles=handles, loc='outside lower center', ncol=1, bbox_to_anchor=(.54, .025))
    fig.text(.5, .01, 'Realdev only; unchanged gold labels. Clock visibility is a policy change.', ha='center', fontsize=7.3)
    fig.get_layout_engine().set(rect=(0, .24, 1, .76))
    style.save(fig, 'leaks')
    return fig


if __name__ == '__main__':
    main()

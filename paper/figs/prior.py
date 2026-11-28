"""Figure 7: the word prior pi(w) for names and for other words, with examples from the table.

Reads paper/data/prior.csv (written by paper/data/make_prior.py from the v1 prior table); writes figs/out/prior.svg.
"""

import csv
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

import style

DATA = Path(__file__).resolve().parents[1] / 'data' / 'prior.csv'


def load():
    bins = {'name': [], 'other': []}
    words, meta = [], {}
    with open(DATA, encoding='utf-8') as fh:
        for row in csv.DictReader(fh):
            if row['kind'] == 'bin':
                bins[row['key']].append((float(row['a']), float(row['b']), int(row['c'])))
            elif row['kind'] == 'word':
                words.append((row['key'], float(row['a'])))
            else:
                meta[row['key']] = row['a']
    return bins, words, meta


def main() -> None:
    style.apply()
    bins, words, meta = load()
    fig, ax = plt.subplots(figsize=(style.W2, 2.7))
    looks = {
        'other': dict(color=style.C['neutral'], hatch=None, alpha=0.35, label='other words'),
        'name': dict(color=style.C['model'], hatch='////', alpha=0.25, label='names: 100 or more\npeople on Wikidata'),
    }
    top = 0.0
    for g in ('other', 'name'):
        lo = np.array([b[0] for b in bins[g]])
        hi = np.array([b[1] for b in bins[g]])
        n = np.array([b[2] for b in bins[g]], dtype=float)
        share = n / n.sum() / (hi - lo)
        top = max(top, share.max())
        lk = looks[g]
        edges = np.append(lo, hi[-1])
        ax.stairs(share, edges, fill=True, color=lk['color'], alpha=lk['alpha'], hatch=lk['hatch'], linewidth=0)
        ax.stairs(share, edges, color=lk['color'], linewidth=1.1,
                  label=f"{lk['label']} ({int(n.sum()):,})")
    ax.axvline(0, color=style.C['floor'], linewidth=0.7, linestyle=(0, (3, 2)))
    ax.text(0.12, top * 0.78, 'a word not in\nthe table: 0', fontsize=7, va='top', ha='left')
    # Examples: a tick on the axis and the word above, in three staggered rows.
    y0 = top * 1.14
    for i, (w, v) in enumerate(sorted(words, key=lambda x: x[1])):
        y = y0 + (i % 3) * top * 0.12
        ax.plot([v, v], [0, y - top * 0.03], color='#bbbbbb', linewidth=0.4, linestyle='-', zorder=0)
        ax.plot([v], [y - top * 0.03], marker='v', color=style.C['floor'], markersize=3)
        ax.text(v, y, w.capitalize() if w != 'the' else 'the', fontsize=7.5, ha='center', va='bottom',
                style='italic')
    ax.set_xlim(-13, 5)
    ax.set_ylim(0, top * 1.55)
    ax.set_xlabel(r'$\pi(w) = \ln\,(p_{\mathrm{name}}(w) + \epsilon) - \ln\,(p_{\mathrm{word}}(w) + \epsilon)$')
    ax.set_ylabel('share of words per unit')
    ax.set_yticks([])
    ax.spines['left'].set_visible(False)
    ax.legend(loc='center left', bbox_to_anchor=(0.0, 0.47), frameon=True, facecolor='white', edgecolor='none',
              framealpha=1.0)
    ax.set_title(f"The word prior of the {int(meta['words']):,} words on the common-word list", loc='left',
                 fontsize=9)
    style.save(fig, 'prior')


if __name__ == '__main__':
    main()

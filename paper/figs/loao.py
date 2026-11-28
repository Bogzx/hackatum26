#!/usr/bin/env python3
"""Figure 9: E2 variety at equal data, and synthetic leave-one-app-out AUC.

Reads only paper/data/loao.csv. After more seeds land, run:
  python3 paper/data/make_loao.py && paper/build.sh
Means/ranges and available-seed annotations follow the regenerated rows.
The app panel covers both fold sets in loao.json and loao2.json.
Permission dialogs and Notes share one held-out fold.
"""
import csv
from pathlib import Path

import style

style.apply()
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D

DATA = Path(__file__).resolve().parents[1] / 'data' / 'loao.csv'


def seed_label(rows):
    ns = {int(r['seeds']) for r in rows}
    return str(min(ns)) if len(ns) == 1 else f'{min(ns)}-{max(ns)}'


def main():
    with DATA.open(newline='') as stream:
        rows = list(csv.DictReader(stream))
    for row in rows:
        for key in ('mean', 'low', 'high'):
            row[key] = float(row[key])
        if not 0 <= row['low'] <= row['mean'] <= row['high'] <= 1:
            raise ValueError('AUC summary is invalid')
    e2 = [r for r in rows if r['panel'] == 'e2']
    loao = [r for r in rows if r['panel'] == 'loao']
    apps = list(dict.fromkeys(r['category'] for r in loao))
    if not e2 or not apps:
        raise ValueError('both measured panels are required')
    families = sorted({int(r['category']) for r in e2 if not r['category'].endswith('g')})
    grammar = sorted({r['category'] for r in e2 if r['category'].endswith('g')}, key=lambda k: int(k[:-1]))
    # Reserve a separate condition slot beyond the logarithmic family-count axis.
    gap = .85
    grammar_x = {k: max(families) * 2 ** (gap * (i + 1)) for i, k in enumerate(grammar)}
    fig = plt.figure(figsize=(style.W2, 3.1 + max(0, len(apps) - 4) * .25))
    grid = fig.add_gridspec(2, 2, width_ratios=[2.1, 1], height_ratios=[1, .14])
    left, right = fig.add_subplot(grid[0, 0]), fig.add_subplot(grid[0, 1])
    footer = fig.add_subplot(grid[1, :])
    footer.set_axis_off()
    left.set_xscale('log', base=2)
    handles = []
    for model, color, marker, line, label in [
        ('D1', style.C['model'], 'o', '-', 'D1: structure on'),
        ('A1', style.C['string'], 's', '--', 'A1: structure off'),
    ]:
        observed = [r for r in e2 if r['model'] == model]
        regular = sorted([r for r in observed if not r['category'].endswith('g')], key=lambda r: int(r['category']))
        xs = [int(r['category']) for r in regular]
        left.fill_between(xs, [r['low'] for r in regular], [r['high'] for r in regular],
                          facecolor=color, alpha=.12, hatch='///' if model == 'A1' else None, edgecolor=color)
        left.plot(xs, [r['mean'] for r in regular], marker=marker, color=color, linestyle=line)
        # Grammar is a separate condition, not another point on the family-count curve.
        for row in observed:
            if row['category'] not in grammar_x:
                continue
            x = grammar_x[row['category']] * 2 ** (-.07 if model == 'D1' else .07)
            left.errorbar(x, row['mean'], yerr=[[row['mean'] - row['low']], [row['high'] - row['mean']]],
                          fmt=marker, color=color, markerfacecolor='white', capsize=3)
        handles.append(Line2D([], [], color=color, marker=marker, linestyle=line, label=label))
    ticks = families + list(grammar_x.values())
    labels = [str(k) for k in families] + [k[:-1] + '+\ngrammar' for k in grammar]
    left.set_xticks(ticks, labels)
    left.set_xlim(min(families) / 2 ** .18, max(ticks) * 2 ** .26)
    left.minorticks_off()
    if grammar:
        left.axvline(max(families) * 2 ** (gap / 2), color=style.C['neutral'], linestyle=':', linewidth=.8)
    left.set_ylim(max(0, min(r['low'] for r in e2) - .04), 1.01)
    left.set_ylabel('Held-out-family AUC')
    left.set_xlabel('Training families, k (log$_2$ scale)')
    left.set_title('(a) Variety at equal training data', loc='left', fontsize=9)
    left.grid(axis='y')
    if grammar:
        handles.append(Line2D([], [], color=style.C['neutral'], marker='o',
                              markerfacecolor='white', linestyle='', label='With grammar family'))
    left.legend(handles=handles, loc='lower center', fontsize=8)

    for mode, marker, offset in [('seen', 'o', -.12), ('unseen', 's', .12)]:
        for row in [r for r in loao if r['model'] == mode]:
            y = apps.index(row['category']) + offset
            # One seed has no observed range; draw its point without an interval.
            err = [[row['mean'] - row['low']], [row['high'] - row['mean']]] if int(row['seeds']) > 1 else None
            right.errorbar(row['mean'], y, xerr=err, fmt=marker, color=style.C['floor'],
                           markerfacecolor=style.C['floor'] if mode == 'seen' else 'white', capsize=3)
    right.set_yticks(range(len(apps)), [app.replace(' + ', '\n+ ') for app in apps])
    right.invert_yaxis()
    right.set_ylim(len(apps) - .4, -.6)
    right.set_xlim(max(0, min(r['low'] for r in loao) - .004), 1.002)
    right.set_xlabel('Synthetic app AUC')
    right.set_title('(b) D1: app transfer\n(synthetic screens)', loc='left', fontsize=9)
    right.grid(axis='x')
    right.legend(handles=[Line2D([], [], marker=m, color=style.C['floor'], linestyle='',
                                 markerfacecolor=style.C['floor'] if mode == 'seen' else 'white', label=mode.capitalize())
                          for mode, m in [('seen', 'o'), ('unseen', 's')]],
                 loc='lower center', bbox_to_anchor=(.5, - .37), ncol=2, fontsize=8, handletextpad=.3, columnspacing=.7)
    seen = [r for r in loao if r['model'] == 'seen']
    unseen = [r for r in loao if r['model'] == 'unseen']
    footer.text(.5, .75, 'Mean and observed seed min/max; bands are not confidence intervals.', ha='center', fontsize=8)
    footer.text(.5, .12, f'E2: {seed_label(e2)} seeds per point. LOAO: seen {seed_label(seen)}, unseen {seed_label(unseen)}.',
             ha='center', fontsize=8)
    fig.get_layout_engine().set(w_pad=.08, h_pad=.02, wspace=.08, hspace=.02)
    style.save(fig, 'loao')
    return fig


if __name__ == '__main__':
    main()

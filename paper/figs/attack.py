#!/usr/bin/env python3
"""Figure 11: values given back by the local E8 attacker, with the masking cost.
Run: python3 paper/figs/attack.py. Reads only paper/data/attack.csv.
Regenerate data with python3 paper/data/make_attack.py; no model invocation.
"""
import csv
from pathlib import Path

import style

style.apply()
import matplotlib.pyplot as plt
from matplotlib.ticker import MaxNLocator

DATA = Path(__file__).resolve().parents[1] / 'data' / 'attack.csv'


def main():
    with DATA.open(newline='', encoding='utf-8') as stream:
        rows = list(csv.DictReader(stream))
    if not rows or len({(r['total_values'], r['harmless_total'], r['core_commit']) for r in rows}) != 1:
        raise ValueError('figure needs one cohort and one historical floor')
    positions, separators = [], []
    y, previous = 0, rows[0]['group']
    for row in rows:
        if row['group'] != previous:
            separators.append(y - .15)
            y += .65
        positions.append(y)
        y += 1
        previous = row['group']
    fig, axes = plt.subplots(1, 2, figsize=(style.W2, 4.85), sharey=True,
                             gridspec_kw={'width_ratios': [1.25, 1]})
    panels = [('recovered', 'total_values', '(a) Values given back', 'Private values'),
              ('harmless_hidden', 'harmless_total', '(b) Masking cost', 'Harmless words hidden')]
    for ax, (column, denominator, title, xlabel) in zip(axes, panels):
        values = [int(r[column]) for r in rows]
        pad = max(values) * .025
        for row, pos, value in zip(rows, positions, values):
            if row['system'] == 'floor':
                color, hatch = style.C['floor'], ''
            elif row['system'] == 'floor+r1':
                color, hatch = style.C['ours'], '...'
            elif row['group'] == 'reference':
                color, hatch = style.C['neutral'], ''
            else:
                color, hatch = style.C['model'], '////'
            ax.barh(pos, value, height=.65, color=color, hatch=hatch, edgecolor='#333333', linewidth=.5)
            if value == 0:
                ax.plot(0, pos, marker='o', markerfacecolor='white', markeredgecolor=color,
                        markersize=3.5, clip_on=False)
            ax.text(value + pad, pos, str(value), va='center', fontsize=8)
        ax.set_xlim(0, max(values) * 1.16)
        ax.set_xlabel(f'{xlabel}\n(of {rows[0][denominator]}; lower is better)', fontsize=8)
        ax.set_title(title, loc='left', fontsize=9)
        ax.xaxis.set_major_locator(MaxNLocator(integer=True, nbins=4))
        ax.grid(axis='x')
        ax.tick_params(axis='y', length=0)
        ax.spines['left'].set_visible(False)
        for pos in separators:
            ax.axhline(pos, color='#bbbbbb', linewidth=.5)
    axes[0].set_yticks(positions, [r['label'] for r in rows], fontsize=8)
    axes[0].invert_yaxis()
    axes[1].tick_params(labelleft=False)
    r1 = next(r for r in rows if r['system'] == 'floor+r1')
    detector_thresholds = {r['threshold'] for r in rows if r['group'] == 'detector'}
    if len(detector_thresholds) != 1:
        raise ValueError('detector operating points differ; revise the figure annotation')
    threshold = next(iter(detector_thresholds))
    fig.text(.5, .081, f"{rows[0]['attacker']} attacker: top-3 exact recovery, including readable values.",
             ha='center', fontsize=8)
    fig.text(.5, .049, f"Detectors alone: t = {threshold}; floor + R1: t = {float(r1['threshold']):.4f}.",
             ha='center', fontsize=8)
    fig.text(.5, .018, f"Realdev, one run; historical floor {rows[0]['core_commit']}. Synthetic values.",
             ha='center', fontsize=8)
    fig.get_layout_engine().set(rect=(0, .12, 1, .88))
    style.save(fig, 'attack')
    return fig


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Figure 13: computed restore decisions; data regeneration is make_sink.py.
Run: python paper/figs/sink.py. Reads only paper/data/sink.csv.
"""
import csv
from pathlib import Path

import style

style.apply()
import matplotlib.pyplot as plt
from matplotlib.patches import Patch, Rectangle

DATA = Path(__file__).resolve().parents[1] / 'data' / 'sink.csv'


def main():
    with DATA.open(newline='') as f:
        rows = list(csv.DictReader(f))
    values = list(dict.fromkeys(r['value_kind'] for r in rows))
    fields = list(dict.fromkeys(r['field_kind'] for r in rows))
    cells = {(r['value_kind'], r['field_kind']): r['verdict'] for r in rows}
    if len(cells) != len(values) * len(fields) or len({r['commit'] for r in rows}) != 1:
        raise ValueError('expected a complete matrix at one source commit')
    colors = {'allow': style.C['good'], 'ask': style.C['string'], 'refuse': '#eeeeee'}
    marks = {'allow': 'A', 'ask': '?', 'refuse': '-'}
    fig, ax = plt.subplots(figsize=(style.W2, 4.45))
    for y, value in enumerate(values):
        for x, field in enumerate(fields):
            verdict = cells[value, field]
            ax.add_patch(Rectangle((x-.5, y-.5), 1, 1, facecolor=colors[verdict], edgecolor='white', linewidth=1))
            ax.text(x, y, marks[verdict], ha='center', va='center', fontsize=9,
                    color='white' if verdict == 'allow' else '#333333')
    ax.set(xlim=(-.5, len(fields)-.5), ylim=(len(values)-.5, -.5))
    ax.set_xticks(range(len(fields)), ['IBAN' if f == 'iban' else f.capitalize() for f in fields], rotation=40, ha='right')
    ax.set_yticks(range(len(values)), ['DETAIL*' if v == 'DETAIL' else v for v in values])
    ax.tick_params(length=0)
    ax.set_xlabel('Destination field kind')
    ax.set_ylabel('Value kind')
    ax.set_title('Type compatibility is checked before consent', loc='left', pad=12)
    for spine in ax.spines.values():
        spine.set_visible(False)
    legend = [Patch(facecolor=colors[k], edgecolor='#999999', label=label) for k, label in [
        ('allow', 'A  Allow'), ('ask', '?  Ask owner'), ('refuse', '-  Refuse')]]
    fig.legend(handles=legend, loc='outside lower center', ncol=3, bbox_to_anchor=(.5, .045))
    fig.text(.5, .012, 'Fresh destination app; ordinary screen origin.  *Owner detail: matching label.',
             ha='center', fontsize=7.3)
    # Reserve an explicit footnote band instead of squeezing the categorical labels into the legend.
    fig.get_layout_engine().set(rect=(0, .12, 1, .88))
    style.save(fig, 'sink')
    return fig


if __name__ == '__main__':
    main()

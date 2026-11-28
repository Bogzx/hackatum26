"""All 24 floor-plus-detector trade-offs on realdev, pinned to E1's masker."""
import csv
from pathlib import Path

import style
style.apply()
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
from matplotlib.ticker import NullFormatter

# Manual small-multiple layout, including on the second SVG/PDF save.
plt.rcParams['figure.constrained_layout.use'] = False

DATA = Path(__file__).resolve().parents[1] / 'data/overmask.csv'
rows = list(csv.DictReader(line for line in DATA.read_text().splitlines() if not line.startswith('#')))
floor = next(r for r in rows if r['system'] == 'floor')
budget, leaks = int(floor['harmless_hidden']), int(floor['leaked'])
names = {
    'llm-judge': 'Qwen3-8B judge', 'newmean-nano': 'newmean nano',
    'newmean-large': 'newmean large', 'gliner2': 'GLiNER2', 'gliner-large': 'GLiNER large',
    'gliner-edge': 'GLiNER edge', 'distilbert-ner': 'DistilBERT', 'presidio': 'Presidio',
    'privacyguard': 'PrivacyGuard', 'spacy-trf': 'spaCy transformer',
}
contexts = {'screen': ('-', 'o', style.C['model']), 'span': ('--', 's', style.C['string']),
            'label': (':', '^', style.C['ours'])}
fig, axes = plt.subplots(2, 5, figsize=(style.W2, 3.5), sharex=True, sharey=True,
                         layout='none')
fig.subplots_adjust(left=.075, right=.985, bottom=.15, top=.77, wspace=.18, hspace=.42)
for ax, (name, label) in zip(axes.flat, names.items()):
    ax.set_title(label, fontsize=8)
    ax.set_xscale('log')
    ax.set_xlim(78, 550)
    ax.set_ylim(-.15, leaks + .35)
    ax.set_yticks(range(leaks + 1))
    ax.set_xticks([budget, 160, 320], [str(budget), '160', '320'])
    ax.xaxis.set_minor_formatter(NullFormatter())
    ax.tick_params(labelsize=7)
    ax.grid(axis='y')
    ax.axvline(budget, color=style.C['floor'], linestyle=':', linewidth=.7)
    ax.plot(budget, leaks, 'D', color=style.C['floor'], markersize=3, zorder=4)
    for context, (dash, marker, colour) in contexts.items():
        curve = [r for r in rows if r['system'] == f'{name}-{context}']
        if not curve:
            continue
        # Straight segments join attained thresholds; they do not imply interpolated operating points.
        ax.plot([int(r['harmless_hidden']) for r in curve], [int(r['leaked']) for r in curve],
                color=colour, linestyle=dash, linewidth=.9, marker=marker, markersize=1.8)
        point = next(r for r in curve if r['matched'] == '1')
        ax.plot(int(point['harmless_hidden']), int(point['leaked']), marker=marker,
                markerfacecolor='white', markeredgecolor=colour, markersize=4, zorder=5)
handles = [Line2D([], [], color=colour, linestyle=dash, marker=marker, markersize=4,
                  label={'screen': 'Whole screen', 'span': 'Node text', 'label': 'Label context'}[context])
           for context, (dash, marker, colour) in contexts.items()]
handles.append(Line2D([], [], color=style.C['floor'], linestyle=':', marker='D', markersize=3,
                      label=f'Floor / budget ({budget})'))
fig.legend(handles=handles, loc='upper center', bbox_to_anchor=(.5, .94), ncol=4, fontsize=8)
fig.suptitle(f"Realdev: floor + detector; rules at {floor['floor_commit']}", y=.995, fontsize=10)
fig.supxlabel(f"Harmless words hidden / {floor['harmless_total']} (log scale)", y=.01, fontsize=9)
fig.supylabel(f"Values leaked / {floor['values_total']}", x=.003, fontsize=9)
style.save(fig, 'overmask')
plt.close(fig)

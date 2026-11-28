"""E1 word AUC by harmless-token kind, with committed bootstrap intervals."""
import csv
from pathlib import Path

import style
style.apply()
import matplotlib.pyplot as plt

DATA = Path(__file__).resolve().parents[1] / 'data/whereword.csv'
rows = list(csv.DictReader(line for line in DATA.read_text().splitlines() if not line.startswith('#')))
names = {
    'llm-judge-screen': 'Judge / screen',
    'llm-judge-label': 'Judge / label',
    'llm-judge-span': 'Judge / node text',
    'newmean-nano-screen': 'newmean nano / screen',
    'gliner2-span': 'GLiNER2 / node text',
    'gliner-edge-label': 'GLiNER edge / label',
    'gliner-large-screen': 'GLiNER large / screen',
}
kinds = [('chrome', 'Interface chrome'), ('neighbour', 'Value neighbours'),
         ('personal-field', 'Private-field labels')]
fig, axes = plt.subplots(1, 3, figsize=(style.W2, 3.2), sharey=True)
for ax, (kind, title) in zip(axes, kinds):
    selected = [r for r in rows if r['kind'] == kind]
    for y, run in enumerate(names):
        row = next(r for r in selected if r['system'] == run)
        auc, low, high = (float(row[key]) for key in ('auc', 'low', 'high'))
        judge = run.startswith('llm')
        ax.errorbar(auc, y, xerr=[[auc - low], [high - auc]],
                    color=style.C['judge'] if judge else style.C['model'],
                    fmt='s' if judge else 'o', capsize=2, markersize=4)
    ax.set_title(f"{title}\n{selected[0]['harmless_words']} harmless words", fontsize=9)
    ax.set_xlim(.30, 1.02)
    ax.set_xticks([.5, .75, 1], ['0.5', '0.75', '1'])
    ax.axvline(.5, color=style.C['neutral'], linestyle='--', linewidth=.8)
    ax.grid(axis='y')
    ax.set_xlabel('AUC')
axes[0].set_yticks(range(len(names)), names.values())
axes[0].invert_yaxis()
fig.suptitle(f"Values vs harmless words: {rows[0]['value_words']} value words; 95% intervals", fontsize=10)
style.save(fig, 'whereword')
plt.close(fig)

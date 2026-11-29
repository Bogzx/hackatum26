"""Pair accuracy against measured file/directory size; unverified sizes stay off-axis."""
import csv
from pathlib import Path

import style
style.apply()
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle

DATA = Path(__file__).resolve().parents[1] / 'data/frontier1.csv'
rows = list(csv.DictReader(line for line in DATA.read_text().splitlines() if not line.startswith('#')))
identity = float(next(r for r in rows if r['kind'] == 'identity')['accuracy'])
fig, (ax, unknown) = plt.subplots(1, 2, figsize=(style.W2, 3.4), sharey=True,
                                 gridspec_kw={'width_ratios': [3, 1.35]})
ax.set_xscale('log')
ax.set_xlim(.01, 1000)
ax.set_ylim(44, 101)
ax.set_yticks([50, 60, 70, 80, 90, 100])
ax.set_xticks([.01, .1, 1, 10, 100, 1000], ['0.01', '0.1', '1', '10', '100', '1000'])
ax.set_xlabel('Measured storage (MB; log scale)')
ax.set_ylabel('Node-pair accuracy (%)')
ax.set_title('Measured files / directories', fontsize=9)
unknown.set_title('File size unverified', fontsize=9)
unknown.set_xlim(0, 1)
unknown.set_xticks([])
unknown.spines['bottom'].set_visible(False)
unknown.spines['left'].set_visible(False)
unknown.tick_params(axis='y', left=False)
for panel in (ax, unknown):
    panel.grid(axis='y')
    panel.axhline(identity, color=style.C['string'], linestyle='--', linewidth=1.2)

labels = {
    'newmean-nano-screen': ('newmean nano', (18, -12)),
    'newmean-large-screen': ('newmean large', (8, -17)),
    'privacyguard-screen': ('PrivacyGuard', (-8, -6)),
    'presidio-screen': ('Presidio', (-7, 13)),
    'e6-logit-alone': ('E6', (10, 5)),
}
unknown_labels = {
    'llm-judge-screen': ('Qwen3-8B', 94.1),
    'gliner-large-screen': ('GLiNER large', 75),
    'gliner2-screen': ('GLiNER2', 67),
    'distilbert-ner-screen': ('DistilBERT', 59),
    'gliner-edge-label': ('GLiNER edge\n(label context)', 47.3),
}
small_labels = {
    'trees-alone': ('Trees', '^', (.22, 74)),
    'e9-alone': ('E9', 'v', (.4, 68)),
    'bx-alone': ('BX', 's', (.015, 76)),
}
for row in rows:
    kind = row['kind']
    if kind == 'target':
        size, accuracy = float(row['size_mb']), float(row['accuracy'])
        # A hollow region, never a point estimate: design bounds fixed before training.
        ax.add_patch(Rectangle((.01, accuracy), size - .01, 100 - accuracy,
                               fill=False, edgecolor=style.C['ours'], linestyle='--', linewidth=1.2))
        ax.text(.015, 97.8, 'E6 target: missed\n' + rf'$\leq {size:g}$ MB' + '\n' + rf'$\geq {accuracy:g}\%$',
                color=style.C['ours'], va='top', fontsize=8)
        continue
    if kind == 'identity':
        continue
    y = float(row['accuracy'])
    error = [[y - float(row['low'])], [float(row['high']) - y]]
    if row['size_mb']:
        x = float(row['size_mb'])
        if row['system'] in small_labels:
            name, marker, position = small_labels[row['system']]
            colour = style.C['ours']
            ax.errorbar(x, y, yerr=error, color=colour, fmt=marker, markersize=3.5,
                        markerfacecolor='white', capsize=2)
            ax.annotate(f'{name}: {y:.1f}%', (x, y), xytext=position, textcoords='data',
                        fontsize=8, color=colour, va='center',
                        arrowprops={'arrowstyle': '-', 'color': colour, 'lw': .6})
            continue
        name, offset = labels[row['system']]
        e6 = row['system'] == 'e6-logit-alone'
        colour = style.C['ours'] if e6 else style.C['model']
        ax.errorbar(x, y, yerr=error, color=colour, fmt='D' if e6 else 'o', capsize=2)
        label = f'{name}: {y:g}%\n(network size only)' if e6 else name + (f'\n{y:g}%' if row['system'].startswith('newmean') else '')
        ax.annotate(label, (x, y), xytext=offset, textcoords='offset points', fontsize=8,
                    color=colour if e6 else 'black',
                    ha='right' if x > 100 or row['system'] == 'privacyguard-screen' else 'left')
    else:
        name, label_y = unknown_labels[row['system']]
        colour = style.C['judge'] if row['system'].startswith('llm') else style.C['neutral']
        if row['system'].startswith('llm'):
            name += f'\n{y:g}%'
        unknown.errorbar(.12, y, yerr=error, color=colour, fmt='s', capsize=2)
        unknown.annotate(name, (.12, y), xytext=(.26, label_y), textcoords='data',
                         va='center', fontsize=8, color=colour,
                         arrowprops={'arrowstyle': '-', 'color': colour, 'lw': .5})
ax.text(.016, 46, f'Any deterministic string-only score: exactly {identity:g}%', fontsize=8, color='#805600')
unknown.set_xlabel('Accuracy only; no size coordinate', fontsize=7)
style.save(fig, 'frontier1')
plt.close(fig)

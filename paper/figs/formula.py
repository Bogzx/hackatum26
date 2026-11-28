"""Figure: the House Rules rule on development data. Left, the fitted weight of the word evidence per slot kind with
95% intervals; right, devhard leaks over the over-masking budget for floor, floor + E6 and floor + the rule.

Reads paper/data/formula.csv (written by paper/data/make_formula.py); writes figs/out/formula.svg.
"""

import csv
from pathlib import Path

import matplotlib.pyplot as plt

import style

DATA = Path(__file__).resolve().parents[1] / 'data' / 'formula.csv'
KINDS = ['input', 'prose', 'row', 'static']
CURVES = [
    ('floor', 'floor alone', style.C['floor'], 's', '-'),
    ('e6', 'floor + E6 as trained', style.C['model'], 'o', '--'),
    ('onebeta', 'floor + E6 reweighted, one weight', style.C['neutral'], '^', ':'),
    ('rule', 'floor + the rule (weight per slot kind)', style.C['ours'], 'D', '-'),
]


def load():
    beta, curve, one, total = {}, {}, None, None
    with open(DATA, encoding='utf-8') as fh:
        for row in csv.DictReader(fh):
            if row['kind'] == 'beta':
                beta[row['key']] = (float(row['y']), float(row['low']), float(row['high']))
            elif row['kind'] == 'onebeta':
                one = float(row['y'])
            elif row['kind'] == 'curve':
                curve.setdefault(row['key'], []).append((int(row['x']), int(row['y'])))
            else:
                total = int(row['y'])
    return beta, curve, one, total


def main() -> None:
    style.apply()
    beta, curve, one, total = load()
    fig, (left, right) = plt.subplots(1, 2, figsize=(style.W2, 2.6), gridspec_kw={'width_ratios': [1, 1.35]})

    ys = list(range(len(KINDS)))[::-1]
    for y, k in zip(ys, KINDS):
        v, lo, hi = beta[k]
        left.plot([lo, hi], [y, y], color=style.C['ours'], linewidth=1.4, linestyle='-', solid_capstyle='butt')
        left.plot([v], [y], marker='D', color=style.C['ours'], markersize=5)
    left.axvline(1.0, color=style.C['model'], linewidth=0.9, linestyle='--')
    left.axvline(one, color=style.C['neutral'], linewidth=0.9, linestyle=':')
    left.text(0.9, -0.5, 'E6 as\ntrained', color=style.C['model'], fontsize=7, ha='right', va='bottom')
    left.text(one + 0.12, len(KINDS) - 0.45, 'one weight,\nrefitted', color=style.C['neutral'], fontsize=7,
              ha='left', va='bottom')
    left.set_yticks(ys, [k for k in KINDS])
    left.set_ylim(-0.6, len(KINDS) + 0.3)
    left.set_xlabel(r'weight of the word evidence, $\beta_\kappa$')
    left.set_title('Fitted per slot kind (95% interval)', loc='left', fontsize=9)
    left.grid(axis='x')

    for key, label, color, marker, ls in CURVES:
        pts = sorted(curve[key])
        right.plot([p[0] for p in pts], [p[1] for p in pts], color=color, marker=marker, linestyle=ls, label=label)
    first = min(p[0] for p in curve['floor'])
    right.axvline(first, color='#999999', linewidth=0.6, linestyle='-', zorder=0)
    right.text(first + 6, 313, "the floor's own budget", fontsize=7, ha='left', va='bottom', color='#555555')
    right.set_ylim(145, 325)
    right.set_xlabel('harmless words hidden (budget)')
    right.set_ylabel(f'values leaked, of {total:,}')
    right.set_title('devhard, each app scored by a fit on the others', loc='left', fontsize=9)
    right.legend(loc='upper right', bbox_to_anchor=(1.0, 0.9), fontsize=7)
    right.grid(axis='y')
    style.save(fig, 'formula')


if __name__ == '__main__':
    main()

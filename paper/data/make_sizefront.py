"""Regenerate: python3 paper/data/make_sizefront.py (stdlib only).

Copies the plotted columns of the committed E9 sweep, ml/model/py/size/results/pareto.csv, and adds the
D1 .ms file (7,439,536 bytes, paper/data/e3-phone.md row 1) as a scale mark with no scores.
Only selection data is behind these rows; the frozen test set and eval/pairs are not read.
"""
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'ml' / 'model' / 'py' / 'size' / 'results' / 'pareto.csv'
OUT = Path(__file__).resolve().parent / 'sizefront.csv'
KEEP = ['name', 'bytes', 'ho_auc', 'node_acc', 'node_lo', 'node_hi', 'rd_leaked', 'pareto']


def main():
    with SOURCE.open(newline='') as handle:
        rows = list(csv.DictReader(handle))
    out = []
    for r in rows:
        leaked = r['rd_leaked'].split('/')[0]
        out.append({'name': r['name'], 'bytes': r['bytes'], 'ho_auc': f"{float(r['ho_auc']):.3f}",
                    'node_acc': f"{100 * float(r['node_acc']):.1f}", 'node_lo': f"{100 * float(r['node_lo']):.1f}",
                    'node_hi': f"{100 * float(r['node_hi']):.1f}", 'rd_leaked': leaked,
                    'pareto': 'yes' if r['pareto'] == '*' else ''})
    out.append({'name': 'd1.ms', 'bytes': '7439536', 'ho_auc': '', 'node_acc': '', 'node_lo': '', 'node_hi': '',
                'rd_leaked': '', 'pareto': ''})
    with OUT.open('w', newline='') as handle:
        handle.write('# Command: python3 paper/data/make_sizefront.py\n'
                     '# Source: ml/model/py/size/results/pareto.csv (E9); d1.ms from paper/data/e3-phone.md row 1\n'
                     '# bytes = measured BFW1 file; d1.ms is the MindSpore .ms file, for scale only. rd_leaked = realdev leaked of 63.\n')
        w = csv.DictWriter(handle, fieldnames=KEEP, lineterminator='\n')
        w.writeheader()
        w.writerows(out)


if __name__ == '__main__':
    main()

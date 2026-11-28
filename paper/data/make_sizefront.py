"""Regenerate: python3 paper/data/make_sizefront.py (stdlib only).

Copies the plotted columns of the committed E9 sweep, ml/model/py/size/results/pareto.csv (seed 0 of every point), the
leak range over seeds from seeds.csv (3 seeds, 12 points), the pre-registered pick s32-s2.q4 (seed 2 of s32.q4, PREREG.md), and adds the
D1 .ms file (7,439,536 bytes, paper/data/e3-phone.md row 1) as a scale mark with no scores.
Only selection data is behind these rows; the frozen test set and eval/pairs are not read.
"""
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'ml' / 'model' / 'py' / 'size' / 'results' / 'pareto.csv'
OUT = Path(__file__).resolve().parent / 'sizefront.csv'
SEEDS = SOURCE.with_name('seeds.csv')
PICK = ('s32.q4', '2')  # pre-registered pick s32-s2.q4: ml/model/py/size/PREREG.md, Candidate
KEEP = ['name', 'bytes', 'ho_auc', 'node_acc', 'node_lo', 'node_hi', 'rd_leaked', 'rd_min', 'rd_max', 'pareto']


def main():
    with SOURCE.open(newline='') as handle:
        rows = list(csv.DictReader(handle))
    with SEEDS.open(newline='') as handle:
        seeds = list(csv.DictReader(handle))
    out = []
    for r in rows:
        leaked = r['rd_leaked'].split('/')[0]
        own = [int(x['rd_leaked'].split('/')[0]) for x in seeds if x['point'] == r['name']]
        out.append({'name': r['name'], 'bytes': r['bytes'], 'ho_auc': f"{float(r['ho_auc']):.3f}",
                    'node_acc': f"{100 * float(r['node_acc']):.1f}", 'node_lo': f"{100 * float(r['node_lo']):.1f}",
                    'node_hi': f"{100 * float(r['node_hi']):.1f}", 'rd_leaked': leaked,
                    'rd_min': min(own) if own else '', 'rd_max': max(own) if own else '',
                    'pareto': 'yes' if r['pareto'] == '*' else ''})
    pick = next(x for x in seeds if (x['point'], x['seed']) == PICK)
    out.append({'name': 's32-s2.q4', 'bytes': pick['bytes'], 'ho_auc': f"{float(pick['ho_auc']):.3f}",
                'node_acc': f"{100 * float(pick['node_acc']):.1f}", 'node_lo': f"{100 * float(pick['node_lo']):.1f}",
                'node_hi': f"{100 * float(pick['node_hi']):.1f}", 'rd_leaked': pick['rd_leaked'].split('/')[0],
                'rd_min': '', 'rd_max': '', 'pareto': 'pick'})
    out.append({'name': 'd1.ms', 'bytes': '7439536', 'ho_auc': '', 'node_acc': '', 'node_lo': '', 'node_hi': '',
                'rd_leaked': '', 'rd_min': '', 'rd_max': '', 'pareto': ''})
    with OUT.open('w', newline='') as handle:
        handle.write('# Command: python3 paper/data/make_sizefront.py\n'
                     '# Source: ml/model/py/size/results/pareto.csv (E9); seeds.csv; d1.ms from paper/data/e3-phone.md row 1\n'
                     '# bytes = measured BFW1 file; d1.ms is the MindSpore .ms file, for scale only. rd_leaked = realdev leaked of 63 (seed 0); rd_min/rd_max over seeds 0-2 where run; pareto=pick is the pre-registered s32-s2.q4.\n')
        w = csv.DictWriter(handle, fieldnames=KEEP, lineterminator='\n')
        w.writeheader()
        w.writerows(out)


if __name__ == '__main__':
    main()

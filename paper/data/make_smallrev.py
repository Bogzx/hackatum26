"""Regenerate: python3 paper/data/make_smallrev.py (stdlib only).

Reads committed files only: ml/bakeoff/LEADERBOARD.md (D1 held-out reference, newmean-pii nano, the trees rows)
and ml/model/py/size/results/pareto.csv (E9 frontier points, marked '*'). Writes paper/data/smallrev.csv, one row
per point; the `source` column names the file and row. Sizes in LEADERBOARD.md are rounded (KB/MB, decimal); for those
rows `bytes` is that rounding and `size_basis` says so. BX (PR 440) and E6's held-out AUC are not in a committed
file yet and are left out. The frozen test set and eval/pairs are not read.
"""
import csv
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
BOARD = ROOT / 'ml' / 'bakeoff' / 'LEADERBOARD.md'
PARETO = ROOT / 'ml' / 'model' / 'py' / 'size' / 'results' / 'pareto.csv'
OUT = Path(__file__).resolve().parent / 'smallrev.csv'
# (leaderboard row prefix, family, file kind, label)
WANT = [
    ('D1 held-out reference', 'D1', '.onnx', 'D1 reference'),
    ('newmean-pii nano', 'newmean', 'q4 .onnx', 'newmean nano'),
    ('trees s100pc', 'trees', '.bfgb', 's100pc'),
    ('trees s100nopi', 'trees', '.bfgb', 's100nopi'),
    ('trees t100b', 'trees', '.bfgb + prior', 't100b'),
    ('trees s50nopi', 'trees', '.bfgb', 's50nopi'),
]


def board_rows():
    lines = BOARD.read_text().splitlines()
    head = next(i for i, l in enumerate(lines) if l.startswith('| system '))
    names = [c.strip() for c in lines[head].strip('|').split('|')]
    ai = names.index('held-out AUC pooled')
    li = next(i for i, n in enumerate(names) if n.startswith('realdev leaked, excl. clock times'))
    ri = next(i for i, n in enumerate(names) if n.startswith('devpairs'))
    rows = {}
    for l in lines[head + 2:]:
        if not l.startswith('|'):
            break
        c = [x.strip() for x in l.strip('|').split('|')]
        rows[c[0]] = (c[1], c[ai], c[li])
    return rows


def main():
    rows = board_rows()
    out = []
    for prefix, family, kind, label in WANT:
        key = next(k for k in rows if k.startswith(prefix))
        size, auc, leaked = rows[key]
        m = re.match(r'([\d.]+) (KB|MB)', size)
        nbytes = round(float(m.group(1)) * (1e3 if m.group(2) == 'KB' else 1e6))
        out.append([family, label, kind, nbytes, 'rounded in LEADERBOARD.md', auc, leaked.split('/')[0],
                    f'ml/bakeoff/LEADERBOARD.md row "{key}"'])
    with PARETO.open(newline='') as handle:
        for r in csv.DictReader(handle):
            if r['pareto'] == '*':
                out.append(['E9', r['name'], 'BFW1', r['bytes'], 'exact file bytes', f"{float(r['ho_auc']):.3f}",
                            r['rd_leaked'].split('/')[0], f'ml/model/py/size/results/pareto.csv row {r["name"]}'])
    with OUT.open('w', newline='') as handle:
        handle.write('# Command: python3 paper/data/make_smallrev.py\n'
                     '# Sources: ml/bakeoff/LEADERBOARD.md and ml/model/py/size/results/pareto.csv (E9 frontier, pareto=*)\n'
                     '# ho_auc = held-out-family AUC pooled over the five held-out families; rd_leaked = realdev values leaked of 63,\n'
                     '# excluding clock times, at floor + 17 harmless words. Dev sets; threshold set on realdev; one seed.\n')
        w = csv.writer(handle, lineterminator='\n')
        w.writerow(['family', 'name', 'file_kind', 'bytes', 'size_basis', 'ho_auc', 'rd_leaked', 'source'])
        w.writerows(out)


if __name__ == '__main__':
    main()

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
SEEDS = ROOT / 'ml' / 'model' / 'py' / 'size' / 'results' / 'seeds.csv'
PARETO = ROOT / 'ml' / 'model' / 'py' / 'size' / 'results' / 'pareto.csv'
TREES = ROOT / 'ml' / 'bakeoff' / 'trees' / 'RESULTS.md'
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


def trees_seeds():
    # the 'Seeds of s100pc' table: seed | realdev leaked excl. clock | all types | held-out AUC | devhard
    text = TREES.read_text().split('## Seeds of s100pc', 1)[1].split('\n## ', 1)[0]
    rows = [[c.strip() for c in l.strip('|').split('|')] for l in text.splitlines() if re.match(r'\| \d ', l)]
    leaked = [int(r[1].split('/')[0]) for r in rows]
    auc = [float(r[3]) for r in rows]
    return len(rows), min(leaked), max(leaked), min(auc), max(auc)


def main():
    rows = board_rows()
    out = []
    for prefix, family, kind, label in WANT:
        key = next(k for k in rows if k.startswith(prefix))
        size, auc, leaked = rows[key]
        m = re.match(r'([\d.]+) (KB|MB)', size)
        nbytes = round(float(m.group(1)) * (1e3 if m.group(2) == 'KB' else 1e6))
        out.append([family, label, kind, nbytes, 'rounded in LEADERBOARD.md', auc, leaked.split('/')[0], '', '', '', '',
                    f'ml/bakeoff/LEADERBOARD.md row "{key}"'])
    n, lo, hi, alo, ahi = trees_seeds()
    assert n == 3
    for row in out:
        if row[1] == 's100pc':
            row[7], row[8], row[9], row[10] = lo, hi, f'{alo:.4f}', f'{ahi:.4f}'
            row[-1] += f'; seeds: {TREES.relative_to(ROOT)} "Seeds of s100pc"'
    with SEEDS.open(newline='') as handle:
        seeds = list(csv.DictReader(handle))
    with PARETO.open(newline='') as handle:
        for r in csv.DictReader(handle):
            if r['pareto'] == '*':
                mine = [x for x in seeds if x['point'] == r['name']]
                own = [int(x['rd_leaked'].split('/')[0]) for x in mine]
                aucs = [float(x['ho_auc']) for x in mine]
                out.append(['E9', r['name'], 'BFW1', r['bytes'], 'exact file bytes', f"{float(r['ho_auc']):.3f}",
                            r['rd_leaked'].split('/')[0], min(own) if own else '', max(own) if own else '',
                            f'{min(aucs):.3f}' if aucs else '', f'{max(aucs):.3f}' if aucs else '',
                            f'ml/model/py/size/results/pareto.csv row {r["name"]}'])
    # the pre-registered pick (ml/model/py/size/PREREG.md, Candidate): seed 2 of s32.q4
    pick = next(x for x in seeds if (x['point'], x['seed']) == ('s32.q4', '2'))
    out.append(['E9', 's32-s2.q4', 'BFW1', pick['bytes'], 'exact file bytes', f"{float(pick['ho_auc']):.3f}",
                pick['rd_leaked'].split('/')[0], '', '', '', '', 'ml/model/py/size/results/seeds.csv point s32.q4 seed 2; PREREG.md'])
    with OUT.open('w', newline='') as handle:
        handle.write('# Command: python3 paper/data/make_smallrev.py\n'
                     '# Sources: ml/bakeoff/LEADERBOARD.md and ml/model/py/size/results/pareto.csv (E9 frontier, pareto=*)\n'
                     '# ho_auc = held-out-family AUC pooled over the five held-out families; rd_leaked = realdev values leaked of 63 (E9: seed 0; rd_min/rd_max, ho_min/ho_max over the 3 seeds where run: E9 seeds.csv, trees s100pc seeds table),\n'
                     '# excluding clock times, at floor + 17 harmless words. Dev sets; threshold set on realdev; points with a range have 3 seeds, the rest one.\n')
        w = csv.writer(handle, lineterminator='\n')
        w.writerow(['family', 'name', 'file_kind', 'bytes', 'size_basis', 'ho_auc', 'rd_leaked', 'rd_min', 'rd_max', 'ho_min', 'ho_max', 'source'])
        w.writerows(out)


if __name__ == '__main__':
    main()

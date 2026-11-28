"""Regenerate: python3 paper/data/make_frontier1.py (stdlib only).

Committed baseline report at 3d25ed3, frozen-pairs run at 0f7f713.
No frozen examples or prediction files are opened. Baseline sizes from parameter
counts are deliberately left without an x coordinate: systems.py distinguishes
stat().st_size / directory sizes from n_params * precision estimates.
"""
import csv
import io
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[2]
PIN = '3d25ed3'
SOURCE = 'ml/baselines/RESULTS.md'
# Actual file/directory measurements (rounded by _mb), not parameter estimates.
FILE_RUNS = {'newmean-nano-screen', 'newmean-large-screen', 'privacyguard-screen', 'presidio-screen'}
RUNS = ['newmean-nano-screen', 'newmean-large-screen', 'privacyguard-screen', 'presidio-screen',
        'llm-judge-screen', 'gliner-large-screen', 'gliner2-screen', 'distilbert-ner-screen', 'gliner-edge-label']


def main():
    text = subprocess.check_output(['git', 'show', f'{PIN}:{SOURCE}'], cwd=ROOT, text=True)
    table = text.split('## 2. Contextual pairs set', 1)[1].split('## 3.', 1)[0]
    rows = {}
    for line in table.splitlines():
        if not line.startswith('| '):
            continue
        cells = [cell.strip() for cell in line.strip('|').split('|')]
        if len(cells) > 3 and cells[2] == 'alone':
            rows[cells[0]] = cells
    output = io.StringIO()
    output.write(f'# Command: python3 paper/data/make_frontier1.py\n# Source: {PIN}:{SOURCE} section 2; frozen scoring at 0f7f713\n')
    output.write('# Sizes: rounded file/directory measurements only; blank = unverified file size.\n')
    output.write('# E6 is a design target from paper/NUMBERS.md, not a measured detector.\n')
    writer = csv.writer(output, lineterminator='\n')
    writer.writerow(['system', 'kind', 'size_mb', 'accuracy', 'low', 'high', 'size_basis'])
    for run in RUNS:
        cells = rows[run]
        match = re.fullmatch(r'\*\*([\d.]+) \[([\d.]+), ([\d.]+)\]\*\*', cells[3])
        if match is None:
            raise ValueError(f'unexpected pair cell: {run}')
        size = ''
        basis = 'unverified file size; report uses parameter storage'
        if run in FILE_RUNS:
            size_match = re.match(r'([\d.]+) MB', cells[1])
            if size_match is None:
                raise ValueError(f'unexpected file size: {run}')
            size = size_match.group(1)
            basis = 'file bytes, rounded MB' if run.startswith('newmean') else 'directory bytes, rounded MB'
        writer.writerow([run, 'measured_accuracy', size, *match.groups(), basis])
    writer.writerow(['string-only identity', 'identity', '', 50, 50, 50, 'any size; mathematical identity'])
    writer.writerow(['E6 pre-training target', 'target', .26, 84, '', '', 'target only; no measured point'])
    (ROOT / 'paper/data/frontier1.csv').write_text(output.getvalue())
    print(f'{len(RUNS)} reported accuracies; {len(FILE_RUNS)} measured storage sizes; target kept separate')


if __name__ == '__main__':
    main()

"""Regenerate: python3 paper/data/make_whereword.py (stdlib only).

Transcribe committed E1 estimates and intervals, not a new statistical analysis.
Source commit: 3d25ed3. No frozen data is opened.
"""
import csv
import io
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[2]
PIN = '3d25ed3'
SOURCE = 'ml/baselines/preds/tables/realdev-word-auc.md'
RUNS = ['llm-judge-screen', 'llm-judge-label', 'llm-judge-span',
        'newmean-nano-screen', 'gliner2-span', 'gliner-edge-label', 'gliner-large-screen']
KINDS = [('chrome', 4, 353), ('neighbour', 1, 120), ('personal-field', 2, 9)]


def main():
    text = subprocess.check_output(['git', 'show', f'{PIN}:{SOURCE}'], cwd=ROOT, text=True)
    rows = {cells[0]: cells for line in text.splitlines() if line.startswith('| ')
            for cells in [[cell.strip() for cell in line.strip('|').split('|')]]}
    output = io.StringIO()
    output.write(f'# Command: python3 paper/data/make_whereword.py\n# Source: {PIN}:{SOURCE}\n')
    output.write('# AUC and 95% bootstrap intervals; 1000 resamples, seed 0; 194 value words.\n')
    writer = csv.writer(output, lineterminator='\n')
    writer.writerow(['system', 'kind', 'auc', 'low', 'high', 'harmless_words', 'value_words'])
    for run in RUNS:
        for kind, column, count in KINDS:
            match = re.fullmatch(r'([\d.]+) \[([\d.]+), ([\d.]+)\]', rows[run][column])
            if match is None:
                raise ValueError(f'unexpected AUC cell: {run}, {kind}')
            writer.writerow([run, kind, *match.groups(), count, 194])
    (ROOT / 'paper/data/whereword.csv').write_text(output.getvalue())
    print(f'{len(RUNS) * len(KINDS)} AUC estimates transcribed')


if __name__ == '__main__':
    main()

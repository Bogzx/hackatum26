"""Regenerate: python3 paper/data/make_frontier1.py (stdlib only).

Committed baseline report at 3d25ed3, frozen-pairs run at 0f7f713.
E6 gate record at 0578aab, scored once at a8fa3d9.
Small-reviewer gate record: models scored once at freeze 5fd5a84.
No frozen examples or prediction files are opened. Baseline sizes from parameter
counts are deliberately left without an x coordinate: systems.py distinguishes
stat().st_size / directory sizes from n_params * precision estimates.
"""
import csv
from decimal import Decimal
import io
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[2]
PIN = '3d25ed3'
SOURCE = 'ml/baselines/RESULTS.md'
E6_PIN = '0578aabd04bd3e7827000100a686c4aa4bd5ddc3'
E6_SOURCE = 'eval/gates/e6.md'
SMALL_PIN = 'e87b35257da35f5f912f9f3952ae4e6b8a7063bb'
SMALL_SOURCE = 'eval/gates/small-models.md'
SMALL_RUNS = [('trees', 'trees s100pc', 'trees-alone', 'hash-checked model file bytes'),
              ('E9', 'E9 s32-s2.q4', 'e9-alone', 'hash-checked model file bytes'),
              ('BX', 'BX', 'bx-alone', 'bx.packed.npz file bytes')]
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
    output.write(f'# E6 source: {E6_PIN}:{E6_SOURCE}; scored at a8fa3d9; one candidate, one seed, scored once.\n')
    output.write('# E6 x: g.ms network file only, decimal MB; prior table extra. Hollow target is pre-training, missed.\n')
    output.write(f'# Small reviewers source: {SMALL_PIN}:{SMALL_SOURCE}; scored at 5fd5a84; model alone, one seed each.\n')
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
    gate = subprocess.check_output(['git', 'show', f'{E6_PIN}:{E6_SOURCE}'], cwd=ROOT, text=True)
    pairs = gate.split('## Pairs set', 1)[1]
    alone = next(line for line in pairs.splitlines() if line.startswith('| E6 logit | **alone** |'))
    cells = [cell.strip() for cell in alone.strip('|').split('|')]
    # Column 3 is node pairs, not the all-pairs interval in column 2.
    accuracy = re.fullmatch(r'\*\*([\d.]+) \[([\d.]+), ([\d.]+)\]\*\*', cells[3])
    size = re.search(r'`g.ms` is ([\d,]+) bytes', gate)
    if accuracy is None or size is None:
        raise ValueError('unexpected E6 gate accuracy or measured file size')
    size_mb = Decimal(size.group(1).replace(',', '')) / 1_000_000
    writer.writerow(['e6-logit-alone', 'measured_accuracy', size_mb, *accuracy.groups(),
                     'g.ms network file bytes; prior table extra'])
    small = subprocess.check_output(['git', 'show', f'{SMALL_PIN}:{SMALL_SOURCE}'], cwd=ROOT, text=True)
    packets = small.split('## Packets and checks', 1)[1].split('## Frozen set', 1)[0]
    pairs = small.split('## Pairs set', 1)[1].split('## Commands', 1)[0]
    for name, packet_name, run, basis in SMALL_RUNS:
        packet = next(line for line in packets.splitlines() if line.startswith(f'| {packet_name} |'))
        size = re.search(r'\(([\d,]+) B\)', packet)
        alone = next(line for line in pairs.splitlines() if line.startswith(f'| {name} alone |'))
        cells = [cell.strip() for cell in alone.strip('|').split('|')]
        # Column 2 is node pairs; column 1 is the different all-pairs result.
        accuracy = re.fullmatch(r'([\d.]+) \[([\d.]+), ([\d.]+)\]', cells[2])
        if size is None or accuracy is None:
            raise ValueError(f'unexpected small-reviewer gate row: {name}')
        size_mb = Decimal(size.group(1).replace(',', '')) / 1_000_000
        writer.writerow([run, 'measured_accuracy', size_mb, *accuracy.groups(), basis])
    writer.writerow(['string-only identity', 'identity', '', 50, 50, 50, 'any size; mathematical identity'])
    writer.writerow(['E6 pre-training target', 'target', .26, 84, '', '', 'target only; no measured point'])
    (ROOT / 'paper/data/frontier1.csv').write_text(output.getvalue())
    print(f'{len(RUNS) + 1 + len(SMALL_RUNS)} reported accuracies; '
          f'{len(FILE_RUNS) + 1 + len(SMALL_RUNS)} measured storage sizes; target kept separate')


if __name__ == '__main__':
    main()

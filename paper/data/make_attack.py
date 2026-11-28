#!/usr/bin/env python3
"""Regenerate figure 11: python3 paper/data/make_attack.py (stdlib, CPU, offline).

Source snapshot: 90f09164b199059213ed0a2ee52823316d4d3bf0, ml/attack/results/.
Replays committed E8 replies through the scorer at 5f5aefe; does not run an attacker.
Historical core bcbc7e9, as recorded in ml/attack/RESULTS.md and paper/NUMBERS.md.
Only the fixed detector rows, floor, floor+R1 and raw reference are plotted.
"""
from collections import defaultdict
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[2]
SOURCE_COMMIT = '90f09164b199059213ed0a2ee52823316d4d3bf0'
SCORER_COMMIT = '5f5aefe'  # ml/attack is byte-identical to SOURCE_COMMIT.
CORE_COMMIT = 'bcbc7e9'
LABELS = {
    'floor': 'Floor', 'floor+r1': 'Floor + R1', 'raw': 'Raw (no masking)',
    'distilbert-ner': 'DistilBERT NER', 'gliner-edge': 'GLiNER-PII edge',
    'gliner-large': 'GLiNER-PII large', 'gliner2': 'GLiNER2',
    'llm-judge': 'Qwen3-8B judge', 'newmean-large': 'newmean-PII large',
    'newmean-nano': 'newmean-PII nano', 'presidio': 'Presidio',
    'privacyguard': 'PrivacyGuard', 'spacy-trf': 'spaCy transformer',
}


def generate(snapshot):
    sys.path.insert(0, str(snapshot / 'ml'))
    from attack import attack, questions, score
    inputs = ROOT / 'ml/attack/results/e8-bcbc7e9'
    with gzip.open(inputs / 'views.json.gz', 'rt', encoding='utf-8') as stream:
        views = json.load(stream)
    with gzip.open(inputs.parent / 'replies.jsonl.gz', 'rt', encoding='utf-8') as stream:
        replies = [json.loads(line) for line in stream if line.strip()]
    if len({r['key'] for r in replies}) != len(replies):
        raise ValueError('duplicate cached reply keys')
    original = snapshot / 'ml/attack/results'
    # The shared reply cache grew after E8. Preserve the published source fingerprint,
    # while verifying the moved views/table and every original reply against that source.
    for name in ('views.json.gz', 'tables.md'):
        if (inputs / name).read_bytes() != (original / name).read_bytes():
            raise ValueError(f'archived E8 input changed: {name}')
    current = {r['key']: r['reply'] for r in replies}
    with gzip.open(original / 'replies.jsonl.gz', 'rt', encoding='utf-8') as stream:
        for row in map(json.loads, stream):
            if current.get(row['key']) != row['reply']:
                raise ValueError('shared cache changed or lost an original E8 reply')
    answers = score.answer(questions.build(views), {r['key']: r['reply'] for r in replies})
    if score.report(views, answers).strip() != (inputs / 'tables.md').read_text().strip():
        raise ValueError('replayed E8 results differ from the committed table; reconcile the ledger first')
    recovery = defaultdict(list)
    for row in answers:
        if row['task'] == 'recover':
            recovery[(row['system'], row['operating'])].append(row)
    source_hash = hashlib.sha256()
    for name in ('views.json.gz', 'replies.jsonl.gz', 'tables.md'):
        source_hash.update(name.encode() + b'\0' + (original / name).read_bytes() + b'\0')
    rows = []
    for system in views['systems']:
        name, operating = system['system'], system['operating']
        if operating == 'matched':
            continue
        if name not in LABELS:
            raise ValueError(f'unrecognised system {name}; do not silently omit new evidence')
        recovered = recovery[(name, operating)]
        if len(recovered) != system['total'] or len({r['value_id'] for r in recovered}) != len(recovered):
            raise ValueError(f'incomplete or duplicate recovery questions for {name}')
        group = 'layer' if name in ('floor', 'floor+r1') else 'reference' if name == 'raw' else 'detector'
        if group == 'detector' and (operating != 'fixed' or system['threshold'] != .5):
            raise ValueError(f'expected the fixed detector operating point for {name}')
        rows.append({
            'system': name, 'label': LABELS[name], 'group': group, 'operating': operating,
            'threshold': '' if system['threshold'] is None else system['threshold'],
            'context': system['context'], 'recovered': sum(r['ok'] for r in recovered),
            'total_values': system['total'], 'readable_values': system['leaked'],
            'harmless_hidden': system['harmlessHidden'], 'harmless_total': system['harmless'],
            'attacker': attack.MODEL.rsplit('/', 1)[-1], 'attacker_revision': attack.REVISION,
            'core_commit': CORE_COMMIT, 'source_commit': SOURCE_COMMIT,
            'source_sha256': source_hash.hexdigest(),
            'ledger_row': ('Table 8, the ten detectors at threshold 0.5' if group == 'detector' else
                           'Table 8, rows raw, floor, floor + earlier model (R1 at its preset 0.5158)'),
        })
    if {r['system'] for r in rows} != set(LABELS):
        raise ValueError('missing E8 systems')
    if len({(r['total_values'], r['harmless_total']) for r in rows}) != 1:
        raise ValueError('the panels require a common evaluation cohort')
    rows.sort(key=lambda r: (['layer', 'detector', 'reference'].index(r['group']),
                             r['system'] == 'floor+r1' if r['group'] == 'layer' else r['recovered'], r['system']))
    output = Path(__file__).with_name('attack.csv')
    with output.open('w', newline='', encoding='utf-8') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f'{len(rows)} E8 rows verified against committed tables -> {output.relative_to(ROOT)}')


def main():
    with tempfile.TemporaryDirectory(prefix='paper-attack-') as temporary:
        snapshot = Path(temporary)
        archive = subprocess.check_output(['git', 'archive', SCORER_COMMIT, 'ml/attack'], cwd=ROOT)
        with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
            for member in tar:
                target = snapshot / member.name
                target.resolve().relative_to(snapshot)
                if member.isfile():
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(tar.extractfile(member).read())
        generate(snapshot)


if __name__ == '__main__':
    main()

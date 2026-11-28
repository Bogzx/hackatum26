#!/usr/bin/env python3
"""Regenerate figure 9: python3 paper/data/make_loao.py (stdlib, offline).

Input schemas first committed at b7b6cc6; three-seed results at 56488c1
and 903d0a9 (the permission-dialog/Notes and Messaging folds).
Reads current committed E2 per-run CSV and both LOAO JSON files; new seeds are aggregated
automatically. CSV stores input hashes, means and observed seed ranges, not CIs.
"""
from collections import defaultdict
import csv
import hashlib
import json
import math
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / 'ml/loao/results'
APPS = {'oh_store': 'App Store', 'oh_settings': 'Settings', 'oh_files': 'Files', 'oh_contacts': 'Contacts',
        'oh_system': 'Permissions + Notes', 'oh_messages': 'Messaging'}


def summary(values):
    if not values or any(not math.isfinite(v) or not 0 <= v <= 1 for v in values):
        raise ValueError('expected finite AUCs in [0, 1]')
    return {'mean': f'{mean(values):.12g}', 'low': f'{min(values):.12g}',
            'high': f'{max(values):.12g}', 'seeds': len(values)}


def provenance(path):
    return {'source': str(path.relative_to(ROOT)), 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}


def main():
    groups, seen = defaultdict(list), set()
    e2 = RESULTS / 'e2.csv'
    with e2.open(newline='') as stream:
        for row in csv.DictReader(stream):
            key = (row['arch'], row['k'], row['seed'])
            if key in seen:
                raise ValueError(f'duplicate E2 run {key}')
            if row['arch'] not in ('D1', 'A1'):
                raise ValueError(f'unknown E2 model {row["arch"]}')
            seen.add(key)
            groups[(row['arch'], row['k'])].append(float(row['held_auc']))
    rows = []
    for (model, k), values in sorted(groups.items(), key=lambda item: (item[0][0], int(item[0][1].rstrip('g')), item[0][1].endswith('g'))):
        rows.append({'panel': 'e2', 'model': model, 'category': k, 'app': '',
                     **summary(values), 'harmless': '', 'personal': '', **provenance(e2)})
    for filename in ('loao.json', 'loao2.json'):
        path = RESULTS / filename
        for family, fold in json.loads(path.read_text()).items():
            for mode in ('seen', 'unseen'):
                runs = fold[mode]
                if len({r['run'] for r in runs}) != len(runs):
                    raise ValueError(f'duplicate LOAO run in {family} {mode}')
                counts = {(r['realdev']['harmless'], r['realdev']['personal']) for r in runs}
                if len(counts) != 1:
                    raise ValueError(f'realdev cohort changes across seeds in {family} {mode}')
                harmless, personal = counts.pop()
                rows.append({'panel': 'loao', 'model': mode,
                             'category': APPS.get(family, family.removeprefix('oh_').replace('_', ' ').title()),
                             'app': fold['app'], **summary([r['synthetic']['auc'] for r in runs]),
                             'harmless': harmless, 'personal': personal, **provenance(path)})
    if not rows:
        raise ValueError('no measured runs')
    output = Path(__file__).with_name('loao.csv')
    with output.open('w', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    print(f'{len(seen)} E2 runs -> {len(groups)} groups; {len(rows) - len(groups)} LOAO groups -> {output.relative_to(ROOT)}')


if __name__ == '__main__':
    main()

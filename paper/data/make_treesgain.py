"""Regenerate: python3 paper/data/make_treesgain.py --model <model.txt> (needs lightgbm==4.7.0 and numpy).

model.txt is the LightGBM native model of the pre-registered s100pc run, seed 0 (the trees bet, ml/bakeoff/trees):
gpu:/workspace/tpl-comms/runs/s100pc-all/model.txt, sha256 a8d717e2562d95a767b8793c06c649874386fb3d4c5583e6c8628b48aaf5465b.
Refuses any other file. Gain is LightGBM's split gain summed over all trees on the training data; it is not causal.
Writes paper/data/treesgain.csv, one row per feature group (column-name prefixes from ml/bakeoff/trees/features.ts
and siblings.ts). Groups with no column in this model (word prior, tree structure, geometry,
sibling repetition, same-string counts) are left out.
"""
import argparse
import csv
import hashlib
from pathlib import Path
import re

SHA256 = 'a8d717e2562d95a767b8793c06c649874386fb3d4c5583e6c8628b48aaf5465b'
OUT = Path(__file__).resolve().parent / 'treesgain.csv'
# First match wins, so the word-prior columns are taken out of the groups their prefixes belong to.
GROUPS = [
    ('Word prior (pi) of the candidate and its words', r'cand_pi|node_other_pi|.*_pi$|.*_pi_known$'),
    ('Candidate word identity', r'cand_word$'),
    ('Candidate shape, length, capitals', r'cand_(shape|len|allcaps)$'),
    ('Position inside its node', r'pos_'),
    ('Bag of words of its own node', r'bag_node'),
    ('Shapes of the tokens next to it', r'tok_.*_shape$'),
    ('Words next to it, first and last word of its node', r'tok_'),
    ('Counts and capitals of its node', r'node_'),
    ('Own node role and flags', r'st_'),
    ('Tree structure around the node', r'tree_'),
    ('Label and hint words', r'label_|hint_|bag_label'),
    ('Neighbour nodes before and after', r'nb_|bag_neigh'),
    ('Screen title and span types', r'gist_|bag_title'),
    ('Screen size, geometry, position', r'geo_|screen_|bag_screen'),
    ('Sibling repetition', r'sib_'),
    ('Same string elsewhere on the screen', r'same_'),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', required=True)
    a = ap.parse_args()
    raw = Path(a.model).read_bytes()
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise SystemExit('refusing: model.txt is not the pre-registered s100pc seed 0 model')
    import lightgbm as lgb
    if lgb.__version__ != '4.7.0':
        raise SystemExit(f'lightgbm 4.7.0 required, found {lgb.__version__}')
    booster = lgb.Booster(model_file=a.model)
    names = booster.feature_name()
    gain = booster.feature_importance('gain')
    split = booster.feature_importance('split')
    rows = {g: [0, 0.0, 0] for g, _ in GROUPS}
    for n, g_, s_ in zip(names, gain, split):
        for group, pattern in GROUPS:
            if re.match(pattern, n):
                rows[group][0] += 1
                rows[group][1] += float(g_)
                rows[group][2] += int(s_)
                break
        else:
            raise SystemExit(f'column {n} belongs to no group')
    total = sum(r[1] for r in rows.values())
    with OUT.open('w', newline='') as handle:
        handle.write(f'# Command: python3 paper/data/make_treesgain.py --model <model.txt>\n'
                     f'# Model sha256: {SHA256}; LightGBM {lgb.__version__}; gain is training-data split gain, not causal.\n')
        w = csv.writer(handle, lineterminator='\n')
        w.writerow(['group', 'n_columns', 'gain_share_pct', 'splits'])
        for group, (n, gsum, splits) in sorted(rows.items(), key=lambda kv: -kv[1][1]):
            if n == 0:  # a group of the feature set that this model does not contain
                continue
            w.writerow([group, n, f'{100 * gsum / total:.1f}', splits])


if __name__ == '__main__':
    main()

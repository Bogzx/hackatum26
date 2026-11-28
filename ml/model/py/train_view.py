"""Input views shared by train.py and predict.py (numpy only, no torch)."""

import numpy as np

PAD, SEP = 0, 2


def structure_off(ids: np.ndarray) -> np.ndarray:
    """Ablation A1: only CLS, the word's shape and position (s:, q:) and the node-text segment, packed from
    position 3 so the header's length (how many structure ids there were) leaks nothing; everything else
    (role, flags, parent, field kind, gist, label, neighbours) is gone."""
    out = np.full_like(ids, PAD)
    for i, row in enumerate(ids):
        seps = np.flatnonzero(row == SEP)
        first, second = seps[0], seps[1]
        packed = np.concatenate([row[0:3], row[first:second + 1]])
        out[i, :len(packed)] = packed
    return out

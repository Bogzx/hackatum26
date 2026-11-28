"""Same-string preference pairs (numpy only). A pair is two candidates of one word in two contexts; the ranking
loss asks the student to score the first above the second.

  judge pairs: ordered by the judge's log-odds, only where they differ by at least `gap`; weight min(diff, 6) / 6.
               The judge's per-word value is never a target: only which of the two contexts it puts higher.
  construction pairs (the control arm): the same candidates, ordered by the construction labels, only where they
               differ; weight 1.
"""

from __future__ import annotations

import numpy as np

CLIP = 20.0
FULL_WEIGHT_AT = 6.0


def logit(p: np.ndarray) -> np.ndarray:
    with np.errstate(divide="ignore"):
        return np.clip(np.log(p) - np.log1p(-p), -CLIP, CLIP)


def make_pairs(words: np.ndarray, value: np.ndarray, gap: float, partners: int, seed: int,
               max_weight_at: float = FULL_WEIGHT_AT) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """(higher, lower, weight): for every candidate, up to `partners` random others of the same word whose value
    differs by at least `gap`, ordered by value. Indices are into `words`/`value`."""
    rng = np.random.default_rng(seed)
    order = np.argsort(words, kind="stable")
    starts = np.flatnonzero(np.r_[True, words[order][1:] != words[order][:-1]])
    ends = np.r_[starts[1:], len(order)]
    hi, lo = [], []
    for s, e in zip(starts, ends):
        group = order[s:e]
        if len(group) < 2:
            continue
        other = group[rng.integers(0, len(group), size=(len(group), partners))]
        a = np.repeat(group, partners)
        b = other.ravel()
        d = value[a] - value[b]
        keep = np.abs(d) >= gap
        a, b, d = a[keep], b[keep], d[keep]
        hi.append(np.where(d > 0, a, b))
        lo.append(np.where(d > 0, b, a))
    if not hi:
        return np.zeros(0, np.int64), np.zeros(0, np.int64), np.zeros(0, np.float32)
    h, l = np.concatenate(hi), np.concatenate(lo)
    w = np.minimum(np.abs(value[h] - value[l]) / max_weight_at, 1.0).astype(np.float32)
    return h, l, w


def filter_pairs(hi: np.ndarray, lo: np.ndarray, w: np.ndarray, y: np.ndarray,
                 mode: str) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Judge pairs cut by the construction labels (y: 1, 0, or -1 for a real screen with no label).

      all     every judge pair
      differ  drop pairs of two equally labelled generated rows (the judge may still reverse a labelled pair)
      agree   keep only pairs the labels do not contradict and do not tie: the judge as a confidence weight
      real    keep only pairs with a real screen's candidate, where no construction label can say anything
    A pair with an unlabelled member has only the judge's opinion, so every mode keeps it.
    """
    if mode == "all":
        return hi, lo, w
    a, b = y[hi].astype(int), y[lo].astype(int)
    unlabelled = (a < 0) | (b < 0)
    if mode == "differ":
        keep = unlabelled | (a != b)
    elif mode == "real":
        keep = unlabelled
    elif mode == "agree":
        keep = unlabelled | (a > b)
    else:
        raise ValueError(f"unknown pair filter {mode!r}")
    return hi[keep], lo[keep], w[keep]

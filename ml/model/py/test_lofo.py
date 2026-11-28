import numpy as np
from lofo import PAIRS, REAL, auc, family_names, family_of, holdout_report, threshold_at
from templates import load_all


def test_every_registered_template_and_pair_screen_has_a_family():
    by_template = {t.name: t.family for t in load_all().values()}
    names = family_names()
    assert all(family_of(t, by_template) in names for t in by_template)
    assert family_of("pair_S", by_template) == PAIRS
    assert family_of("real_stock", by_template) == REAL


def test_holdout_threshold_comes_from_the_other_families_only():
    rng = np.random.default_rng(0)
    # other families: well separated; the held-out family: every negative scores high (a new layout fools the model)
    s_in = np.concatenate([rng.uniform(0.0, 0.4, 2000), rng.uniform(0.6, 1.0, 500)])
    y_in = np.array([0] * 2000 + [1] * 500)
    s_out = np.concatenate([rng.uniform(0.7, 1.0, 100), rng.uniform(0.6, 1.0, 50)])
    y_out = np.array([0] * 100 + [1] * 50)
    scores, labels = np.concatenate([s_in, s_out]), np.concatenate([y_in, y_out])
    held = np.array([False] * len(s_in) + [True] * len(s_out))
    rep = holdout_report(scores, labels, held)
    assert rep["n"] == 150 and rep["positives"] == 50
    op = rep["at_in_fpr"]["0.001"]
    assert op["threshold"] < 0.6
    assert op["fpr"] == 1.0


def pairwise_auc(scores, labels):
    pos, neg = scores[labels == 1], scores[labels == 0]
    return float(((pos[:, None] > neg[None, :]) + 0.5 * (pos[:, None] == neg[None, :])).mean())


def test_tied_scores_count_half_so_a_model_with_flat_scores_is_not_reported_as_perfect():
    flat = np.array([0.5, 0.5, 0.5, 0.5])
    assert auc(flat, np.array([0, 0, 1, 1])) == 0.5
    assert auc(flat, np.array([1, 1, 0, 0])) == 0.5
    rng = np.random.default_rng(0)
    for _ in range(20):
        s = rng.integers(0, 5, 200).astype(np.float32)  # a quantized or saturated model: many ties
        y = rng.integers(0, 2, 200)
        assert abs(auc(s, y) - pairwise_auc(s, y)) < 1e-12


def test_the_threshold_at_an_fpr_lets_through_exactly_the_negatives_that_fpr_allows():
    rng = np.random.default_rng(1)
    s = rng.uniform(0, 1, 1000).astype(np.float32)
    y = np.zeros(1000, int)
    for fpr, allowed in [(0.001, 1), (0.005, 5), (0.01, 10)]:
        assert int((s >= threshold_at(s, y, fpr)).sum()) == allowed
    tied = np.array([0.9, 0.9, 0.9] + [0.1] * 997, np.float32)  # a tie at the cut: none of it may pass
    assert int((tied >= threshold_at(tied, y, 0.002)).sum()) == 0

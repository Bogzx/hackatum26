import numpy as np
from lofo import PAIRS, REAL, family_names, family_of, holdout_report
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

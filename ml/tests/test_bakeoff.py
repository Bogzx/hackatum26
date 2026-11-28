import pytest

from bakeoff import preds, score

META = [{"id": "s:1", "start": 0, "end": 4, "label": 1, "family": "a"},
        {"id": "s:1", "start": 5, "end": 9, "label": 0, "family": "a"},
        {"id": "t:2", "start": 0, "end": 3, "label": 1, "family": "b"},
        {"id": "t:3", "start": 0, "end": 3, "label": 0, "family": "b"}]


def pred(scores: list[float]) -> dict:
    out: dict = {}
    for m, s in zip(META, scores):
        out.setdefault(m["id"], []).append({"start": m["start"], "end": m["end"], "score": s})
    return out


def test_a_bet_cannot_gain_pairs_by_leaving_candidates_out():
    p = pred([0.9, 0.1, 0.8, 0.2])
    del p["t:2"]
    with pytest.raises(SystemExit):
        score.aligned(META, p)


def test_heldout_ranks_each_family_on_its_own_and_ties_count_half():
    pooled, mean, per = score.heldout(META, pred([0.9, 0.1, 0.5, 0.5]))
    assert per == {"a": 1.0, "b": 0.5}
    assert mean == 0.75
    assert pooled == pytest.approx(0.875)


def test_node_pairs_ignore_word_pairs():
    pairs = [{"kind": "node", "a": {"id": "s:1", "start": 0, "end": 4}, "b": {"id": "t:3", "start": 0, "end": 3}},
             {"kind": "word", "a": {"id": "t:3", "start": 0, "end": 3}, "b": {"id": "s:1", "start": 0, "end": 4}}]
    acc, _, _, n = score.node_pairs(pairs, META, pred([0.9, 0.1, 0.8, 0.2]))
    assert (acc, n) == (1.0, 1)


def test_the_row_is_the_matched_one_not_the_fixed_threshold_one():
    table = """system            threshold        values leaked  nodes leaked  word-names leaked  harmless hidden  rate
floor (today)     -                4/76           4/56          3/7                88/571           15.4%
floor + m         0.5              1/76           1/56          0/7                200/571          35.0%
floor + m         0.848 (matched)  2/76           2/56          1/7                105/571          18.4%
"""
    assert score.parse_realdev(table, "floor + m") == {"threshold": "0.848", "leaked": "2/76", "wordnames": "1/7",
                                                       "harmless": "105/571"}
    assert score.parse_realdev(table, "floor (today)")["harmless"] == "88/571"


def test_a_detector_scores_a_candidate_by_the_best_span_that_overlaps_it():
    found = {"s:1": [{"start": 2, "end": 7, "score": 0.4}, {"start": 6, "end": 8, "score": 0.7}]}
    assert preds.candidate_scores(META, found) == [0.4, 0.7, 0.0, 0.0]

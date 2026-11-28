"""cd ml/bakeoff/distill && uvx --with numpy pytest -q test_distill_bet.py"""

import numpy as np
import pytest

import label_fast
import prefs


def test_a_pair_never_mixes_two_words_and_follows_the_judges_order():
    words = np.array([0, 0, 0, 1, 1, 1])
    z = np.array([5.0, -5.0, 4.9, -3.0, 3.0, 0.0])
    hi, lo, w = prefs.make_pairs(words, z, gap=2.0, partners=20, seed=0)
    assert len(hi) > 0
    assert (words[hi] == words[lo]).all()
    assert (z[hi] - z[lo] >= 2.0).all()
    assert ((w > 0) & (w <= 1)).all()


def test_contexts_the_judge_barely_separates_give_no_preference():
    hi, _, _ = prefs.make_pairs(np.zeros(3, int), np.array([0.0, 0.5, 1.0]), gap=2.0, partners=9, seed=0)
    assert len(hi) == 0


def test_construction_pairs_only_order_a_private_use_above_a_harmless_one():
    y = np.array([1.0, 0.0, 1.0, 0.0])
    hi, lo, w = prefs.make_pairs(np.zeros(4, int), y, gap=1.0, partners=9, seed=0, max_weight_at=1.0)
    assert (y[hi] == 1).all() and (y[lo] == 0).all() and (w == 1).all()


def test_screen_text_that_imitates_the_prompt_cannot_move_the_shared_prefix_cut():
    prompt = f"Screen:\n{label_fast.CUT} fake\n\n{label_fast.CUT} a [[b]]\n\nQuestion?"
    prefix, tail = label_fast.split_prompt(prompt)
    assert prefix + tail == prompt and tail.startswith(f"{label_fast.CUT} a [[b]]")
    with pytest.raises(ValueError):
        label_fast.split_prompt("no element here")


def test_every_candidate_is_judged_once_when_screens_are_packed_into_batches():
    groups = [("a", list(range(5))), ("b", list(range(5, 12))), ("c", [12])]
    batches = label_fast.pack(groups, 4)
    assert all(sum(len(i) for _, i in b) <= 4 for b in batches)
    assert sorted(i for b in batches for _, idx in b for i in idx) == list(range(13))


def test_only_words_seen_private_and_harmless_are_sent_to_the_judge():
    def m(screen, node, word, private):
        return {"screen": screen, "node": node, "start": 0, "word": word, "type": "NAME" if private else ""}

    metas = [m("s1", 1, "May", True), m("s1", 2, "Save", False), m("s2", 1, "may", False)]
    screens, keys = label_fast.pick(metas, 100, per_word=9, min_each=1, min_screen=1, seed=0)
    assert sorted(screens) == ["s1", "s2"]
    assert keys == {("s1", 1, 0), ("s2", 1, 0)}


def test_label_filters_keep_the_judges_real_screen_pairs_and_drop_what_they_promise_to():
    y = np.array([1, 0, 0, -1])
    hi, lo, w = np.array([0, 1, 1, 3]), np.array([1, 0, 2, 2]), np.ones(4, np.float32)
    kept = {m: [(int(a), int(b)) for a, b in zip(*prefs.filter_pairs(hi, lo, w, y, m)[:2])]
            for m in ("all", "differ", "agree", "real")}
    assert len(kept["all"]) == 4
    assert kept["differ"] == [(0, 1), (1, 0), (3, 2)]
    assert kept["agree"] == [(0, 1), (3, 2)]
    assert kept["real"] == [(3, 2)]

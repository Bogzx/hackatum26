"""Health templates: 50 screens each, labels consistent, no test or pairs value, both sides of same-string pairs."""

from collections import defaultdict

import pytest

import lexicon as L
from gen import Gen, make_pools
from templates import families, load_all

POOLS = make_pools(1234)
LANGS = ["en", "de", "pl"]
REGISTRY = load_all()
NAMES = families()["health"]


def build(name: str, n: int = 50, seed: int = 11) -> list:
    g = Gen(seed, POOLS)
    out = []
    for i in range(n):
        g.lang = LANGS[i % 3]
        out.append(REGISTRY[name].fn(g))
    return out


def labelled_text(screen) -> list[str]:
    texts = {n["id"]: n["text"] for n in screen.nodes}
    return [texts[v["node"]][v["start"] : v["end"]] for v in screen.values]


@pytest.mark.parametrize("name", NAMES)
def test_labels_point_at_whole_values_inside_a_well_formed_tree(name):
    for s in build(name):
        assert [n["id"] for n in s.nodes] == list(range(len(s.nodes)))
        assert all(n["parent"] < n["id"] for n in s.nodes)
        spans = defaultdict(list)
        for v in s.values:
            t = s.nodes[v["node"]]["text"]
            piece = t[v["start"] : v["end"]]
            assert piece and piece == piece.strip() and 0 <= v["start"] < v["end"] <= len(t), (v, t)
            spans[v["node"]].append((v["start"], v["end"]))
        for found in spans.values():
            found.sort()
            assert all(a[1] <= b[0] for a, b in zip(found, found[1:])), found


@pytest.mark.parametrize("name", NAMES)
def test_no_test_or_pairs_value_is_on_a_screen_or_labelled(name):
    screen_block = L.block_pattern(identifying_only=True)
    value_block = L.block_pattern()
    for s in build(name):
        assert not [n for n in s.nodes if screen_block.search(n["text"]) or screen_block.search(n["hint"])]
        names = [p for p, v in zip(labelled_text(s), s.values) if v["type"] in ("NAME", "ORG", "ADDRESS")]
        assert not [p for p in names if value_block.search(p)]


@pytest.mark.parametrize("name", NAMES)
def test_every_template_shows_unlabelled_chrome(name):
    for s in build(name):
        labelled = {v["node"] for v in s.values}
        assert [n for n in s.nodes if n["text"] and n["id"] not in labelled]


def test_same_seed_gives_the_same_screens():
    for name in NAMES:
        assert [s.nodes for s in build(name, 20, 3)] == [s.nodes for s in build(name, 20, 3)]


def test_the_same_string_is_personal_in_one_slot_and_harmless_in_another():
    g = Gen(5, POOLS)
    personal: set[str] = set()
    harmless: set[str] = set()
    for i in range(300):
        g.lang = "en"
        s = REGISTRY[["health_leaderboard", "health_policy", "health_class_schedule"][i % 3]].fn(g)
        personal.update(labelled_text(s))
        labelled = {v["node"] for v in s.values}
        for n in s.nodes:
            if n["id"] not in labelled:
                harmless.add(n["text"])
    assert len(personal & harmless) >= 5

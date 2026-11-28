"""Family "forms": labels line up with the text, no listed value gets into a screen, the slot decides the label."""

import json
from functools import lru_cache

import lexicon as L
from gen import Gen, make_pools
from templates import REGISTRY, families

POOLS = make_pools(1234)
NAMES = families()["forms"]
PER_TEMPLATE = 50


@lru_cache
def built(seed: int = 11) -> list[dict]:
    """PER_TEMPLATE screens of every template in each language's turn, resampled like Gen.screen when blocked."""
    g = Gen(seed, POOLS)
    out = []
    for i in range(PER_TEMPLATE):
        for name in NAMES:
            g.lang = ["en", "de", "pl"][i % 3]
            for _ in range(50):
                s = REGISTRY[name].fn(g)
                if g.ok(s.nodes):
                    break
            else:
                raise AssertionError(f"{name}: no unblocked screen in 50 tries")
            out.append({"template": name, "lang": g.lang, "nodes": s.nodes, "values": s.values})
    return out


def test_labels_inside_one_node_never_overlap():
    for s in built():
        spans: dict[int, int] = {}
        for v in sorted(s["values"], key=lambda v: (v["node"], v["start"])):
            assert v["start"] >= spans.get(v["node"], 0), (s["template"], v, s["nodes"][v["node"]]["text"])
            spans[v["node"]] = v["end"]


def test_each_template_has_personal_values_and_unlabelled_chrome():
    for name in NAMES:
        mine = [s for s in built() if s["template"] == name]
        if name != "app_permissions":  # a list of apps holds nobody's data
            assert any(s["values"] for s in mine), name
        assert all(any(n["text"] and n["id"] not in {v["node"] for v in s["values"]} for n in s["nodes"])
                   for s in mine), name


def test_no_listed_value_or_held_out_word_gets_into_a_screen():
    identifying, any_value = L.block_pattern(identifying_only=True), L.block_pattern()
    for s in built():
        for n in s["nodes"]:
            assert not identifying.search(n["text"]) and not identifying.search(n["hint"]), (s["template"], n)
        for v in s["values"]:
            piece = s["nodes"][v["node"]]["text"][v["start"]:v["end"]]
            if v["type"] in ("NAME", "ORG", "ADDRESS"):
                assert not any_value.search(piece), (s["template"], piece)
                assert not any(w.lower().strip(".,'’") in POOLS.unseen for w in piece.replace("-", " ").split()), piece


def test_the_same_string_is_personal_in_one_slot_and_harmless_in_another():
    personal: set[str] = set()
    harmless: set[str] = set()
    for s in built():
        labelled = {v["node"] for v in s["values"]}
        personal |= {s["nodes"][v["node"]]["text"][v["start"]:v["end"]] for v in s["values"]
                     if v["type"] in ("NAME", "ORG")}
        harmless |= {n["text"] for n in s["nodes"] if n["id"] not in labelled}
    assert len(personal & harmless) >= 10


def test_same_seed_gives_the_same_screens():
    a = built(3)
    built.cache_clear()
    assert json.dumps(a, sort_keys=True) == json.dumps(built(3), sort_keys=True)

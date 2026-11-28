"""Shop family checks beyond test_templates.py (which covers building, label bounds and the overlap gates): every
language, the held-out words, determinism, and one string on both sides of the label."""

import json

import pytest

from gen import Gen, make_pools
from templates import families, load_all
from templates.shop import UI, WORDS

POOLS = make_pools(1234)
NAMES = families()["shop"]


def build(name: str, n: int, lang: str, seed: int = 7) -> list[dict]:
    """n screens of one template in one language; like Gen.screen, a screen the block list hits is redrawn."""
    g = Gen(seed, POOLS, templates=[name])
    out = []
    for i in range(n):
        g.lang = lang
        for _ in range(50):
            s = load_all()[name].fn(g)
            if g.ok(s.nodes):
                break
        else:
            raise AssertionError(f"{name}: no unblocked screen in 50 tries")
        out.append({"screen": f"{name}-{i}", "raw": {"nodes": s.nodes}, "values": s.values})
    return out


@pytest.mark.parametrize("lang", ["en", "de", "pl"])
@pytest.mark.parametrize("name", NAMES)
def test_template_builds_in_each_language_and_no_held_out_word_is_a_positive(name, lang):
    screens = build(name, 50, lang)
    if name != "shop_catalogue":  # public products and prices: a catalogue holds nobody's data
        assert any(s["values"] for s in screens)
    for s in screens:
        for v in s["values"]:
            piece = s["raw"]["nodes"][v["node"]]["text"][v["start"]:v["end"]]
            words = piece.replace("-", " ").split()
            assert not any(w.lower().strip(".,'’") in POOLS.unseen for w in words), (s["screen"], v)


def test_same_seed_gives_the_same_screens():
    for name in NAMES:
        assert json.dumps(build(name, 6, "en")) == json.dumps(build(name, 6, "en"))


def test_every_language_has_the_same_word_groups_and_ui_strings():
    for lang in ("de", "pl"):
        assert WORDS[lang].keys() == WORDS["en"].keys()
        assert UI[lang].keys() == UI["en"].keys()


def test_one_name_or_firm_string_is_private_in_one_slot_and_harmless_in_another():
    # Without this the model can learn "this string is private" and never needs the slot.
    private: set[str] = set()
    harmless: set[str] = set()
    for name in NAMES:
        for s in build(name, 600, "en"):
            labelled = {v["node"] for v in s["values"]}
            for v in s["values"]:
                if v["type"] in ("NAME", "ORG"):
                    private.add(s["raw"]["nodes"][v["node"]]["text"][v["start"]:v["end"]])
            harmless.update(n["text"] for n in s["raw"]["nodes"] if n["id"] not in labelled)
    assert len(private & harmless) >= 20

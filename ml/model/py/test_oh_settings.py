"""oh_settings checks beyond test_templates.py (which covers building, label bounds and the overlap gates): every
language, the held-out words, determinism, the stock chrome R1 hid, and one string on both sides of the label."""

import json

import pytest

from gen import Gen, make_pools
from templates import families, load_all
from templates.oh_settings import T

POOLS = make_pools(1234)
NAMES = families()["oh_settings"]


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


def piece(screen: dict, v: dict) -> str:
    return screen["raw"]["nodes"][v["node"]]["text"][v["start"]:v["end"]]


@pytest.mark.parametrize("lang", ["en", "de", "pl"])
@pytest.mark.parametrize("name", NAMES)
def test_template_builds_in_each_language_with_whole_word_labels_and_no_held_out_positive(name, lang):
    screens = build(name, 50, lang)
    assert any(s["values"] for s in screens) or name in ("ohset_language", "ohset_sounds", "ohset_notifications",
                                                         "ohset_apps", "ohset_storage")
    for s in screens:
        for v in s["values"]:
            text = s["raw"]["nodes"][v["node"]]["text"]
            value = piece(s, v)
            assert value and value == value.strip(), (s["screen"], v, text)
            assert not text[:v["start"]][-1:].isalnum() and not text[v["end"]:][:1].isalnum(), (v, text)
            words = value.replace("-", " ").split()
            assert not any(w.lower().strip(".,'’") in POOLS.unseen for w in words), (s["screen"], v)


def test_same_seed_gives_the_same_screens():
    for name in NAMES:
        assert json.dumps(build(name, 6, "en")) == json.dumps(build(name, 6, "en"))


def test_every_string_has_all_three_languages():
    assert all(set(v) == {"en", "de", "pl"} and all(v.values()) for v in T.values())


def test_the_stock_chrome_the_model_hid_is_shown_here_as_harmless():
    # R1 hid these words on real Settings screens; the family is only worth training on if they occur unlabelled.
    harmless: set[str] = set()
    for name in NAMES:
        for s in build(name, 300, "en"):
            labelled = {v["node"] for v in s["values"]}
            harmless.update(n["text"] for n in s["raw"]["nodes"] if n["id"] not in labelled)
    wanted = {"Favorites", "Contacts", "English", "Sounds", "Ringer", "Notifications", "WLAN", "Advanced", "Default",
              "Personal", "Tester", "CI"}
    assert wanted <= harmless
    assert any("Chinese" in t for t in harmless)
    assert any(t.endswith(" KB") for t in harmless) and any(t.endswith(" MB") for t in harmless)


def test_one_name_or_firm_string_is_private_in_one_slot_and_harmless_in_another():
    # Without this the model can learn "this string is private" and never needs the slot.
    private: set[str] = set()
    harmless: set[str] = set()
    for name in NAMES:
        for s in build(name, 600, "en"):
            labelled = {v["node"] for v in s["values"]}
            private.update(piece(s, v) for v in s["values"] if v["type"] == "NAME")
            harmless.update(n["text"] for n in s["raw"]["nodes"] if n["id"] not in labelled)
    assert len(private & harmless) >= 20

"""The comms family: labels by construction, no test or pairs value, hard negatives stay unlabelled."""

import json

import lexicon as L
import pytest
from gen import Gen, Screen, make_pools
from templates import comms, families

POOLS = make_pools(1234)
LANGS = ["en", "de", "pl"]


NAMES = families()["comms"]


def build(name: str, n: int = 50, seed: int = 11) -> list[Screen]:
    g = Gen(seed, POOLS, templates=[name])
    out = []
    for i in range(n):
        r = g.screen(i)
        out.append(Screen(r["raw"]["app"], r["raw"]["nodes"], r["values"]))
    return out


SCREENS = {name: build(name) for name in NAMES}


def labelled_pieces(s):
    return [(s.nodes[v["node"]]["text"][v["start"] : v["end"]], v) for v in s.values]


@pytest.mark.parametrize("name", NAMES)
def test_labels_cover_whole_nonblank_values_inside_their_node(name):
    for s in SCREENS[name]:
        assert [n["id"] for n in s.nodes] == list(range(len(s.nodes)))
        assert all(-1 <= n["parent"] < n["id"] for n in s.nodes)
        ends: dict[int, int] = {}
        for piece, v in sorted(labelled_pieces(s), key=lambda p: (p[1]["node"], p[1]["start"])):
            assert piece and piece == piece.strip(), (name, v, s.nodes[v["node"]]["text"])
            assert v["start"] >= ends.get(v["node"], 0), (name, "overlapping labels", v)
            ends[v["node"]] = v["end"]


@pytest.mark.parametrize("name", NAMES)
def test_every_template_shows_personal_and_harmless_text(name):
    screens = SCREENS[name]
    assert any(v["type"] in ("NAME", "ORG") for s in screens for v in s.values)
    for s in screens:
        labelled = {v["node"] for v in s.values}
        assert any(n["text"] and n["id"] not in labelled for n in s.nodes)


@pytest.mark.parametrize("name", NAMES)
def test_no_test_or_pairs_value_and_no_held_out_word_is_a_positive(name):
    any_value, identifying = L.block_pattern(), L.block_pattern(identifying_only=True)
    for s in SCREENS[name]:
        for n in s.nodes:
            assert not identifying.search(n["text"]) and not identifying.search(n["hint"]), n["text"]
        for piece, v in labelled_pieces(s):
            if v["type"] in ("NAME", "ORG", "ADDRESS"):
                assert not any_value.search(piece), piece
                words = piece.replace("-", " ").split()
                assert not any(w.lower().strip(".,'’") in POOLS.unseen for w in words), piece


def test_the_same_string_is_private_in_one_slot_and_harmless_in_another():
    with_pair = set()
    for name, screens in SCREENS.items():
        for s in screens:
            labelled = {v["node"] for v in s.values}
            private = {piece for piece, v in labelled_pieces(s) if v["type"] in ("NAME", "ORG")}
            if any(n["text"] in private and n["id"] not in labelled for n in s.nodes):
                with_pair.add(name)
    assert {"mail_list", "mail_message", "social_profile", "recipient_picker"} <= with_pair, with_pair


def test_status_words_tabs_and_buttons_are_never_labelled():
    chrome = set()
    for words in (
        comms.CALL_STATES,
        comms.CALL_FILTERS,
        comms.DAYS,
        comms.TILES,
        comms.MAIL_TABS,
        comms.CHAT_STATES,
        comms.NOTE_ACTIONS,
        comms.GROUPS,
    ):
        for per_lang in words:
            chrome.update(per_lang)
    seen = set()
    for screens in SCREENS.values():
        for s in screens:
            for piece, v in labelled_pieces(s):
                assert piece not in chrome, (piece, v)
            seen.update(n["text"] for n in s.nodes if n["text"] in chrome)
    assert {"Outgoing", "Verpasst"} <= seen
    assert len(seen) > 100, len(seen)


def test_same_seed_gives_the_same_screens():
    def dump(seed):
        return [json.dumps([s.nodes, s.values]) for name in NAMES for s in build(name, 6, seed)]

    assert dump(3) == dump(3)

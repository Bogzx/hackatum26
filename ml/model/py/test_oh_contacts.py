"""The oh_contacts family: labels by construction, personal slots are labelled, stock chrome never is, no test or
pairs value. A wrong label here teaches the reviewer to hide the stock Contacts app's own words, or to show a
contact's name or number."""

import json
import re

import lexicon as L
import pytest
from gen import Gen, make_pools
from templates import families, oh_contacts

POOLS = make_pools(1234)
NAMES = families()["oh_contacts"]


def build(name: str, n: int = 50, seed: int = 11) -> list[dict]:
    g = Gen(seed, POOLS, templates=[name])
    return [g.screen(i) for i in range(n)]


SCREENS = {name: build(name) for name in NAMES}


def nodes(s):
    return s["raw"]["nodes"]


def pieces(s):
    return [(nodes(s)[v["node"]]["text"][v["start"] : v["end"]], v) for v in s["values"]]


@pytest.mark.parametrize("name", NAMES)
def test_labels_cover_whole_values_inside_their_node_without_overlap(name):
    for s in SCREENS[name]:
        assert [n["id"] for n in nodes(s)] == list(range(len(nodes(s))))
        assert all(-1 <= n["parent"] < n["id"] for n in nodes(s))
        end: dict[int, int] = {}
        for piece, v in sorted(pieces(s), key=lambda p: (p[1]["node"], p[1]["start"])):
            assert piece and piece == piece.strip(), (name, v)
            assert v["start"] >= end.get(v["node"], 0), (name, "overlapping labels", v)
            end[v["node"]] = v["end"]


@pytest.mark.parametrize("name", NAMES)
def test_every_template_shows_personal_and_harmless_text(name):
    assert any(v["type"] in ("NAME", "PHONE") for s in SCREENS[name] for v in s["values"])
    for s in SCREENS[name]:
        labelled = {v["node"] for v in s["values"]}
        assert any(n["text"] and n["id"] not in labelled for n in nodes(s))


def test_every_filled_name_and_phone_field_is_labelled():
    seen = 0
    for s in SCREENS["ohc_contact_new"]:
        labelled = {v["node"]: v["type"] for v in s["values"]}
        for n in nodes(s):
            slot = {
                "Name": "NAME",
                "Imię i nazwisko": "NAME",
                "Phone number": "PHONE",
                "Telefonnummer": "PHONE",
                "Numer telefonu": "PHONE",
            }.get(n["hint"])
            if slot and n["text"]:
                seen += 1
                assert labelled.get(n["id"]) == slot, n
    assert seen > 20


@pytest.mark.parametrize("name", NAMES)
def test_no_test_or_pairs_value_and_no_held_out_word_is_a_positive(name):
    any_value, identifying = L.block_pattern(), L.block_pattern(identifying_only=True)
    for s in SCREENS[name]:
        for n in nodes(s):
            assert not identifying.search(n["text"]) and not identifying.search(n["hint"]), n["text"]
        for piece, v in pieces(s):
            if v["type"] in ("NAME", "ORG", "ADDRESS"):
                assert not any_value.search(piece), piece
                words = piece.replace("-", " ").split()
                assert not any(w.lower().strip(".,'’") in POOLS.unseen for w in words), piece


def test_stock_chrome_is_shown_and_never_labelled():
    chrome = set()
    for words in (
        oh_contacts.TABS,
        oh_contacts.STATES,
        oh_contacts.PHONE_LABELS,
        oh_contacts.DETAIL_ROWS,
        oh_contacts.PERMISSION_BUTTONS,
        oh_contacts.EMPTY_FIELDS,
        oh_contacts.CALL_TABS,
        oh_contacts.NO_CONTACTS,
    ):
        for per_lang in words:
            chrome.update(per_lang)
    seen = set()
    for screens in SCREENS.values():
        for s in screens:
            for piece, v in pieces(s):
                assert piece not in chrome, (piece, v)
            seen.update(n["text"] for n in nodes(s) if n["text"] in chrome)
    assert {"Favorites", "Contacts", "Outgoing", "Allow", "Deny", "Default", "More", "Mobile"} <= seen


def test_keypad_digits_clock_and_letter_index_are_never_labelled():
    for screens in SCREENS.values():
        for s in screens:
            for v in s["values"]:
                n = nodes(s)[v["node"]]
                assert nodes(s)[n["parent"]]["role"] not in ("GridItem", "AlphabetIndexer", "Flex") or not re.fullmatch(
                    r"[0-9A-Z#*:]{1,2}", n["text"]
                ), n


def test_the_same_string_is_private_in_one_slot_and_harmless_in_another():
    with_pair = set()
    for name, screens in SCREENS.items():
        for s in screens:
            labelled = {v["node"] for v in s["values"]}
            private = {piece for piece, v in pieces(s) if v["type"] in ("NAME", "ORG")}
            if any(n["text"] in private and n["id"] not in labelled for n in nodes(s)):
                with_pair.add(name)
    assert {"ohc_favorites", "ohc_contact_detail", "ohc_picker", "ohc_groups", "ohc_manage"} <= with_pair, with_pair


def test_same_seed_gives_the_same_screens():
    def dump(seed):
        return [json.dumps(build(name, 6, seed)) for name in NAMES]

    assert dump(3) == dump(3)

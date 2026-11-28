"""Family "oh_system": every language builds, the slot decides the label."""

import json

import pytest

from gen import Gen, make_pools
from templates import REGISTRY, families

POOLS = make_pools(1234)
NAMES = families()["oh_system"]


def build(name: str, n: int, lang: str, seed: int = 7) -> list[dict]:
    """n screens of one template in one language; like Gen.screen, a screen the block list hits is redrawn."""
    g = Gen(seed, POOLS, templates=[name])
    out = []
    for _ in range(n):
        g.lang = lang
        for _ in range(50):
            s = REGISTRY[name].fn(g)
            if g.ok(s.nodes):
                break
        else:
            raise AssertionError(f"{name}: no unblocked screen in 50 tries")
        out.append({"nodes": s.nodes, "values": s.values})
    return out


def pieces(s: dict) -> list[tuple[str, str]]:
    return [(v["type"], s["nodes"][v["node"]]["text"][v["start"]:v["end"]]) for v in s["values"]]


@pytest.mark.parametrize("lang", ["en", "de", "pl"])
@pytest.mark.parametrize("name", NAMES)
def test_labels_stay_inside_their_node_never_overlap_and_no_held_out_word_is_a_positive(name, lang):
    screens = build(name, 50, lang)
    if name != "oh_launcher_folder":  # a folder of apps holds nobody's data
        assert any(s["values"] for s in screens)
    for s in screens:
        end: dict[int, int] = {}
        for v in sorted(s["values"], key=lambda v: (v["node"], v["start"])):
            piece = s["nodes"][v["node"]]["text"][v["start"]:v["end"]]
            assert piece and piece == piece.strip(), (name, v)
            assert v["start"] >= end.get(v["node"], 0), (name, v)
            end[v["node"]] = v["end"]
            words = piece.replace("-", " ").split()
            assert not any(w.lower().strip(".,'’") in POOLS.unseen for w in words), (name, v, piece)


def test_buttons_tiles_and_folder_contents_are_never_labelled_as_personal():
    # The real-screen false positives this family exists for: buttons, tiles, app and folder labels.
    for lang in ("en", "de", "pl"):
        for name in NAMES:
            for s in build(name, 100, lang):
                tiles = {n["id"] for n in s["nodes"] if n["role"] in ("Column", "GridItem")}
                for v in s["values"]:
                    n = s["nodes"][v["node"]]
                    assert n["role"] != "Button", (name, n)
                    if name in ("oh_launcher_folder", "oh_quick_settings"):
                        assert n["parent"] not in tiles, (name, n)


def test_a_toast_and_its_child_carry_the_same_labels():
    for s in build("oh_toast", 200, "en"):
        outer = next(n for n in s["nodes"] if n["role"] == "Toast")
        child = next(n for n in s["nodes"] if n["parent"] == outer["id"])
        spans = {i: [(v["start"], v["end"], v["type"]) for v in s["values"] if v["node"] == i]
                 for i in (outer["id"], child["id"])}
        assert child["text"] == outer["text"] and spans[outer["id"]] == spans[child["id"]]


def test_one_name_or_firm_string_is_private_in_one_slot_and_harmless_in_another():
    # Without this the model can learn "this string is private" and never needs the slot.
    g = Gen(9, POOLS, templates=NAMES)
    private: set[str] = set()
    harmless: set[str] = set()
    for i in range(1500):
        rec = g.screen(i)
        s = {"nodes": rec["raw"]["nodes"], "values": rec["values"]}
        labelled = {v["node"] for v in s["values"]}
        private |= {p for t, p in pieces(s) if t in ("NAME", "ORG")}
        harmless |= {n["text"] for n in s["nodes"] if n["id"] not in labelled}
    assert len(private & harmless) >= 20


def test_same_seed_gives_the_same_screens():
    for name in NAMES:
        assert json.dumps(build(name, 6, "en")) == json.dumps(build(name, 6, "en"))


RELATIVE = ("today", "yesterday", "tomorrow", "now", "just now", "heute", "gestern", "morgen", "jetzt", "dzisiaj",
            "dziś", "wczoraj", "jutro", "teraz", "今天", "昨天", "明天")
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "montag", "dienstag",
            "mittwoch", "donnerstag", "freitag", "samstag", "sonntag", "poniedziałek", "wtorek", "środa",
            "czwartek", "piątek", "sobota", "niedziela")


def test_a_date_label_never_covers_a_relative_word_or_a_weekday_header():
    # Labelling rules: relative words and weekday names are not DATE; labelling them teaches hiding chrome.
    for lang in ("en", "de", "pl"):
        for name in NAMES:
            for s in build(name, 200, lang):
                for typ, piece in pieces(s):
                    if typ == "DATE":
                        low = piece.lower()
                        assert not low.startswith(RELATIVE), (name, piece)
                        assert not any(day in low for day in WEEKDAYS), (name, piece)


def test_the_system_clock_and_todays_date_header_carry_no_label():
    # The phone's own clock and date are chrome. These screens draw them directly under the root or status bar.
    for lang in ("en", "de", "pl"):
        for name in ("oh_lock_screen", "oh_launcher_home", "oh_notification_shade", "oh_quick_settings"):
            for s in build(name, 200, lang):
                bars = {n["id"] for n in s["nodes"] if n["role"] in ("WindowScene", "Flex")}
                for v in s["values"]:
                    n = s["nodes"][v["node"]]
                    if v["type"] == "DATE":
                        assert n["parent"] != 0 and n["parent"] not in bars, (name, n)

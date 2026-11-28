"""Family `oh_calendar`: labels by construction, calendar and clock chrome unlabelled, the same string private in one
slot and harmless in another, and the overlap gates (test set, pairs set, dev set) on 50 screens each."""

import json
import re
import subprocess
from pathlib import Path

import pytest

from gen import Gen, make_pools
from templates import families

EVAL = Path(__file__).resolve().parents[3] / "eval"
POOLS = make_pools(1234)
NAMES = families()["oh_calendar"]
PERSONAL = ["oh_calendar_agenda", "oh_calendar_birthdays", "oh_calendar_event"]


def build(name: str, n: int = 50, seed: int = 5) -> list[dict]:
    g = Gen(seed, POOLS, templates=[name])
    return [g.screen(i) for i in range(n)]


@pytest.fixture(scope="module")
def built() -> dict[str, list[dict]]:
    return {name: build(name) for name in NAMES}


def pieces(s: dict) -> list[tuple[str, str]]:
    texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
    return [(texts[v["node"]][v["start"]:v["end"]], v["type"]) for v in s["values"]]


def test_the_family_has_eight_to_twelve_templates():
    assert 8 <= len(NAMES) <= 12


@pytest.mark.parametrize("name", NAMES)
def test_every_label_covers_its_value_and_the_tree_is_well_formed(name, built):
    assert len(built[name]) == 50
    for s in built[name]:
        nodes = s["raw"]["nodes"]
        assert all(n["id"] == i and n["parent"] < i for i, n in enumerate(nodes)), s["screen"]
        spans: dict[int, list[tuple[int, int]]] = {}
        for v, (piece, _) in zip(s["values"], pieces(s)):
            assert piece and piece == piece.strip(), (s["screen"], v)
            spans.setdefault(v["node"], []).append((v["start"], v["end"]))
        for found in spans.values():  # overlapping labels would give one word two answers
            found.sort()
            assert all(a[1] <= b[0] for a, b in zip(found, found[1:])), s["screen"]


@pytest.mark.parametrize("name", PERSONAL)
def test_the_users_own_schedule_is_labelled_on_every_personal_screen(name, built):
    for s in built[name]:
        assert s["values"], s["screen"]


def test_a_new_event_labels_guests_and_the_private_place():
    types = {t for s in build("oh_calendar_event_form", 200) for _, t in pieces(s)}
    assert {"NAME", "ADDRESS", "DATE", "EMAIL", "ORG"} <= types


def test_holidays_hours_tabs_reminders_and_alarm_chrome_are_never_labelled(built):
    chrome = re.compile(r"^(?:Month|Week|Day|Schedule|Alarm|World clock|Stopwatch|Timer|Public holiday|"
                        r"Christmas Day|Easter Monday|Beijing|London|Every week|10 minutes before|Today|Save)$")
    seen = 0
    for name, screens in built.items():
        for s in screens:
            marked = {v["node"] for v in s["values"]}
            for n in s["raw"]["nodes"]:
                if chrome.search(n["text"]):
                    seen += 1
                    assert n["id"] not in marked, (s["screen"], n["text"])
    assert seen > 500


def test_weekdays_and_relative_words_stay_outside_every_date_label():
    lead = re.compile(
        r"(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|Mo|Di|Mi|Do|Fr|Sa|So|"
        r"Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag|pon|wt|śr|czw|pt|sob|niedz|poniedziałek|"
        r"wtorek|środa|czwartek|piątek|sobota|niedziela|today|tomorrow|yesterday|heute|morgen|gestern|dzisiaj|"
        r"dziś|jutro|wczoraj)(?!\w)", re.IGNORECASE)
    dates, written = 0, set()
    for name in NAMES:
        for s in build(name, 200, seed=11):
            texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
            for v, (piece, typ) in zip(s["values"], pieces(s)):
                if typ == "DATE":
                    dates += 1
                    assert not lead.match(piece), (s["screen"], piece)
                    if lead.match(texts[v["node"]]):
                        written.add(s["lang"])
    assert dates > 1000 and written == {"en", "de", "pl"}  # the weekday is still on screen, outside the label


def test_the_hour_ruler_is_never_labelled():
    seen = 0
    for s in build("oh_calendar_timeline"):
        marked = {v["node"] for v in s["values"]}
        nodes = s["raw"]["nodes"]
        for n in nodes:
            if re.fullmatch(r"\d\d:00", n["text"]) and nodes[n["parent"]]["role"] == "Scroll":
                seen += 1
                assert n["id"] not in marked, (s["screen"], n["text"])
    assert seen > 200


def test_a_persons_name_is_also_part_of_a_public_holiday_on_the_same_screen():
    found = False
    for s in build("oh_calendar_birthdays", 100):
        marked = {v["node"] for v in s["values"]}
        public = " ".join(n["text"] for n in s["raw"]["nodes"] if n["id"] not in marked)
        found |= any(t == "NAME" and re.search(rf"(?:St\. {re.escape(p)}'s Day|Sankt-{re.escape(p)}-Tag|"
                                               rf"św\. {re.escape(p)})", public) for p, t in pieces(s))
    assert found


@pytest.mark.parametrize("seed", [1, 2, 3])
def test_no_labelled_value_holds_a_listed_value_or_a_held_out_word(seed):
    g = Gen(seed, POOLS, templates=NAMES)
    for s in (g.screen(i) for i in range(1500)):
        for piece, typ in pieces(s):
            if typ in ("NAME", "ORG", "ADDRESS"):
                assert not g.block.search(piece), (s["screen"], piece)
                words = piece.replace("-", " ").replace("/", " ").split()
                assert not any(w.lower().strip(".,'’") in POOLS.unseen for w in words), (s["screen"], piece)


def test_no_calendar_screen_holds_a_test_pairs_or_dev_set_value(tmp_path, built):
    if not (EVAL / "node_modules").exists():
        pytest.skip("eval/node_modules missing: cd eval && npm ci")
    f = tmp_path / "oh_calendar.jsonl"
    with open(f, "w", encoding="utf-8") as fh:
        for screens in built.values():
            for s in screens:
                fh.write(json.dumps(s, ensure_ascii=False) + "\n")
    sources = str(Path(__file__).parent / "templates" / "oh_calendar.py")
    for args in (["testset:overlap", "--"], ["pairs:overlap", "--"], ["testset:overlap", "--", "--dir", "realdev"]):
        r = subprocess.run(["npm", "run", "-s", *args, str(f), sources], cwd=EVAL, capture_output=True, text=True)
        assert r.returncode == 0, (args, r.stdout[-2000:], r.stderr[-2000:])

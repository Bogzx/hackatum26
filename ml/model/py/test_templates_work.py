"""Work templates (jobs and education), beyond the registry's per-template checks: determinism, no listed value as
a generated name, and both sides of the same-string pairs."""

import pytest

import lexicon as L
from gen import Gen, make_pools
from templates import families, load_all

POOLS = make_pools(1234)
REGISTRY = load_all()
NAMES = families()["work"]


def build(name: str, n: int = 50, seed: int = 11) -> list:
    g = Gen(seed, POOLS)
    out = []
    for i in range(n):
        g.lang = ["en", "de", "pl"][i % 3]
        out.append(REGISTRY[name].fn(g))
    return out


def labelled_text(screen) -> list[tuple[str, str]]:
    texts = {n["id"]: n["text"] for n in screen.nodes}
    return [(v["type"], texts[v["node"]][v["start"] : v["end"]]) for v in screen.values]


@pytest.mark.parametrize("name", NAMES)
def test_every_language_has_labelled_spans_that_do_not_overlap_and_chrome_beside_them(name):
    screens = build(name)
    assert sum(1 for s in screens if s.values) >= 45  # a blank form has nothing to label
    for s in screens:
        assert [n for n in s.nodes if n["text"] and n["id"] not in {v["node"] for v in s.values}]
        found = sorted((v["node"], v["start"], v["end"]) for v in s.values)
        assert all(a[0] != b[0] or a[2] <= b[1] for a, b in zip(found, found[1:])), found


@pytest.mark.parametrize("name", NAMES)
def test_no_listed_value_becomes_a_name_firm_or_address(name):
    block = L.block_pattern()
    for s in build(name):
        assert not [p for t, p in labelled_text(s) if t in ("NAME", "ORG", "ADDRESS") and block.search(p)]


def test_same_seed_gives_the_same_screens():
    for name in NAMES:
        assert [s.nodes for s in build(name, 20, 3)] == [s.nodes for s in build(name, 20, 3)]


def test_the_same_string_is_personal_in_one_slot_and_harmless_in_another():
    g = Gen(5, POOLS)
    personal: set[str] = set()
    harmless: set[str] = set()
    for i in range(400):
        g.lang = "en"
        s = REGISTRY[["work_course", "work_expense_form", "work_timesheet", "work_grades"][i % 4]].fn(g)
        personal.update(p for _, p in labelled_text(s))
        labelled = {v["node"] for v in s.values}
        harmless.update(n["text"] for n in s.nodes if n["id"] not in labelled)
    assert len(personal & harmless) >= 5

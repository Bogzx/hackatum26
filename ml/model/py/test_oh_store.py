"""Family `oh_store`: labels by construction, public listings and store chrome unlabelled, the same string private
in one slot and harmless in another, and the overlap gates (test set, pairs set, dev set) on 50 screens each."""

import json
import re
import subprocess
from pathlib import Path

import pytest

from gen import Gen, make_pools
from templates import families

EVAL = Path(__file__).resolve().parents[3] / "eval"
POOLS = make_pools(1234)
NAMES = families()["oh_store"]
PERSONAL = ["oh_store_account", "oh_store_review_form", "oh_store_reviews"]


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
def test_every_label_covers_its_value_and_no_node_holds_a_stray_blank(name, built):
    assert len(built[name]) == 50
    for s in built[name]:
        spans: dict[int, list[tuple[int, int]]] = {}
        for v, (piece, _) in zip(s["values"], pieces(s)):
            assert piece and piece == piece.strip(), (s["screen"], v)
            spans.setdefault(v["node"], []).append((v["start"], v["end"]))
        for found in spans.values():  # overlapping labels would give one word two answers
            found.sort()
            assert all(a[1] <= b[0] for a, b in zip(found, found[1:])), s["screen"]


@pytest.mark.parametrize("name", PERSONAL)
def test_the_users_own_data_is_labelled_on_every_personal_screen(name, built):
    for s in built[name]:
        assert any(t in ("NAME", "EMAIL", "PHONE", "ADDRESS") for _, t in pieces(s)), s["screen"]


def test_sizes_versions_buttons_and_tab_names_are_never_labelled(built):
    chrome = re.compile(r"\b\d+(?:[.,]\d)? [KM]B\b|^(?:Get|Open|Update|Installed|Tester|CI|Favorites|Library)$")
    seen = 0
    for screens in built.values():
        for s in screens:
            marked = {v["node"] for v in s["values"]}
            for n in s["raw"]["nodes"]:
                if chrome.search(n["text"]):
                    seen += 1
                    assert n["id"] not in marked, (s["screen"], n["text"])
    assert seen > 500


def test_a_reviewers_name_is_also_the_public_developer_on_the_same_screen():
    found = False
    for s in build("oh_store_reviews", 100):
        marked = {v["node"] for v in s["values"]}
        public = {n["text"] for n in s["raw"]["nodes"] if n["id"] not in marked}
        found |= any(t == "NAME" and p in public for p, t in pieces(s))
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


def test_no_store_screen_holds_a_test_pairs_or_dev_set_value(tmp_path, built):
    if not (EVAL / "node_modules").exists():
        pytest.skip("eval/node_modules missing: cd eval && npm ci")
    f = tmp_path / "oh_store.jsonl"
    with open(f, "w", encoding="utf-8") as fh:
        for screens in built.values():
            for s in screens:
                fh.write(json.dumps(s, ensure_ascii=False) + "\n")
    sources = str(Path(__file__).parent / "templates" / "oh_store.py")
    for args in (["testset:overlap", "--"], ["pairs:overlap", "--"], ["testset:overlap", "--", "--dir", "realdev"]):
        r = subprocess.run(["npm", "run", "-s", *args, str(f), sources], cwd=EVAL, capture_output=True, text=True)
        assert r.returncode == 0, (args, r.stdout[-2000:], r.stderr[-2000:])

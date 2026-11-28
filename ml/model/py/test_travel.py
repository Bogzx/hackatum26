"""Family `travel`: labels by construction, the same string private in one slot and harmless in another, and the
overlap gates (frozen test set, pairs set) on 50 screens of every travel template."""

import json
import subprocess
from pathlib import Path

import pytest

from gen import Gen, make_pools
from templates import families

EVAL = Path(__file__).resolve().parents[3] / "eval"
POOLS = make_pools(1234)
NAMES = families()["travel"]


def build(name: str, n: int = 50, seed: int = 5) -> list[dict]:
    g = Gen(seed, POOLS, templates=[name])
    return [g.screen(i) for i in range(n)]


@pytest.fixture(scope="module")
def built() -> dict[str, list[dict]]:
    return {name: build(name) for name in NAMES}


def test_the_family_has_six_to_ten_templates():
    assert 6 <= len(NAMES) <= 10


@pytest.mark.parametrize("name", NAMES)
def test_every_label_covers_its_value_and_no_node_holds_a_stray_blank(name, built):
    assert len(built[name]) == 50
    for s in built[name]:
        texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
        spans: dict[int, list[tuple[int, int]]] = {}
        for v in s["values"]:
            piece = texts[v["node"]][v["start"]:v["end"]]
            assert piece and piece == piece.strip(), (s["screen"], v, texts[v["node"]])
            spans.setdefault(v["node"], []).append((v["start"], v["end"]))
        for node, found in spans.items():  # overlapping labels would give one word two answers
            found.sort()
            assert all(a[1] <= b[0] for a, b in zip(found, found[1:])), (s["screen"], texts[node])


@pytest.mark.parametrize("name", NAMES)
def test_every_template_shows_both_personal_values_and_unlabelled_words(name, built):
    labelled = {v["node"] for s in built[name] for v in s["values"] if v["type"] not in ("DATE", "AMOUNT")}
    assert labelled or name in ("hotel_results", "connections"), name  # public catalogue screens hold none
    for s in built[name]:
        marked = {v["node"] for v in s["values"]}
        assert any(n["text"] and n["id"] not in marked for n in s["raw"]["nodes"]), s["screen"]


def test_a_venue_is_private_on_the_booking_and_harmless_as_a_public_listing_on_the_same_screen():
    found = False
    for s in build("hotel_booking", 200):
        texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
        marked = {v["node"] for v in s["values"]}
        private = {texts[v["node"]].split()[-1] for v in s["values"] if v["type"] == "ORG"}
        found |= any(t.startswith(("Café ", "Pizzeria ", "Bar ")) and t.split()[-1] in private
                     for i, t in texts.items() if i not in marked and t)
    assert found


@pytest.mark.parametrize("seed", [1, 2, 3])
def test_no_labelled_value_holds_a_listed_value_or_a_held_out_word(seed):
    g = Gen(seed, POOLS, templates=NAMES)
    for s in (g.screen(i) for i in range(1500)):
        texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
        for v in s["values"]:
            if v["type"] in ("NAME", "ORG", "ADDRESS"):
                piece = texts[v["node"]][v["start"]:v["end"]]
                assert not g.block.search(piece), (s["screen"], piece)
                words = piece.replace("-", " ").replace("/", " ").split()
                assert not any(w.lower().strip(".,'’") in POOLS.unseen for w in words), (s["screen"], piece)


def test_no_travel_screen_holds_a_test_or_pairs_value(tmp_path, built):
    if not (EVAL / "node_modules").exists():
        pytest.skip("eval/node_modules missing: cd eval && npm ci")
    f = tmp_path / "travel.jsonl"
    with open(f, "w", encoding="utf-8") as fh:
        for screens in built.values():
            for s in screens:
                fh.write(json.dumps(s, ensure_ascii=False) + "\n")
    sources = Path(__file__).parent / "templates" / "travel.py"
    for script in ("testset:overlap", "pairs:overlap"):
        r = subprocess.run(["npm", "run", "-s", script, "--", str(f), str(sources)], cwd=EVAL, capture_output=True,
                           text=True)
        assert r.returncode == 0, (script, r.stdout[-2000:], r.stderr[-2000:])

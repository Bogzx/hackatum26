"""Flat lookup variants (lookup.py): on screens of every template the transform keeps every labelled value (text
and type), leaves only the reader's node kinds flat under the root in reading order with the reader's flags, and
the output passes the registry's screen checks and the overlap gates (test set, pairs set, dev set)."""

import json
import random
import subprocess
import sys
from pathlib import Path

import pytest
from gen import Gen, make_pools
from lookup import KEY_ACTIONS, KEY_OBJECTS, KEY_WIDGETS, SUFFIX, has_sheet, to_lookup
from templates import load_all

EVAL = Path(__file__).resolve().parents[3] / "eval"
HERE = Path(__file__).parent
POOLS = make_pools(1234)
NAMES = sorted(load_all())
ROLES = {"Text", "Button", "TextInput", "TextArea", "SearchField"}
INPUTS = {"TextInput", "TextArea", "SearchField"}
KEY_WORDS = set(KEY_OBJECTS) | set(KEY_ACTIONS) | set(KEY_WIDGETS)


@pytest.fixture(scope="module")
def built() -> dict[str, list[dict]]:
    out = {}
    for name in NAMES:
        g = Gen(7, POOLS, templates=[name])
        out[name] = [g.screen(i) for i in range(6)]
    return out


def labelled(rec: dict) -> list[tuple[str, str]]:
    texts = {n["id"]: n["text"] for n in rec["raw"]["nodes"]}
    return [(texts[v["node"]][v["start"]:v["end"]], v["type"]) for v in rec["values"]]


def check_flat(rec: dict) -> None:
    """The registry's screen checks (test_templates.py) and the reader's shape."""
    nodes = rec["raw"]["nodes"]
    assert [n["id"] for n in nodes] == list(range(len(nodes)))
    assert nodes[0]["role"] == "root" and nodes[0]["parent"] == -1
    texts = {n["id"]: n["text"] for n in nodes}
    for v in rec["values"]:
        piece = texts[v["node"]][v["start"]:v["end"]]
        assert piece and piece == piece.strip(), v
    for n in nodes:
        assert set(n) == {"id", "role", "text", "hint", "bounds", "flags", "parent"}
    for n in nodes[1:]:
        assert n["parent"] == 0 and n["role"] in ROLES and len(n["bounds"]) == 4, n
        if n["role"] == "Button":
            assert n["flags"] == ["clickable"], n
            assert n["hint"] == "" or (n["text"] == "" and set(n["hint"].split()) <= KEY_WORDS), n
        elif n["role"] in INPUTS:
            assert n["flags"][0] == "editable" and set(n["flags"]) <= {"editable", "focused", "password"}, n
        else:
            assert n["flags"] == [] and n["hint"] == "", n
    pos = [(n["bounds"][1], n["bounds"][0]) for n in nodes[1:]]
    assert pos == sorted(pos), "not in reading order"


def test_flat_screens_of_every_template_keep_every_labelled_value(built):
    rng = random.Random(3)
    for name, screens in built.items():
        for s in screens:
            f = to_lookup(s, rng)
            check_flat(f)
            assert f["screen"] == s["screen"] + SUFFIX and f["template"] == s["template"]
            assert set(labelled(f)) == set(labelled(s)), name


def test_icon_buttons_get_key_words_and_labelled_rows_become_texts(built):
    rng = random.Random(4)
    hinted = rows = 0
    for screens in built.values():
        for s in screens:
            f = to_lookup(s, rng)
            hinted += sum(1 for n in f["raw"]["nodes"] if n["role"] == "Button" and n["hint"])
            src = s["raw"]["nodes"]
            clickable_row_text = {n["text"] for n in src if n["role"] == "Text" and n["text"]
                                  and "clickable" in src[n["parent"]]["flags"]}
            rows += sum(1 for n in f["raw"]["nodes"] if n["role"] == "Text" and n["text"] in clickable_row_text)
    assert hinted > 50 and rows > 50


def outside_sheet(rec: dict) -> list[dict]:
    """The record's nodes with text that are not in a sheet or dialog (status bar, a title bar it keeps)."""
    by_id = {n["id"]: n for n in rec["raw"]["nodes"]}

    def in_sheet(n: dict) -> bool:
        while n["parent"] >= 0:
            if n["role"] in {"Sheet", "SheetPage", "Dialog"}:
                return True
            n = by_id[n["parent"]]
        return False

    return [n for n in rec["raw"]["nodes"] if n["text"] and len(n["bounds"]) == 4 and not in_sheet(n)]


def meet(a: list[int], b: list[int]) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def test_a_sheet_read_with_the_page_behind_keeps_its_labels_and_reads_its_status_bar_once(built):
    rng = random.Random(5)
    sheets = [s for screens in built.values() for s in screens if has_sheet(s)]
    pages = [s for screens in built.values() for s in screens if not has_sheet(s) and s["values"]]
    assert len(sheets) >= 10
    gained = 0
    for s in sheets:
        behind = rng.choice([p for p in pages if p["raw"]["app"] == s["raw"]["app"]] or pages)
        f = to_lookup(s, rng, behind)
        check_flat(f)
        assert set(labelled(s)) <= set(labelled(f)) <= set(labelled(s)) | set(labelled(behind))
        gained += len(set(labelled(f)) - set(labelled(s)))
        own = {(n["role"], n["text"], tuple(n["bounds"])) for n in to_lookup(s, rng)["raw"]["nodes"]}
        for p in outside_sheet(s):
            over = [n for n in f["raw"]["nodes"][1:] if meet(n["bounds"], p["bounds"])]
            assert all((n["role"], n["text"], tuple(n["bounds"])) in own for n in over), (s["screen"], p, over)
    assert gained > 10


def test_cli_adds_suffixed_flat_variants_after_their_screens(tmp_path, built):
    src = tmp_path / "gen.jsonl"
    recs = [s for screens in built.values() for s in screens[:2]]
    src.write_text("".join(json.dumps(s, ensure_ascii=False) + "\n" for s in recs), encoding="utf-8")
    out = tmp_path / "out.jsonl"
    cmd = [sys.executable, str(HERE / "lookup.py"), "--in", str(src), "--out", str(out), "--rate", "0.5",
           "--seed", "1"]
    subprocess.run(cmd, check=True, capture_output=True)
    lines = [json.loads(x) for x in out.read_text(encoding="utf-8").splitlines()]
    flat = [x for x in lines if x["screen"].endswith(SUFFIX)]
    assert [x for x in lines if not x["screen"].endswith(SUFFIX)] == recs
    assert 0.35 * len(recs) < len(flat) < 0.65 * len(recs)
    for i, x in enumerate(lines):
        if x["screen"].endswith(SUFFIX):
            assert lines[i - 1]["screen"] + SUFFIX == x["screen"]
            check_flat(x)
    subprocess.run(cmd, check=True, capture_output=True)
    assert [json.loads(x) for x in out.read_text(encoding="utf-8").splitlines()] == lines  # same seed, same file


def test_no_flat_screen_holds_a_test_pairs_or_dev_set_value(tmp_path, built):
    if not (EVAL / "node_modules").exists():
        pytest.skip("eval/node_modules missing: cd eval && npm ci")
    rng = random.Random(6)
    recs = [s for screens in built.values() for s in screens]
    pages = [s for s in recs if not has_sheet(s)]
    flat = [to_lookup(s, rng, rng.choice(pages) if has_sheet(s) else None) for s in rng.sample(recs, 500)]
    f = tmp_path / "lookup.jsonl"
    f.write_text("".join(json.dumps(s, ensure_ascii=False) + "\n" for s in flat), encoding="utf-8")
    sources = str(HERE / "lookup.py")
    for args in (["testset:overlap", "--"], ["pairs:overlap", "--"], ["testset:overlap", "--", "--dir", "realdev"]):
        r = subprocess.run(["npm", "run", "-s", *args, str(f), sources], cwd=EVAL, capture_output=True, text=True,
                           check=False)
        assert r.returncode == 0, (args, r.stdout[-2000:], r.stderr[-2000:])

"""score.sh through its command line on hand-built sets, with the pinned eval code (needs node; skipped until a
first score.sh run has unpacked it under ml/bakeoff/out/)."""

import json
import os
import re
import subprocess
from pathlib import Path

import pytest

BAKEOFF = Path(__file__).resolve().parent.parent / "bakeoff"
PIN = BAKEOFF / "out" / "pin-f1b50e2" / "eval"
pytestmark = pytest.mark.skipif(not (PIN / "node_modules").exists(), reason="pinned eval not unpacked")


def write(path: Path, rows: list[dict]) -> None:
    path.write_text("".join(json.dumps(r) + "\n" for r in rows))


def make_set(root: Path, name: str, apps: dict[str, list[tuple[str, bool]]]) -> None:
    """One screen per app; each text is (words, is one private name)."""
    (root / name).mkdir()
    nodes, screens = [], []
    context = {"role": "Text", "hint": "", "flags": [], "label": "", "parentRole": "root", "before": [], "after": []}
    for app, texts in apps.items():
        raw = [{"id": 0, "role": "root", "text": "", "hint": "", "bounds": [0, 0, 400, 800], "flags": [],
                "parent": -1}]
        for i, (text, private) in enumerate(texts, 1):
            raw.append({"id": i, "role": "Text", "text": text, "hint": "", "bounds": [0, 40 * i, 400, 40 * i + 30],
                        "flags": [], "parent": 0})
            spans = [{"start": 0, "end": len(text), "type": "NAME", "value": text, "source": "synthetic",
                      "wordName": True, "onWordList": True}] if private else []
            nodes.append({"kind": "node", "id": f"{app}:{i}", "screen": app, "node": i, "app": app, "text": text,
                          "personal": private, "spans": spans, "context": context})
        screens.append({"kind": "screen", "screen": app, "from": "synthetic", "note": "test",
                        "raw": {"kind": "ok", "app": app, "nodes": raw}})
    write(root / name / "nodes.jsonl", nodes)
    write(root / name / "screens.jsonl", screens)


# The private "names" are ordinary lowercase words: the floor leaves them readable, so only the model hides them.
def eval_dir(tmp_path: Path) -> Path:
    root = tmp_path / "eval"
    root.mkdir()
    for f in ["src", "node_modules", "package.json"]:
        (root / f).symlink_to(PIN / f)
    return root


def score(root: Path, *args: str) -> str:
    env = {**os.environ, "BAKEOFF_EVAL": str(root), "BAKEOFF_BUNDLE": str(root)}
    run = subprocess.run(["bash", str(BAKEOFF / "score.sh"), "--name", "m", *args], env=env, capture_output=True,
                         text=True, check=False)
    assert run.returncode == 0, run.stderr
    return run.stdout


def row(out: str) -> list[str]:
    return [c.strip() for c in out.strip().splitlines()[-1].strip("|").split("|")]


def words(text: str, scores: list[float]) -> list[dict]:
    spans = [(m.start(), m.end()) for m in re.finditer(r"\S+", text)]
    return [{"start": a, "end": b, "score": s} for (a, b), s in zip(spans, scores)]


def test_the_printed_threshold_hides_what_the_row_says_it_hides(tmp_path):
    root = eval_dir(tmp_path)
    harmless = " ".join(["save"] * 106)
    make_set(root, "realdev", {"app": [("river", True), (harmless, False)]})
    scores = [0.50049] * 105 + [0.5004]
    pred = tmp_path / "p.jsonl"
    write(pred, [{"id": "app:1", "spans": words("river", [0.50049])}, {"id": "app:2", "spans": words(harmless, scores)}])
    got = row(score(root, "--realdev", str(pred), "--budget", "105"))
    assert got[7] == "105/106"
    assert sum(x >= float(got[8]) for x in scores) == 105, f"threshold {got[8]} does not reproduce the row"


def test_a_budget_the_floor_alone_breaks_is_not_reported_as_a_matched_row(tmp_path):
    root = eval_dir(tmp_path)
    make_set(root, "realdev", {"app": [("river", True), (" ".join(["qxzv"] * 106), False)]})
    pred = tmp_path / "p.jsonl"
    write(pred, [])
    got = row(score(root, "--realdev", str(pred), "--budget", "105"))
    assert got[4:11] == ["infeasible"] * 7


def test_leaving_an_app_out_takes_its_threshold_from_the_other_apps_only(tmp_path):
    root = eval_dir(tmp_path)
    harmless = " ".join(["save"] * 100)
    make_set(root, "realdev", {"a": [("river", True), (harmless, False)], "b": [("table", True), (harmless, False)]})
    pred = tmp_path / "p.jsonl"
    # b's name is caught by a threshold chosen with a's four harmless words in the budget, not by one chosen on a
    # alone at a's half of the budget
    write(pred, [{"id": "a:1", "spans": words("river", [0.9])},
                 {"id": "a:2", "spans": words(harmless, [0.6] * 4 + [0.0] * 96)},
                 {"id": "b:1", "spans": words("table", [0.5])}, {"id": "b:2", "spans": words(harmless, [0.0] * 100)}])
    got = row(score(root, "--realdev", str(pred), "--budget", "4"))
    assert got[5] == "0/2"
    assert got[10].startswith("1/2 (1/2)")


def test_devhard_recall_adds_at_most_a_thousandth_of_the_harmless_words(tmp_path):
    root = eval_dir(tmp_path)
    harmless = " ".join(["save"] * 2000)
    make_set(root, "devhard", {"app": [("river", True), ("table", True), (harmless, False)]})
    pred = tmp_path / "p.jsonl"
    # two harmless words (the allowance) and then a third score above the second private word
    write(pred, [{"id": "app:1", "spans": words("river", [0.9])}, {"id": "app:2", "spans": words("table", [0.4])},
                 {"id": "app:3", "spans": words(harmless, [0.8, 0.7, 0.6] + [0.0] * 1997)}])
    assert row(score(root, "--devhard", str(pred)))[12] == "50.0 (1/2) at +2/2000"


def test_without_a_budget_a_model_may_add_seventeen_harmless_words_to_the_floors(tmp_path):
    root = eval_dir(tmp_path)
    harmless = " ".join(["save"] * 30)
    make_set(root, "realdev", {"app": [("river", True), (harmless, False)]})
    pred = tmp_path / "p.jsonl"
    write(pred, [{"id": "app:2", "spans": words(harmless, [(30 - i) / 100 for i in range(30)])}])
    assert row(score(root, "--realdev", str(pred)))[7] == "17/30"


def test_the_primary_column_does_not_count_a_clock_time_as_a_value_and_the_other_column_still_does(tmp_path):
    root = eval_dir(tmp_path)
    make_set(root, "realdev", {"app": [("14:10", False), ("21.11. 09:40", False), ("save", False)]})
    nodes = [json.loads(line) for line in (root / "realdev" / "nodes.jsonl").read_text().splitlines()]
    for n in nodes[:2]:
        n["spans"] = [{"start": 0, "end": len(n["text"]), "type": "DATE", "value": n["text"], "source": "synthetic"}]
        n["personal"] = True
    write(root / "realdev" / "nodes.jsonl", nodes)
    pred = tmp_path / "p.jsonl"
    write(pred, [])
    got = row(score(root, "--realdev", str(pred)))
    assert (got[4].split("/")[1], got[5].split("/")[1]) == ("1", "2")
    assert got[7].split("/")[1] == "1", "an excluded clock time must not become a harmless word"

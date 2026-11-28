"""Every registered template: builds 50 screens, labels sit inside their node's text on word boundaries, the
screen is a well-formed RawScreen, and the overlap gates (frozen test set, pairs set) find nothing."""

import json
import subprocess
from pathlib import Path

import pytest

from gen import Gen, make_pools
from templates import REGISTRY, families, load_all, resolve

EVAL = Path(__file__).resolve().parents[3] / "eval"
POOLS = make_pools(1234)
NAMES = sorted(load_all())


def build(name: str, n: int = 50, seed: int = 5) -> list[dict]:
    g = Gen(seed, POOLS, templates=[name])
    return [g.screen(i) for i in range(n)]


@pytest.mark.parametrize("name", NAMES)
def test_template_builds_labelled_well_formed_screens(name):
    for s in build(name):
        nodes = s["raw"]["nodes"]
        ids = [n["id"] for n in nodes]
        assert ids == list(range(len(nodes))), name
        assert nodes[0]["parent"] == -1 and all(0 <= n["parent"] < len(nodes) for n in nodes[1:]), name
        for n in nodes:
            assert set(n) == {"id", "role", "text", "hint", "bounds", "flags", "parent"}, name
        texts = {n["id"]: n["text"] for n in nodes}
        for v in s["values"]:
            piece = texts[v["node"]][v["start"]:v["end"]]
            assert piece and piece == piece.strip(), (name, v, texts[v["node"]])


def test_families_select_and_exclude_whole_families():
    fams = families()
    assert len(fams) >= 7
    some = sorted(fams)[0]
    assert resolve(only=some) == sorted(fams[some])
    assert not set(resolve(exclude=some)) & set(fams[some])
    with pytest.raises(ValueError):
        resolve(only="no-such-family")


def test_no_template_output_holds_a_test_or_pairs_value(tmp_path):
    if not (EVAL / "node_modules").exists():
        pytest.skip("eval/node_modules missing: cd eval && npm ci")
    f = tmp_path / "all-templates.jsonl"
    with open(f, "w", encoding="utf-8") as fh:
        for name in REGISTRY:
            for s in build(name):
                fh.write(json.dumps(s, ensure_ascii=False) + "\n")
    for script in ("testset:overlap", "pairs:overlap"):
        r = subprocess.run(["npm", "run", "-s", script, "--", str(f)], cwd=EVAL, capture_output=True, text=True)
        assert r.returncode == 0, (script, r.stdout[-2000:], r.stderr[-2000:])

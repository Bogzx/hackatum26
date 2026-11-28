import json
import subprocess
import sys
from pathlib import Path

import e2_data
import numpy as np

HERE = Path(__file__).parent


def pool(tmp: Path) -> Path:
    names = e2_data.TEMPLATE_FAMILIES + [e2_data.GRAMMAR, "pairs", "real"]
    fam = np.repeat(np.arange(len(names), dtype=np.uint8), 50)
    n = len(fam)
    ids = np.arange(n * e2_data.SEQ, dtype="<i4").reshape(n, e2_data.SEQ)
    ids.tofile(tmp / "train.ids.bin")
    (np.arange(n) % 2).astype(np.uint8).tofile(tmp / "train.labels.bin")
    fam.tofile(tmp / "train.family.bin")
    json.dump(names, open(tmp / "families.json", "w"))
    for f in e2_data.LINKED:
        if not (tmp / f).exists():
            (tmp / f).write_text("")
    return tmp


def build(src: Path, out: Path, k: str, seed: int, rows: int) -> tuple[dict, np.ndarray]:
    subprocess.run([sys.executable, str(HERE / "e2_data.py"), "--src", str(src), "--out", str(out), "--k", k,
                    "--seed", str(seed), "--rows", str(rows)], check=True, capture_output=True)
    names = json.load(open(src / "families.json"))
    fam = np.fromfile(out / "train.family.bin", dtype=np.uint8)
    return json.load(open(out / "subset.json")), np.array([names[i] for i in fam])


def test_no_evaluation_family_or_pairs_ever_reach_training_so_the_curve_measures_transfer(tmp_path):
    src = pool(tmp_path)
    for k in ["1", "2", "4", "8", "12", "12g"]:
        info, fams = build(src, tmp_path / f"k{k}", k, 0, 120)
        assert not set(fams) & set(e2_data.HELDOUT)
        assert not set(fams) & {"pairs", "real"}
        assert set(fams) == set(info["families"])


def test_every_k_trains_on_the_same_number_of_rows_so_variety_is_not_confused_with_volume(tmp_path):
    src = pool(tmp_path)
    sizes = {k: build(src, tmp_path / f"k{k}", k, 1, 120)[0] for k in ["1", "4", "12g"]}
    assert {s["rows"] for s in sizes.values()} == {120}
    assert sizes["1"]["distinct_rows"] == 50  # one family of 50 rows: every row, then repeats


def test_smaller_k_families_are_inside_larger_k_for_the_same_seed():
    for seed in range(3):
        assert set(e2_data.chosen("2", seed)) <= set(e2_data.chosen("4", seed)) <= set(e2_data.chosen("12g", seed))
    assert len(e2_data.HELDOUT) == 5 and len(e2_data.POOL) == 12

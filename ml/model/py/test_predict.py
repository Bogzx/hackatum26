import json
from pathlib import Path

import numpy as np
from predict import model_input

GOLDEN = Path(__file__).resolve().parents[1] / "golden" / "pii-encode-v3.json"
SEP = 2


def golden_ids() -> np.ndarray:
    cases = json.loads(GOLDEN.read_text())["cases"]
    return np.array([c["ids"] for c in cases], dtype=np.int32)


def test_a1_run_scores_the_structure_off_view_it_was_trained_on(tmp_path):
    (tmp_path / "config.json").write_text(json.dumps({"ablate": "structure"}))
    ids = golden_ids()
    seen = model_input(str(tmp_path / "pii.onnx"), ids)
    for full, row in zip(ids, seen):
        first, second = np.flatnonzero(full == SEP)[:2]
        node_segment = full[first:second + 1]
        assert list(row[3:3 + len(node_segment)]) == list(node_segment)
        assert not np.array_equal(full, row)


def test_full_view_run_scores_the_ids_unchanged(tmp_path):
    (tmp_path / "config.json").write_text(json.dumps({"arch": "d1"}))
    ids = golden_ids()
    assert np.array_equal(model_input(str(tmp_path / "pii.onnx"), ids), ids)

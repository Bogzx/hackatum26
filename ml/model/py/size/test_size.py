"""What would go wrong without these: a table whose accuracy belongs to other weights than the file (round trip), a
student that is not what its config says, or a D1 checkpoint silently read into a different network."""

import numpy as np
import pytest
import torch

import bfw
from model import Tiny, fold


def matrix(rows=7, cols=13, seed=0):
    return np.random.default_rng(seed).normal(0, 0.1, (rows, cols)).astype(np.float32)


@pytest.mark.parametrize("enc,step", [("q8", 1 / 127), ("q4", 1 / 7)])
def test_integer_weights_come_back_within_their_step(enc, step):
    w = matrix()
    back = bfw.decode(bfw.encode(w, enc), list(w.shape), enc)
    # q4 may clip the largest weight to fit the others, down to 0.4 of the row's peak
    limit = np.abs(w).max(axis=1, keepdims=True) * (step if enc == "q8" else 0.65)
    assert (np.abs(back - w) <= limit).all()


def test_ternary_weights_keep_sign_and_use_one_magnitude_per_row():
    w = matrix()
    back = bfw.decode(bfw.encode(w, "t"), list(w.shape), "t")
    assert ((back == 0) | (np.sign(back) == np.sign(w))).all()
    for row in back:
        assert len(np.unique(np.abs(row[row != 0]))) == 1


@pytest.mark.parametrize("enc", ["s8", "s16"])
def test_sparse_weights_keep_zeros_and_shrink_the_file(enc):
    w = matrix(50, 40)
    w[np.abs(w) < 0.15] = 0
    blob = bfw.encode(w, enc)
    back = bfw.decode(blob, list(w.shape), enc)
    assert (back[w == 0] == 0).all()
    assert np.allclose(back, w, atol=np.abs(w).max() / 127)
    assert len(blob) < len(bfw.encode(w, "fp16" if enc == "s16" else "q8"))


def test_file_round_trip_keeps_every_tensor(tmp_path):
    model = Tiny(vocab=64, emb=4, width=8, layers=1, heads=2)
    state = {k: v.numpy() for k, v in model.state_dict().items()}
    size = bfw.write(str(tmp_path / "m.bfw"), model.config, state, "fp32")
    config, back = bfw.read(str(tmp_path / "m.bfw"))
    assert size == (tmp_path / "m.bfw").stat().st_size
    assert config == model.config
    assert all(np.array_equal(back[k], v) for k, v in state.items())


def test_a_smaller_vocabulary_keeps_the_reserved_ids_and_stays_in_range():
    ids = torch.arange(8192)
    out = fold(ids, 1024)
    assert torch.equal(out[:4], ids[:4])
    assert int(out[4:].min()) >= 4 and int(out.max()) < 1024


def test_d1_checkpoint_loads_into_the_sweep_model_and_scores_the_same():
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
    from train import D1

    torch.manual_seed(0)
    d1 = D1(8192, 32, 2, dropout=0.0).eval()
    tiny = Tiny(8192, 32, 32, 2, 4, dropout=0.0).eval()
    tiny.load_state_dict(d1.state_dict())
    ids = torch.randint(0, 8192, (5, 64))
    with torch.no_grad():
        assert torch.allclose(d1(ids), tiny(ids))


def test_the_measuring_script_imports_with_todays_trainer():
    """What broke once: the trainer lost a function this script used, so no point could be measured."""
    import point

    assert callable(point.main)


def test_pruning_takes_the_same_share_from_every_matrix():
    """What broke once: one threshold for all matrices emptied the layers (their weights are far smaller than the
    embedding's) and left a model that scores everything alike."""
    from student import masks_for

    model = Tiny(vocab=64, emb=8, width=8, layers=1, heads=2)
    with torch.no_grad():
        model.emb.weight.mul_(100)
    masks = masks_for(model, 0.75)
    assert "emb.weight" in masks and "head.weight" in masks and "pos" not in masks
    for name, mask in masks.items():
        assert abs(float(mask.float().mean()) - 0.25) < 0.07, name

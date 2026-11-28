import sys
from pathlib import Path

import pytest

np = pytest.importorskip("numpy")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "bakeoff" / "screen"))
import data


def test_a_screen_is_never_mixed_with_the_next_one_and_long_ones_are_cut():
    parts = data.pieces(["a"] * 5 + ["b"] * 2, limit=4)
    assert parts.tolist() == [[0, 4], [4, 1], [5, 2]]


def test_every_candidate_of_a_batch_sits_in_exactly_one_slot():
    rows, slot = data.slots(np.array([[10, 3], [20, 1]]))
    assert rows.tolist() == [10, 11, 12, 20]
    assert slot.tolist() == [[0, 1, 2], [3, -1, -1]]


def screen_batch(torch, n):
    ids = torch.zeros(n, 64, dtype=torch.long)
    ids[:, 0] = 1
    ids[:, 1:6] = torch.randint(4, 8192, (n, 5))
    return ids, torch.arange(n)


@pytest.mark.parametrize("screen_layers", [2, 0])
def test_a_score_depends_on_its_own_screen_only_and_only_the_screen_model_sees_neighbours(screen_layers):
    torch = pytest.importorskip("torch")
    from model import ScreenReviewer

    torch.manual_seed(0)
    m = ScreenReviewer(screen_layers=screen_layers).eval()
    ids, node = screen_batch(torch, 5)
    slot = torch.tensor([[0, 1, 2], [3, 4, -1]])
    with torch.no_grad():
        base = m.logits(ids, node, slot)
        alone = m.logits(ids[3:], node[3:], torch.tensor([[0, 1]]))
        assert torch.allclose(base[3:], alone, atol=1e-5), "another screen in the batch changed a score"
        other = ids.clone()
        other[1, 1:6] = torch.randint(4, 8192, (5,))
        moved = not torch.allclose(m.logits(other, node, slot)[0], base[0], atol=1e-5)
    assert moved == (screen_layers > 0)


@pytest.mark.parametrize("screen_layers", [2, 0])
def test_the_phone_path_gives_the_scores_the_model_was_trained_to_give(screen_layers):
    torch = pytest.importorskip("torch")
    from model import ScreenReviewer

    torch.manual_seed(1)
    m = ScreenReviewer(screen_layers=screen_layers).eval()
    ids, node = screen_batch(torch, 6)
    ids[0, 3] = 0  # a blanked token in the middle
    with torch.no_grad():
        trained = torch.softmax(m.logits(ids, node, torch.arange(6)[None]), dim=-1)
        assert torch.allclose(m(ids, node), trained, atol=1e-5)


def test_context_dropout_changes_training_only():
    torch = pytest.importorskip("torch")
    from model import ScreenReviewer

    torch.manual_seed(2)
    m = ScreenReviewer(dropout=0.0, context_drop=1.0)
    local = ScreenReviewer(screen_layers=0, dropout=0.0)
    local.load_state_dict(m.state_dict(), strict=False)
    ids, node = screen_batch(torch, 4)
    slot = torch.arange(4)[None]
    with torch.no_grad():
        assert torch.allclose(m.train().logits(ids, node, slot), local.eval().logits(ids, node, slot), atol=1e-5)
        assert not torch.allclose(m.eval().logits(ids, node, slot), local.logits(ids, node, slot), atol=1e-5)

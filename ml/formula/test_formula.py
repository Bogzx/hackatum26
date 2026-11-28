"""Tests of the House Rules rule's code: run with
`uvx --from pytest==9.2.0 --with numpy==2.3.5 --with scipy==1.16.3 pytest -q ml/formula`."""

import math
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import apply  # noqa: E402
import costs  # noqa: E402
import fit  # noqa: E402

# Candidates as extract.ts writes them (devhard-like ids: a layout and its variants), with E6-shaped scores.
ROWS = [
    {"id": "chat-list-1~v01:6", "start": 0, "end": 4, "word": "Dawn", "kappa": "static", "app": "chat", "y": 1},
    {"id": "chat-list-1~v01:9", "start": 0, "end": 5, "word": "Chats", "kappa": "static", "app": "chat", "y": 0},
    {"id": "chat-thread-1~v01:13", "start": 6, "end": 11, "word": "thank", "kappa": "prose", "app": "chat", "y": 0},
    {"id": "chat-thread-1~v01:13", "start": 30, "end": 34, "word": "Rain", "kappa": "prose", "app": "chat", "y": 1},
    {"id": "contact-new~v01:4", "start": 0, "end": 3, "word": "Sky", "kappa": "input", "app": "contacts", "y": 1},
    {"id": "contact-new~v01:2", "start": 0, "end": 4, "word": "Save", "kappa": "row", "app": "contacts", "y": 0},
    {"id": "settings~v01:3", "start": 0, "end": 5, "word": "Sound", "kappa": "static", "app": "settings", "y": 0},
    {"id": "settings~v01:8", "start": 0, "end": 5, "word": "Faith", "kappa": "prose", "app": "settings", "y": 1},
]
SCORES = {  # (logit, g) per candidate
    ("chat-list-1~v01:6", 0, 4): (1.2, -0.4),
    ("chat-list-1~v01:9", 0, 5): (-3.0, -0.1),
    ("chat-thread-1~v01:13", 6, 11): (-4.1, 0.3),
    ("chat-thread-1~v01:13", 30, 34): (0.9, 0.6),
    ("contact-new~v01:4", 0, 3): (2.5, 1.9),
    ("contact-new~v01:2", 0, 4): (-2.2, -0.5),
    ("settings~v01:3", 0, 5): (-1.0, -1.4),
    ("settings~v01:8", 0, 5): (0.2, -0.3),
}
R = {"input": 0.0, "prose": 0.05, "row": 0.12, "static": 0.06}


def test_the_frozen_rule_scores_every_candidate_as_the_fit_did(tmp_path):
    """A transcription error between fitting and the pre-registered CLI would score a different rule."""
    d = fit.Data(ROWS, None, 0, SCORES)
    p = fit.fit(d, 0.5)
    eta = 10.0
    want = fit.logits(p, d) - np.log1p(eta * np.array([R[r["kappa"]] for r in ROWS]))
    f = fit.describe(p, True)
    const = {"beta": f["beta"], "alpha": f["alpha"], "b": f["b"], "eta": eta, "r": R}
    got = [apply.rule_logit(const, r["kappa"], *SCORES[(r["id"], r["start"], r["end"])]) for r in ROWS]
    assert np.allclose(got, want, atol=1e-9)


def test_single_beta_is_the_s_zero_limit():
    """s = 0 must be the paper's model (one beta for every slot), the baseline of the term-1 ablation."""
    d = fit.Data(ROWS, None, 0, SCORES)
    beta = fit.describe(fit.fit(d, 0.0), True)["beta"]
    assert max(beta.values()) - min(beta.values()) < 1e-12


def test_no_history_leaves_the_score_alone_and_chrome_lowers_it():
    d = fit.Data(ROWS, None, 0, SCORES)
    p = fit.fit(d, 0.0)
    assert np.allclose(fit.device(p, d, 1.0), 0.0)
    d.km = np.ones(len(ROWS))
    assert (fit.device(p, d, 1.0) < 0).all()


def test_a_name_seen_once_in_a_name_field_is_hidden_everywhere_as_a_goes_to_zero():
    """Name memory (k+ >= 1, a -> 0) is the limit of term 2: the word's score grows without bound."""
    d = fit.Data(ROWS, None, 0, SCORES)
    p = fit.fit(d, 0.0)
    d.kp = np.ones(len(ROWS))
    lam = [fit.device(p, d, a) for a in (1.0, 1e-3, 1e-9)]
    assert (lam[1] > lam[0]).all() and (lam[2] > lam[1]).all()
    assert (lam[2] - lam[1] > math.log(1e5)).all()


def test_a_tapped_chat_row_credits_the_contact_name_it_shows():
    """The cost of hiding a kind is counted from what the planner tapped; a row's text is in the row's children."""
    steps = list(costs.session_steps(HERE / "golden" / "session-gp3-on-1-steps2-4.jsonl"))
    assert [a["type"] for _, a in steps] == ["tap", "open_app", "tap"]
    nodes, act = steps[0]
    used = costs.subtree(nodes, act["target"])
    texts = {n["text"] for n in nodes if n["id"] in used and n["text"].strip()}
    assert "Landlord" in texts
    assert "Chats" not in texts


def test_kinds_of_masked_nodes_follow_extract_rule():
    steps = list(costs.session_steps(HERE / "golden" / "session-gp3-on-1-steps2-4.jsonl"))
    nodes = {n["id"]: n for n in steps[0][0]}
    assert costs.kappa_of(nodes[6]) == "static"  # "Landlord"
    assert costs.kappa_of(nodes[13]) == "prose"  # a message preview of 4+ words

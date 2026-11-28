"""Tests of the House Rules rule's code: run with
`uvx --from pytest==9.2.0 --with numpy==2.3.5 --with scipy==1.16.3 pytest -q ml/formula`."""

import json
import math
import subprocess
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


def _packet_files(tmp_path, drop: int | None = None, extra: bool = False):
    """extract.ts-shaped candidates and E6-shaped scores for the same candidates (one dropped, or one foreign added)."""
    cands = tmp_path / "candidates.jsonl"
    cands.write_text("".join(json.dumps({k: r[k] for k in ("id", "start", "end", "kappa")}) + "\n" for r in ROWS))
    lines = []
    for i, r in enumerate(ROWS):
        if i == drop:
            continue
        logit, g = SCORES[(r["id"], r["start"], r["end"])]
        lines.append({"id": r["id"], "start": r["start"], "end": r["end"], "logit": logit, "g": g})
    if extra:
        lines.append({"id": "settings~v01:99", "start": 0, "end": 4, "logit": 0.0, "g": 0.0})
    scores = tmp_path / "scores.jsonl"
    scores.write_text("".join(json.dumps(x) + "\n" for x in lines))
    const = tmp_path / "constants.json"
    const.write_text(json.dumps({"beta": {k: 2.0 for k in R}, "alpha": 0.9, "b": 1.0, "eta": 0.0, "r": R}))
    return cands, scores, const


def _run_apply(tmp_path, cands, scores, const):
    args = [
        sys.executable,
        str(HERE / "apply.py"),
        "--constants",
        str(const),
        "--scores",
        str(scores),
        "--candidates",
        str(cands),
        "--out",
        str(tmp_path / "pred" / "formula.jsonl"),
        "--control-out",
        str(tmp_path / "pred" / "e6.jsonl"),
        "--encoding-core",
        "test",
    ]
    (tmp_path / "pred").mkdir(exist_ok=True)
    return subprocess.run(args, capture_output=True, text=True)


def test_a_truncated_scores_file_is_refused_and_writes_no_prediction(tmp_path):
    """A frozen run on a scores file missing one candidate would score a different set: it must stop, not succeed."""
    res = _run_apply(tmp_path, *_packet_files(tmp_path, drop=3))
    assert res.returncode != 0
    assert not (tmp_path / "pred" / "formula.jsonl").exists()


def test_a_scores_file_with_a_foreign_candidate_is_refused(tmp_path):
    res = _run_apply(tmp_path, *_packet_files(tmp_path, extra=True))
    assert res.returncode != 0


def test_the_control_is_e6_as_trained_from_the_same_input(tmp_path):
    """floor + E6 and floor + the rule must be built from one verified file; the control is sigmoid(logit)."""
    res = _run_apply(tmp_path, *_packet_files(tmp_path))
    assert res.returncode == 0, res.stderr
    control = {}
    for line in (tmp_path / "pred" / "e6.jsonl").read_text().splitlines():
        r = json.loads(line)
        for s in r["spans"]:
            control[(r["id"], s["start"], s["end"])] = s["score"]
    for key, (logit, _) in SCORES.items():
        assert math.isclose(control[key], 1 / (1 + math.exp(-logit)), rel_tol=1e-12)
    meta = json.loads((tmp_path / "pred" / "formula.meta.json").read_text())
    assert meta["encoding_core"] == "test" and meta["candidates"] == len(ROWS)

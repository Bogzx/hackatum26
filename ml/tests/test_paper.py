"""Paper scripts on the real dev set (eval/realdev, a dev set: reading it is allowed)."""

from __future__ import annotations

import json
from pathlib import Path

from paper.drop_control import drop
from paper.word_auc import field_labels, scored_words, word_scores

REALDEV = Path(__file__).resolve().parents[2] / "eval" / "realdev"


def nodes() -> list[dict]:
    rows = [json.loads(x) for x in (REALDEV / "nodes.jsonl").read_text(encoding="utf-8").splitlines() if x]
    return [r for r in rows if r.get("kind") == "node"]


def test_every_hand_tagged_field_label_is_still_a_harmless_node_with_that_text():
    by_id = {n["id"]: n for n in nodes()}
    lines = [
        x for x in (Path(__file__).parents[1] / "paper" / "realdev-field-labels.tsv").read_text().splitlines()
    ]
    tagged = [x.split("\t") for x in lines if x and not x.startswith("#")]
    assert len(tagged) == len(field_labels()) == 16
    for node_id, _kind, text in tagged:
        assert by_id[node_id]["text"].strip() == text and not by_id[node_id]["personal"], node_id


def test_message_words_around_a_value_count_as_neighbours_not_chrome():
    words = scored_words(nodes(), set(), field_labels())
    kinds = {w["word"]: w["kind"] for w in words if w["id"] == "chat-thread-2:6"}
    assert kinds["custody"] == kinds["hearing"] == "value"
    assert kinds["court"] == kinds["Monday"] == "neighbour"
    assert {w["kind"] for w in words if w["id"] == "shop-review-1:18"} == {"personal-field"}


def test_control_label_nodes_are_left_out_of_the_word_figure_and_the_baseline_rows():
    words = scored_words(nodes(), {"chat-thread-1:13"}, field_labels())
    assert not any(w["id"] == "chat-thread-1:13" for w in words)
    lines = [
        json.dumps({"id": "chat-thread-1:13", "spans": [{"start": 0, "end": 4, "score": 0.9, "label": ""}]}),
        json.dumps({"id": "chat-thread-2:6", "spans": [{"start": 20, "end": 27, "score": 0.8, "label": ""}]}),
    ]
    out, dropped = drop(lines, {"chat-thread-1:13"})
    assert dropped == 1
    assert [json.loads(x)["spans"] for x in out] == [
        [],
        [{"start": 20, "end": 27, "score": 0.8, "label": ""}],
    ]


def test_a_word_takes_the_highest_overlapping_span_score_and_zero_when_unpredicted():
    words = [w for w in scored_words(nodes(), set(), field_labels()) if w["id"] == "chat-thread-2:6"]
    preds = {"chat-thread-2:6": [{"start": 4, "end": 9, "score": 0.3}, {"start": 0, "end": 9, "score": 0.7}]}
    scores = dict(zip((w["word"] for w in words), word_scores(words, preds), strict=True))
    assert scores["court"] == 0.7 and scores["The"] == 0.7 and scores["custody"] == 0.0


def test_the_clock_view_keeps_a_dates_date_part_and_drops_a_bare_clock_time():
    from paper.clock_view import view_node

    by_id = {n["id"]: n for n in nodes()}
    dated, removed, cut = view_node(by_id["chat-thread-1:7"])  # "21.11. 09:40"
    assert (removed, cut) == (0, 1) and [s["value"] for s in dated["spans"]] == ["21.11."]
    bare, removed, _ = view_node(by_id["chat-thread-1:11"])  # "09:58"
    assert removed == 1 and bare["spans"] == [] and bare["personal"] is False


def test_the_clock_view_counts_span_offsets_in_utf16_like_the_scorer():
    from paper.clock_view import view_node

    node = {
        "id": "x:1",
        "text": "😀 21.11. 09:40",
        "personal": True,
        "spans": [{"start": 3, "end": 15, "type": "DATE", "value": "21.11. 09:40"}],
    }
    out, _, _ = view_node(node)
    (span,) = out["spans"]
    assert (span["start"], span["end"], span["value"]) == (3, 9, "21.11.")

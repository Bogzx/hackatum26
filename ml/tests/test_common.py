"""Reader, span-mapping and prediction-format tests on real inputs: the frozen test set's files (read
only, for their format; nothing here trains) and dumps cut from dev1 (synthetic personal data)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from common.predictions import RunMeta, read_predictions, write_run
from common.screens import load_dump, load_dumps, load_test_screens
from common.textmap import Entity, chunk_lines, screen_chunks, spans_from_chunks, spans_from_texts

DATA = Path(__file__).parent / "data"
TESTSET = Path(__file__).resolve().parents[2] / "eval" / "testset"


@pytest.fixture(scope="module")
def testset():
    return load_test_screens(TESTSET)


def screen_of(testset, screen_id):
    return next(s for s in testset[0] if s.screen_id == screen_id)


def test_every_scored_node_is_a_span_so_no_test_node_goes_unpredicted(testset):
    screens, scored = testset
    assert len(scored) == 308
    spans = {s.span_id: s for sc in screens for s in sc.spans}
    assert all(spans[i].field == "text" for i in scored)


def test_a_form_value_follows_its_hint_so_context_models_see_the_field_label(testset):
    screen = screen_of(testset, "bank-form-a")
    lines = screen_chunks(screen, 10_000)[0].text.split("\n")
    assert lines.index("Zsófia Nagy") == lines.index("Recipient name") + 1
    value = next(s for s in screen.spans if s.text == "Zsófia Nagy")
    assert value.span_id == "bank-form-a:6" and value.hint == "Recipient name"


def test_entity_offsets_land_on_the_value_in_the_nodes_own_text(testset):
    screen = screen_of(testset, "bank-form-a")
    chunks = screen_chunks(screen, 10_000)
    line_start = next(a for a, _, t in chunks[0].lines if t == "Zsófia Nagy")
    out = spans_from_chunks(screen, chunks, [[Entity(line_start, line_start + 11, 0.9, "person")]])
    value = next(s for s in screen.spans if s.span_id == "bank-form-a:6")
    (e,) = out["bank-form-a:6"]
    assert value.text[e.start : e.end] == "Zsófia Nagy"
    assert out["bank-form-a:6:hint"] == []


def test_a_multiline_node_keeps_its_offsets_in_screen_mode(testset):
    screen = screen_of(testset, "note-recipe")
    node = next(s for s in screen.spans if s.span_id == "note-recipe:18")
    chunks = screen_chunks(screen, 10_000)
    chunk, (a, _b, _) = next(
        (c, ln) for c in chunks for ln in c.lines if ln[2] == node.text.replace("\n", " ")
    )
    target = node.text.index("玉米油")
    out = spans_from_chunks(
        screen, chunks, [[Entity(a + target, a + target + 3, 0.5, "x")] if c is chunk else [] for c in chunks]
    )
    (e,) = out["note-recipe:18"]
    assert node.text[e.start : e.end] == "玉米油"


def test_entities_past_a_nodes_end_are_clipped_to_it():
    from common.screens import Span

    s = Span("a:1", "a", "Ana", "text", "Text", "app", (), "", "", "")
    assert spans_from_texts([s], [[Entity(1, 9, 0.7, "p")]]) == {"a:1": [Entity(1, 3, 0.7, "p")]}


def test_chunks_never_exceed_the_limit_unless_one_line_is_longer():
    chunks = chunk_lines("b", ["aaaa", "bb", "cccccccccc", "d"], max_chars=7)
    assert [c.text for c in chunks] == ["aaaa\nbb", "cccccccccc", "d"]
    for c in chunks:
        for start, end, line in c.lines:
            assert c.text[start:end] == line


def test_dump_input_reads_hints_before_values_and_refuses_raw_dumps():
    screen = load_dump(DATA / "contacts-3.json")
    lines = screen_chunks(screen, 10_000)[0].text.split("\n")
    assert lines.index("Ana Kovač") == lines.index("Name") + 1
    with pytest.raises(ValueError, match="raw uitest dump"):
        load_dump(DATA / "dialer-1-cut.raw.json")
    assert [s.screen_id for s in load_dumps([DATA])] == ["chat-thread", "contacts-3"]


def _meta():
    return RunMeta("s", "v", "m", "mit", "1 MB", 0, "cuda", "screen", 1, 1, 1.0, 1.0, "cmd")


def test_written_file_is_one_line_per_scored_node_in_the_scorers_shape(tmp_path, testset):
    screens, scored = testset
    text_len = {s.span_id: len(s.text) for sc in screens for s in sc.spans}
    preds = {i: [] for i in scored}
    preds["bank-form-a:6"] = [Entity(0, 11, 0.93, "person")]
    path = write_run(tmp_path, "sys", scored, text_len, preds, _meta())
    rows = [json.loads(line) for line in path.read_text().splitlines()]
    assert [r["id"] for r in rows] == scored
    assert next(r for r in rows if r["id"] == "bank-form-a:6")["spans"] == [
        {"start": 0, "end": 11, "score": 0.93, "label": "person"}
    ]
    assert json.loads((tmp_path / "sys.meta.json").read_text())["size"] == "1 MB"
    assert read_predictions(path)["bank-form-a:6"] == [Entity(0, 11, 0.93, "person")]


def test_a_run_missing_a_scored_node_is_refused(tmp_path, testset):
    _, scored = testset
    with pytest.raises(ValueError, match="no prediction for 1"):
        write_run(tmp_path, "sys", scored, {}, {i: [] for i in scored[1:]}, _meta())


def test_a_span_outside_the_text_is_refused_instead_of_sent_to_the_scorer(tmp_path):
    with pytest.raises(ValueError, match="bad span"):
        write_run(tmp_path, "sys", ["a:1"], {"a:1": 3}, {"a:1": [Entity(2, 5, 0.5, "")]}, _meta())


@pytest.mark.parametrize("bad", [1.2, -0.1, float("nan"), True])
def test_a_score_outside_0_1_is_refused(tmp_path, bad):
    with pytest.raises(ValueError, match="score must be"):
        write_run(tmp_path, "sys", ["a:1"], {"a:1": 3}, {"a:1": [Entity(0, 3, bad, "")]}, _meta())


def test_near_certain_scores_stay_distinct_so_the_threshold_sweep_can_separate_them(tmp_path):
    preds = {"a:1": [Entity(0, 1, 0.9999999, ""), Entity(2, 3, 1.0, "")]}
    path = write_run(tmp_path, "sys", ["a:1"], {"a:1": 3}, preds, _meta())
    scores = [s["score"] for s in json.loads(path.read_text())["spans"]]
    assert scores == [0.9999999, 1.0]


def test_label_mode_prepends_the_field_label_and_counts_only_entities_on_the_value(testset):
    from common.textmap import clip, label_input

    screen = screen_of(testset, "bank-form-a")
    value = next(s for s in screen.spans if s.span_id == "bank-form-a:6")
    text, off = label_input(value)
    assert text.split("\n")[0] == "Recipient name"
    assert text[off:] == "Zsófia Nagy"
    label_hit = Entity(0, len("Recipient name"), 0.9, "x")
    value_hit = Entity(off, off + 6, 0.8, "person")
    assert clip([label_hit, value_hit], off, off + len(value.text)) == [Entity(0, 6, 0.8, "person")]


def test_judge_restricted_to_scored_nodes_gives_them_the_same_scores_with_fewer_prompts(testset):
    import zlib

    from baselines.systems import LlmJudge

    _, scored = testset
    screen = screen_of(testset, "bank-form-a")

    class FakeJudge(LlmJudge):
        def __init__(self):
            super().__init__()
            self.prompts = []

        def prompt(self, line, start, end, bundle, context):
            return f"{context}|{line}|{start}|{end}"

        def yes_prob(self, prompts):
            self.prompts.extend(prompts)
            return [zlib.crc32(p.encode()) / 2**32 for p in prompts]

    for context in ("span", "screen", "label"):
        full, part = FakeJudge(), FakeJudge()
        part.only = set(scored)
        a, b = full.score_screen(screen, context), part.score_screen(screen, context)
        ids = [i for i in scored if i in a]
        assert ids and all(a[i] == b[i] for i in ids)
        assert len(part.prompts) < len(full.prompts)


PAIRS = Path(__file__).resolve().parents[2] / "eval" / "pairs"


def test_text_only_mode_ties_on_identical_node_texts_even_when_batches_differ():
    from baselines.systems import EntitySystem

    rows = [json.loads(line) for line in (PAIRS / "nodes.jsonl").read_text().splitlines()[1:]]
    pair = next(r["pair"] for r in rows if r["pairType"] == "node")
    members = {r["member"]: r for r in rows if r["pair"] == pair}
    priv, harm = members["private"], members["harmless"]
    assert priv["text"] == harm["text"]
    screens, _ = load_test_screens(PAIRS)
    by_id = {s.screen_id: s for s in screens}
    two = [by_id[priv["screen"]], by_id[harm["screen"]]]
    assert len(two[0].spans) != len(two[1].spans) or [s.text for s in two[0].spans] != [
        s.text for s in two[1].spans
    ]

    class BatchNoise(EntitySystem):
        """Scores drift with batch composition, as padded GPU inference does in the last digits."""

        def entities(self, texts):
            noise = (sum(map(len, texts)) % 97) * 1e-7
            return [[Entity(0, len(t), 0.5 + noise, "x")] for t in texts]

    sys_ = BatchNoise()
    a = sys_.score_screen(two[0], "span")[priv["id"]]
    b = sys_.score_screen(two[1], "span")[harm["id"]]
    assert a == b


def test_dev_pairs_load_both_members_with_the_same_node_text():
    from common.screens import load_dev_pairs

    screens, scored = load_dev_pairs(DATA / "devpairs-cut")
    assert scored == ["pair-L0-a:3", "pair-L0-b:3", "pair-S0-a:3", "pair-S0-b:3"]
    spans = {s.span_id: s for sc in screens for s in sc.spans}
    assert spans["pair-L0-a:3"].text == spans["pair-L0-b:3"].text == "Rita Marks"


def test_prompt_tuning_refuses_the_frozen_sets():
    from baselines.tune_judge import main

    for frozen in ("/workspace/shared/testset", "/workspace/shared/pairs"):
        with pytest.raises(SystemExit):
            main(["--devpairs", frozen, "--out", "/tmp/x", "--variants", "judge-v3"])

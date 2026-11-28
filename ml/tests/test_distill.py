"""Distillation labeller on real generator output: 5 screens from `gen.py --n 60 --seed 77` and their
candidates from `ids-cli.ts` (synthetic personal data). The judge is a fake that answers from the word, so
these tests check what the labeller does with the judge's answers, not the judge."""

from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path

import pytest

from distill.agreement import auc, confident
from distill.label import Source, label_screens, main, parse_source, run_source

DATA = Path(__file__).parent / "data" / "distill"


class FakeJudge:
    max_chars = 3000

    def __init__(self, yes: set[str], unsure: set[str] = frozenset()) -> None:
        self.yes, self.unsure = yes, unsure
        self.prompts: list[tuple[str, str | None]] = []
        self.calls = 0

    def prompt(self, line: str, start: int, end: int, bundle: str, context: str | None) -> str:
        marked = f"{line[:start]}[[{line[start:end]}]]{line[end:]}"
        self.prompts.append((marked, context))
        return marked

    def yes_prob(self, prompts: list[str]) -> list[float]:
        self.calls += 1
        out = []
        for p in prompts:
            word = p.split("[[", 1)[1].split("]]", 1)[0]
            out.append(0.5 if word in self.unsure else 0.99 if word in self.yes else 0.01)
        return out


def records() -> list[dict]:
    return [json.loads(x) for x in (DATA / "gen.jsonl").read_text(encoding="utf-8").splitlines()]


def meta() -> list[dict]:
    return [json.loads(x) for x in (DATA / "gen.meta.jsonl").read_text(encoding="utf-8").splitlines()]


def rows_for(screen: str, judge: FakeJudge, drop_values: bool = False) -> list[dict]:
    recs = [r for r in records() if r["screen"] == screen]
    if drop_values:
        recs = [{k: v for k, v in r.items() if k != "values"} for r in recs]
    return label_screens(judge, "t", recs, [c for c in meta() if c["screen"] == screen])


def test_the_judge_sees_the_whole_screen_with_exactly_the_candidate_marked():
    judge = FakeJudge(set())
    rows_for("transfer_review-1", judge)
    marked, ctx = next(p for p in judge.prompts if p[0].startswith("Leslie "))
    assert marked == "Leslie [[Diamond]]"
    assert "Confirm transfer" in ctx and "GB53ADFH23212818786895" in ctx


def test_a_value_by_construction_keeps_its_label_when_the_judge_disagrees():
    rows = rows_for("transfer_review-1", FakeJudge(set()))
    value = next(r for r in rows if r["word"] == "Diamond" and r["node"] == 5)
    assert value["construction"] == 1 and value["target"] == 1.0 and value["p"] < 0.5
    assert "disagree" in value["flags"]


def test_a_screen_without_labels_gets_the_judges_probability_as_its_target():
    rows = rows_for("transfer_review-1", FakeJudge({"Diamond"}), drop_values=True)
    assert all(r["construction"] is None for r in rows)
    value = next(r for r in rows if r["word"] == "Diamond" and r["node"] == 5)
    assert value["target"] == value["p"] == 0.99
    assert not any("disagree" in r["flags"] for r in rows)


def test_harmless_words_next_to_a_judged_value_are_flagged_as_the_judges_weak_spot():
    rows = rows_for("chat_thread-6", FakeJudge({"Ho"}), drop_values=True)
    flags = {r["word"]: r["flags"] for r in rows}
    assert "value_node" in flags["hat"]  # "Herr Ho hat angerufen."
    assert "value_node" not in flags["Nacht"] and "value_node" not in flags["Ho"]


def test_an_uncertain_judge_answer_is_flagged_low_margin():
    rows = rows_for("settings-0", FakeJudge(set(), unsure={"Balance"}))
    flags = {r["word"]: r["flags"] for r in rows}
    assert "low_margin" in flags["Balance"] and "low_margin" not in flags["Settings"]


def test_meta_from_another_generator_run_is_refused_instead_of_mislabelled():
    cands = [dict(c, start=c["start"] + 1) if c["word"] == "Diamond" else c for c in meta()]
    with pytest.raises(ValueError, match="not at its offsets"):
        label_screens(FakeJudge(set()), "t", records(), cands)


def test_a_run_cut_into_slices_writes_the_same_labels_as_one_run(tmp_path):
    src = Source("gen", DATA / "gen.jsonl", DATA / "gen.meta.jsonl")
    one, sliced = tmp_path / "one", tmp_path / "sliced"
    one.mkdir()
    sliced.mkdir()
    assert run_source(FakeJudge({"Diamond", "Ho"}), src, one, deadline=float("inf"))
    judge = FakeJudge({"Diamond", "Ho"})
    slices = 0
    while not run_source(judge, src, sliced, deadline=0.0, clock=lambda: 1.0, group=2):
        slices += 1
    assert slices == 2  # 5 screens, 2 per group, one group per slice
    assert (sliced / "gen.jsonl").read_text() == (one / "gen.jsonl").read_text()
    assert len((one / "gen.jsonl").read_text().splitlines()) == len(meta())
    summary = json.loads((one / "gen.summary.json").read_text())
    assert summary["candidates"] == len(meta()) and summary["screens"] == 5
    assert not (sliced / "gen.part.jsonl").exists()


def test_a_slice_killed_mid_line_resumes_without_a_broken_or_duplicate_row(tmp_path):
    src = Source("gen", DATA / "gen.jsonl", DATA / "gen.meta.jsonl")
    run_source(FakeJudge(set()), src, tmp_path, deadline=0.0, clock=lambda: 1.0, group=2)
    part = tmp_path / "gen.part.jsonl"
    part.write_text(part.read_text() + '{"screen": "chat_thread-6", "no', encoding="utf-8")
    assert run_source(FakeJudge(set()), src, tmp_path, deadline=float("inf"))
    rows = [json.loads(x) for x in (tmp_path / "gen.jsonl").read_text().splitlines()]
    assert len(rows) == len(meta())


@pytest.mark.parametrize("path", ["/workspace/shared/testset/screens.jsonl", "eval/pairs/screens.jsonl"])
def test_the_frozen_evaluation_sets_are_never_labelled(path):
    with pytest.raises(argparse.ArgumentTypeError):
        parse_source(f"x={path},{path}.meta")


def test_a_finished_source_does_not_load_the_model_again(tmp_path):
    shutil.copy(DATA / "gen.meta.jsonl", tmp_path / "gen.jsonl")
    src = f"gen={DATA / 'gen.jsonl'},{DATA / 'gen.meta.jsonl'}"
    assert main(["--source", src, "--out", str(tmp_path), "--device", "cpu"]) == 0


def test_agreement_counts_judge_ties_as_half_so_a_saturated_judge_is_not_scored_perfect():
    # every candidate at p=0.99 except harmless "Senden": a judge that says yes to everything else
    rows = rows_for(
        "chat_thread-6", FakeJudge({"Gute", "Nacht", "und", "bis", "morgen", "Herr", "Ho", "hat"})
    )
    pos = [r for r in rows if r["construction"] == 1]
    neg = [r for r in rows if r["construction"] == 0]
    assert len(pos) == 1 and len(neg) == 8
    assert auc(rows) == pytest.approx((7 * 0.5 + 1) / 8)


def test_confident_disagreements_name_the_labelled_value_the_judge_calls_harmless():
    rows = rows_for("transfer_review-1", FakeJudge({"IBAN"}))
    missed, flagged = confident(rows)
    assert {r["word"] for r in missed} == {"Diamond"}
    assert [r["word"] for r in flagged] == ["IBAN"]

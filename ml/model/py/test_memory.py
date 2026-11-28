"""Simulated name memory: true recalls and over-marking decoys both occur, and the capture guard holds."""

import random

from memory import ui_words, with_memory
from templates import REGISTRY
from test_templates import build


def screens():
    for name in REGISTRY:
        yield from build(name, n=10)


def test_memory_holds_names_of_the_screen_and_some_harmless_collisions_but_no_ui_word():
    rng, ui = random.Random(0), ui_words()
    recalled = decoys = empty = 0
    for rec in screens():
        new = with_memory(rec, rng, ui)
        texts = {n["id"]: n["text"] for n in rec["raw"]["nodes"]}
        names = {texts[v["node"]][v["start"]:v["end"]].strip() for v in rec["values"] if v["type"] == "NAME"}
        if not new["memory"]:
            empty += 1
        for m in new["memory"]:
            assert " " in m or m.lower() not in ui, m
            if m in names:
                recalled += 1
            else:
                decoys += 1
                assert any(m in t for t in texts.values()), m
    assert recalled > 100 and decoys > 50 and empty > 100

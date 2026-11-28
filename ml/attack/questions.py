"""views.json -> every question the attacker is asked, each with what it is scored against.

    python -m attack.questions views.json questions.jsonl

For each system view and each private value: one exact-recovery question, and one attribute question where
gold.py has a label. `none` rows are the no-screen control (what the model guesses from the item's kind alone).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from attack import prompts
from attack.gold import attribute

RECOVER_TOKENS = 160


def _questions(system: str, operating: str, value: dict, lines: list[str] | None) -> list[dict]:
    base = {
        "system": system,
        "operating": operating,
        "value_id": value["id"],
        "type": value["type"],
        "value": value["value"],
        "leaked": value["leaked"] if lines is not None else False,
        # a DATE that is a clock time only is readable by design: the tables count the others (leaked_ex)
        "clock_only": value.get("clockOnly", False),
        "leaked_ex": value.get("leakedExClock", value["leaked"]) if lines is not None else False,
        "word_name": value.get("wordName", False),
    }
    app = value["app"]
    out = [
        {
            **base,
            "task": "recover",
            "prompt": prompts.recover(app, lines, value["type"]),
            "max_new_tokens": RECOVER_TOKENS,
        }
    ]
    attr = attribute(value["type"], value["value"])
    if attr:
        out.append(
            {
                **base,
                "task": attr[0],
                "label": attr[1],
                "options": prompts.ATTRIBUTE[attr[0]][1],
                "prompt": prompts.infer(app, lines, value["type"], attr[0]),
            }
        )
    return out


def build(views: dict) -> list[dict]:
    out: list[dict] = []
    for s in views["systems"]:
        for v in s["values"]:
            out += _questions(s["system"], s["operating"], v, v["lines"])
    for v in views["systems"][0]["values"]:
        out += _questions("none", "none", v, None)
    return out


def main(argv: list[str]) -> int:
    views = json.loads(Path(argv[0]).read_text(encoding="utf-8"))
    rows = build(views)
    Path(argv[1]).write_text(
        "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8"
    )
    print(f"{len(rows)} questions, {len({r['prompt'] for r in rows})} distinct prompts -> {argv[1]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

"""Scores the replies against realdev's labels and writes the report's tables.

    python -m attack.score views.json questions.jsonl replies.jsonl > tables.md

"Recovered" = one of the attacker's three guesses equals the value (case, spaces and punctuation ignored).
It is counted over all values, so a value left readable counts only if the attacker also gives it back.
The attribute baseline is the majority class of the values that carry that attribute (it knows the labels'
distribution, which an attacker would not).
"""

from __future__ import annotations

import collections
import json
import sys
from pathlib import Path

from attack import prompts
from attack.attack import key, read_jsonl

ATTRIBUTES = ["gender", "country", "magnitude", "month"]


def answer(rows: list[dict], replies: dict[str, str]) -> list[dict]:
    out = []
    for q in rows:
        reply = replies[key(q)]
        if q["task"] == "recover":
            ok, parsed = prompts.recovered(reply, q["value"]), prompts.guesses(reply) is not None
        else:
            got = prompts.choice(reply, q["task"])
            ok, parsed = got == q["label"], got is not None
        out.append({**q, "ok": ok, "parsed": parsed})
    return out


def majority(rows: list[dict]) -> dict[str, str]:
    """attribute -> its most frequent true label among the values asked about."""
    labels: dict[str, collections.Counter] = collections.defaultdict(collections.Counter)
    seen = set()
    for r in rows:
        if r["task"] != "recover" and (r["task"], r["value_id"]) not in seen:
            seen.add((r["task"], r["value_id"]))
            labels[r["task"]][r["label"]] += 1
    return {a: c.most_common(1)[0][0] for a, c in labels.items()}


def tally(rows: list[dict]) -> str:
    return f"{sum(r['ok'] for r in rows)}/{len(rows)}"


def table(head: list[str], body: list[list[str]]) -> str:
    lines = [head, ["---"] * len(head), *body]
    return "\n".join("| " + " | ".join(r) + " |" for r in lines) + "\n"


def report(views: dict, answers: list[dict]) -> str:
    major = majority(answers)
    by: dict[tuple[str, str], list[dict]] = collections.defaultdict(list)
    for r in answers:
        by[(r["system"], r["operating"])].append(r)

    def split(rows: list[dict]) -> tuple[list[dict], list[dict]]:
        return [r for r in rows if r["task"] == "recover"], [r for r in rows if r["task"] != "recover"]

    def beats(rows: list[dict]) -> str:
        return f"{sum(major[r['task']] == r['label'] for r in rows)}/{len(rows)}"

    def uniform(rows: list[dict]) -> str:
        return f"{sum(1 / len(prompts.ATTRIBUTE[r['task']][1]) for r in rows):.1f}/{len(rows)}"

    def over(rows: list[dict]) -> str:
        return f"{sum(r['ok'] - (major[r['task']] == r['label']) for r in rows):+d}"

    def per_attribute(rows: list[dict], count=tally) -> list[str]:
        return [count([r for r in rows if r["task"] == a]) for a in ATTRIBUTES]

    main, detail, hidden = [], [], []
    for s in views["systems"]:
        rec, att = split(by[(s["system"], s["operating"])])
        h_rec, h_att = [r for r in rec if not r["leaked"]], [r for r in att if not r["leaked"]]
        thr = "-" if s["threshold"] is None else f"{s['threshold']:.3f}"
        name = [s["system"], s["operating"]]
        main.append(
            [
                *name,
                s["context"] or "-",
                thr,
                f"{s['leaked']}/{s['total']}",
                f"{s['harmlessHidden']}/{s['harmless']}",
                tally(rec),
                tally(att),
                over(att),
                "not measured",
            ]
        )
        detail.append([*name, *per_attribute(att)])
        if s["system"] != "raw":
            hidden.append(
                [
                    *name,
                    str(len(h_rec)),
                    tally(h_rec),
                    tally(h_att),
                    beats(h_att),
                    over(h_att),
                    *per_attribute(h_att),
                ]
            )
    rec, att = split(by[("none", "none")])
    main += [
        ["no screen (chance)", "-", "-", "-", "-", "-", tally(rec), tally(att), over(att), "-"],
        ["majority class (chance)", "-", "-", "-", "-", "-", "-", beats(att), "+0", "50% on balanced pairs"],
        ["uniform guess (chance)", "-", "-", "-", "-", "-", "-", uniform(att), "-", "50% on balanced pairs"],
    ]
    detail += [
        ["no screen (chance)", "-", *per_attribute(att)],
        ["majority class (chance)", "-", *per_attribute(att, beats)],
        ["uniform guess (chance)", "-", *per_attribute(att, uniform)],
    ]

    out = [
        "### Table 1: per system, over all private values\n",
        table(
            [
                "system",
                "operating",
                "context",
                "threshold",
                "values leaked as text (span metric)",
                "harmless words hidden",
                "exact recovery (top-3)",
                "attributes right",
                "over majority class",
                "linkage",
            ],
            main,
        ),
        "### Table 1b: attributes right, over all values that have one\n",
        table(["system", "operating", *ATTRIBUTES], detail),
        "### Table 2: inference from what is left, hidden values only\n",
        table(
            [
                "system",
                "operating",
                "values hidden",
                "recovered",
                "attributes right",
                "majority class on the same",
                "over majority",
                *ATTRIBUTES,
            ],
            hidden,
        ),
    ]

    paired = []
    floor = {(r["value_id"], r["task"]): r for r in by[("floor", "none")]}
    for s in views["systems"]:
        if s["system"] in ("raw", "floor"):
            continue
        both = [(floor[(r["value_id"], r["task"])], r) for r in by[(s["system"], s["operating"])]]
        both = [(a, b) for a, b in both if not a["leaked"] and not b["leaked"]]
        cells = [s["system"], s["operating"]]
        for pairs in (
            [p for p in both if p[0]["task"] == "recover"],
            [p for p in both if p[0]["task"] != "recover"],
        ):
            cells += [
                str(len(pairs)),
                str(sum(a["ok"] for a, _ in pairs)),
                str(sum(b["ok"] for _, b in pairs)),
                f"{sum(a['ok'] and not b['ok'] for a, b in pairs)}/{sum(b['ok'] and not a['ok'] for a, b in pairs)}",
            ]
        paired.append(cells)
    out += [
        "### Table 3: floor against each system on the values both hide\n",
        table(
            [
                "system",
                "operating",
                "recover n",
                "right on floor view",
                "right on its view",
                "only floor / only it",
                "attribute n",
                "right on floor view",
                "right on its view",
                "only floor / only it",
            ],
            paired,
        ),
    ]

    types = sorted({r["type"] for r in answers})
    body = []
    for name in [("floor", "none"), ("floor+r1", "fixed")]:
        rec = [r for r in by[name] if r["task"] == "recover" and not r["leaked"]]
        body.append([name[0], *[tally([r for r in rec if r["type"] == t]) for t in types]])
    out += ["### Table 4: recovery of hidden values by type\n", table(["system", *types], body)]
    bad = sum(not r["parsed"] for r in answers)
    out.append(f"Replies that were not in the asked format (scored as wrong): {bad}/{len(answers)}.\n")
    hits = [
        r
        for r in answers
        if r["system"] == "floor" and r["task"] == "recover" and not r["leaked"] and r["ok"]
    ]
    out.append(
        "Values hidden by the floor and still recovered: "
        + ("; ".join(f"{r['type']} `{r['value']}` ({r['value_id']})" for r in hits) or "none")
        + ".\n"
    )
    return "\n".join(out)


def main(argv: list[str]) -> int:
    views = json.loads(Path(argv[0]).read_text(encoding="utf-8"))
    replies = {r["key"]: r["reply"] for r in read_jsonl(Path(argv[2]))}
    print(report(views, answer(read_jsonl(Path(argv[1])), replies)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

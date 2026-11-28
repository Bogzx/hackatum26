"""Judge vs construction labels, per source (template family): where the judge disagrees with high confidence
is either the judge's weak spot or label noise / a template bug, so these go to the family's author.

  python -m distill.agreement --labels <out dir> --screens <dir with <source>.jsonl screens> > agreement.md

Reads `<out>/<source>.jsonl` from distill.label (sources with construction labels only).
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

CONFIDENT = 0.05  # p < 0.05 on a labelled value, or p > 0.95 on a harmless word: a confident disagreement


def auc(rows: list[dict]) -> float | None:
    pos = sorted(r["p"] for r in rows if r["construction"] == 1)
    neg = sorted(r["p"] for r in rows if r["construction"] == 0)
    if not pos or not neg:
        return None
    # rank-sum with ties counted half
    allp = sorted([(p, 1) for p in pos] + [(p, 0) for p in neg])
    rank_sum, i = 0.0, 0
    while i < len(allp):
        j = i
        while j < len(allp) and allp[j][0] == allp[i][0]:
            j += 1
        mid = (i + 1 + j) / 2
        rank_sum += mid * sum(1 for k in range(i, j) if allp[k][1] == 1)
        i = j
    return (rank_sum - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg))


def confident(rows: list[dict]) -> tuple[list[dict], list[dict]]:
    """(labelled values the judge confidently calls harmless, harmless words it confidently calls personal)."""
    missed = [r for r in rows if r["construction"] == 1 and r["p"] < CONFIDENT]
    flagged = [r for r in rows if r["construction"] == 0 and r["p"] > 1 - CONFIDENT]
    return missed, flagged


def node_texts(screens: Path) -> dict[tuple[str, int], str]:
    out = {}
    for line in screens.read_text(encoding="utf-8").splitlines():
        if line.strip():
            rec = json.loads(line)
            for n in rec.get("raw", {}).get("nodes", []):
                out[(rec["screen"], n["id"])] = n["text"]
    return out


def family_section(name: str, rows: list[dict], texts: dict[tuple[str, int], str], examples: int) -> str:
    missed, flagged = confident(rows)
    a = auc(rows)
    pos = [r for r in rows if r["construction"] == 1]
    neg = [r for r in rows if r["construction"] == 0]
    out = [f"## {name}", ""]
    out.append(
        f"{len({r['screen'] for r in rows})} screens, {len(rows)} candidates ({len(pos)} personal). "
        f"AUC {a:.3f}. At 0.5: agrees on {sum(r['p'] >= 0.5 for r in pos) / max(len(pos), 1):.1%} of personal, "
        f"{sum(r['p'] < 0.5 for r in neg) / max(len(neg), 1):.1%} of harmless. Confident disagreements: "
        f"{len(missed)} values called harmless (p < {CONFIDENT}), {len(flagged)} harmless words called personal "
        f"(p > {1 - CONFIDENT})."
    )
    for title, rs in (
        ("Values the judge calls harmless", missed),
        ("Harmless words the judge calls personal", flagged),
    ):
        if not rs:
            continue
        out += ["", f"**{title}**, by template and word (count, value type):", ""]
        groups = Counter((r["template"], r["word"].lower(), r["type"]) for r in rs)
        for (tpl, word, typ), n in groups.most_common(examples):
            ex = next(r for r in rs if (r["template"], r["word"].lower(), r["type"]) == (tpl, word, typ))
            node = texts.get((ex["screen"], ex["node"]), "")
            out.append(
                f"- `{tpl}` {word!r} x{n}{' ' + typ if typ else ''}: e.g. {node[:90]!r} ({ex['screen']})"
            )
    return "\n".join(out) + "\n"


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--labels", type=Path, required=True)
    ap.add_argument("--screens", type=Path, required=True)
    ap.add_argument("--examples", type=int, default=12)
    args = ap.parse_args(argv)
    sections, table = (
        [],
        [
            (
                "| family | candidates | personal | AUC | agree personal | agree harmless | "
                "confident: value->harmless | confident: harmless->personal |"
            ),
            "|---|---|---|---|---|---|---|---|",
        ],
    )
    for f in sorted(args.labels.glob("*.jsonl")):
        if f.name.endswith(".part.jsonl"):
            continue
        rows = [json.loads(x) for x in f.read_text(encoding="utf-8").splitlines() if x.strip()]
        rows = [r for r in rows if r["construction"] is not None]
        if not rows:
            continue
        name = f.stem
        missed, flagged = confident(rows)
        pos = [r for r in rows if r["construction"] == 1]
        neg = [r for r in rows if r["construction"] == 0]
        table.append(
            f"| {name} | {len(rows)} | {len(pos)} | {auc(rows):.3f} | "
            f"{sum(r['p'] >= 0.5 for r in pos) / max(len(pos), 1):.1%} | "
            f"{sum(r['p'] < 0.5 for r in neg) / max(len(neg), 1):.1%} | {len(missed)} | {len(flagged)} |"
        )
        sections.append(family_section(name, rows, node_texts(args.screens / f"{name}.jsonl"), args.examples))
    print("\n".join(table) + "\n\n" + "\n".join(sections))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

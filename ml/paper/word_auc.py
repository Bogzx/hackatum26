"""Per-word scores on eval/realdev by token kind: the "where vs which word" figure.

Every scored word (a run of letters or digits, as the scorer counts them) of every scored node gets a kind:
- `value`: inside a gold private span;
- `neighbour`: harmless, in the same node as a value (the ordinary words of a message around a value);
- `personal-field` / `other-field`: harmless, in a node `realdev-field-labels.tsv` tags as a field label;
- `chrome`: every other harmless word.
Nodes that are core's control labels (`control_nodes.ts`) are left out: the phone never asks the detector about
them. A word's score is the highest score of a predicted span overlapping it (0 if none).

  python -m paper.word_auc --realdev <eval/realdev> --control <control.txt> --pred <name>=<file.jsonl> ... \\
      --csv <words.csv> > table.md

Prints, per system: the AUC of values against each harmless kind (bootstrap 95% interval) and the share of each
kind scoring >= 0.5. The CSV has one row per word (kind, node id, code-point start and end, one score column per system); no screen
text, so join it with eval/realdev/nodes.jsonl for the words.
"""

from __future__ import annotations

import argparse
import csv
import json
import random
import re
import sys
from pathlib import Path

WORD = re.compile(r"[^\W_]+")
KINDS = ("value", "neighbour", "personal-field", "other-field", "chrome")
HARMLESS = KINDS[1:]
FIELD_LABELS = Path(__file__).with_name("realdev-field-labels.tsv")


def field_labels(path: Path = FIELD_LABELS) -> dict[str, str]:
    out = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip() and not line.startswith("#"):
            node_id, kind, _text = line.split("\t")
            out[node_id] = kind
    return out


def scored_words(nodes: list[dict], control: set[str], labels: dict[str, str]) -> list[dict]:
    """One record per scored word outside control labels: id, start, end (code points), word, kind."""
    out = []
    for n in nodes:
        if n["id"] in control:
            continue
        for m in WORD.finditer(n["text"]):
            a, b = m.start(), m.end()
            if any(a < g["end"] and b > g["start"] for g in n["spans"]):
                kind = "value"
            elif n["spans"]:
                kind = "neighbour"
            else:
                kind = labels.get(n["id"], "chrome")
            out.append({"id": n["id"], "start": a, "end": b, "word": m.group(), "kind": kind})
    return out


def word_scores(words: list[dict], preds: dict[str, list[dict]]) -> list[float]:
    out = []
    for w in words:
        spans = preds.get(w["id"], [])
        out.append(
            max((s["score"] for s in spans if s["start"] < w["end"] and s["end"] > w["start"]), default=0.0)
        )
    return out


def auc(pos: list[float], neg: list[float]) -> float:
    """P(a value word scores above a harmless word), ties counted half."""
    if not pos or not neg:
        return float("nan")
    allp = sorted([(p, 1) for p in pos] + [(p, 0) for p in neg])
    rank_sum, i = 0.0, 0
    while i < len(allp):
        j = i
        while j < len(allp) and allp[j][0] == allp[i][0]:
            j += 1
        rank_sum += (i + 1 + j) / 2 * sum(1 for k in range(i, j) if allp[k][1] == 1)
        i = j
    return (rank_sum - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg))


def bootstrap(pos: list[float], neg: list[float], reps: int = 1000, seed: int = 0) -> tuple[float, float]:
    r = random.Random(seed)
    vals = sorted(auc([r.choice(pos) for _ in pos], [r.choice(neg) for _ in neg]) for _ in range(reps))
    return vals[int(0.025 * reps)], vals[int(0.975 * reps) - 1]


def read_preds(path: Path) -> dict[str, list[dict]]:
    out = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            rec = json.loads(line)
            out[rec["id"]] = rec.get("spans", [])
    return out


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--realdev", type=Path, required=True)
    ap.add_argument("--control", type=Path, required=True)
    ap.add_argument("--pred", action="append", required=True, help="<name>=<file.jsonl>")
    ap.add_argument("--csv", type=Path)
    args = ap.parse_args(argv)
    nodes = [
        r
        for r in (
            json.loads(x)
            for x in (args.realdev / "nodes.jsonl").read_text(encoding="utf-8").splitlines()
            if x
        )
        if r.get("kind") == "node"
    ]
    control = set(args.control.read_text(encoding="utf-8").split())
    words = scored_words(nodes, control, field_labels())
    counts = {k: sum(w["kind"] == k for w in words) for k in KINDS}
    print(
        f"realdev: {len(words)} scored words outside control labels; "
        + ", ".join(f"{k} {counts[k]}" for k in KINDS)
        + "\n"
    )
    head = "| system | " + " | ".join(f"AUC value vs {k}" for k in (*HARMLESS, "all harmless")) + " | "
    head += " | ".join(f">=0.5: {k}" for k in KINDS) + " |"
    print(head)
    print("|" + "---|" * (2 + len(HARMLESS) + len(KINDS)))
    columns = {}
    for item in args.pred:
        name, _, path = item.partition("=")
        scores = word_scores(words, read_preds(Path(path)))
        columns[name] = scores
        by = {k: [s for s, w in zip(scores, words, strict=True) if w["kind"] == k] for k in KINDS}
        cells = []
        for k in (*HARMLESS, "all"):
            neg = [s for h in HARMLESS for s in by[h]] if k == "all" else by[k]
            lo, hi = bootstrap(by["value"], neg)
            cells.append(f"{auc(by['value'], neg):.3f} [{lo:.2f}, {hi:.2f}]")
        cells += [f"{sum(s >= 0.5 for s in by[k]) / max(len(by[k]), 1):.0%}" for k in KINDS]
        print(f"| {name} | " + " | ".join(cells) + " |")
    if args.csv:
        with args.csv.open("w", newline="", encoding="utf-8") as fh:
            wr = csv.writer(fh)
            wr.writerow(["kind", "id", "start", "end", *columns])
            for i, w in enumerate(words):
                wr.writerow(
                    [
                        w["kind"],
                        w["id"],
                        w["start"],
                        w["end"],
                        *(f"{columns[c][i]:.6g}" for c in columns),
                    ]
                )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

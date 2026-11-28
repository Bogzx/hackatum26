"""A seeded, stratified sample of devhard's private values: the ids E8b asks the attacker about.

    python -m attack.sample eval/devhard/nodes.jsonl sample.json

One value per distinct (type, value string): devhard repeats a name on its screen and across nodes, so the
first occurrence stands for it. Within a type the order is a seeded shuffle; the quota per type is below.
DATE is split: values that are a clock time only (readable by design) are a separate stratum.
"""

from __future__ import annotations

import json
import random
import sys
from pathlib import Path

SEED = 8128
QUOTA = {
    "NAME": 160,
    "ORG": 15,
    "DATE": 30,
    "DATE-CLOCK": 10,
    "PHONE": 20,
    "ADDRESS": 20,
    "AMOUNT": 20,
    "IBAN": 8,
    "ID": 5,
    "SECRET": 5,
    "SENSITIVE": 12,
}


def stratum(span: dict, node_text: str) -> str:
    if span["type"] == "DATE" and not any(ch.isalpha() or ch in ".年" for ch in span["value"]):
        return "DATE-CLOCK"
    return span["type"]


def sample(nodes: list[dict], seed: int = SEED) -> list[dict]:
    pool: dict[str, dict[tuple[str, str], dict]] = {k: {} for k in QUOTA}
    for node in nodes:
        for i, span in enumerate(node["spans"]):
            row = {"id": f"{node['id']}#{i}", "type": span["type"], "value": span["value"]}
            pool[stratum(span, node["text"])].setdefault((span["type"], span["value"]), row)
    rng = random.Random(seed)
    out: list[dict] = []
    for name, quota in QUOTA.items():
        rows = sorted(pool[name].values(), key=lambda r: r["id"])
        rng.shuffle(rows)
        out += rows[:quota]
    return sorted(out, key=lambda r: r["id"])


def main(argv: list[str]) -> int:
    nodes = [
        json.loads(line)
        for line in Path(argv[0]).read_text(encoding="utf-8").splitlines()
        if line.strip() and json.loads(line)["kind"] == "node"
    ]
    rows = sample(nodes)
    Path(argv[1]).write_text(
        json.dumps({"seed": SEED, "quota": QUOTA, "ids": [r["id"] for r in rows]}, indent=1) + "\n",
        encoding="utf-8",
    )
    counts = {k: sum(1 for r in rows if stratum(r, "") == k) for k in QUOTA}
    print(f"{len(rows)} values, seed {SEED}: {counts}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

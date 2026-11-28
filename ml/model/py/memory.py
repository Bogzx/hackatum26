"""Simulated name memory for training screens: the names the phone would remember from earlier screens of the same
session (a Name/Recipient/Sender field, a contact page, a vault value), so core's encoder can mark candidates that
are part of a remembered name (m:name) exactly as on the phone.

Each record gets "memory": a list of names. Half the screens are early in a session (empty memory). On the rest,
each NAME value on the screen was seen earlier in a strong slot with probability RECALL (the whole value when it has
several words, else the single word), and with probability DECOY the memory also holds a name that collides with a
harmless word on the screen (a stored "Rose" meeting a "Rose" product), which is how a remembered name over-marks.
Words of the floor's UI and stock-app lists are never stored as a single-word name (the capture rule's guard).

Usage: python memory.py --in <gen.jsonl> --out <out.jsonl> --seed <s>
"""

from __future__ import annotations

import argparse
import json
import random
import re

import lexicon as L

SESSION = 0.5
RECALL = 0.7
DECOY = 0.3
WORD = re.compile(r"[^\W\d_]+(?:['’-][^\W\d_]+)*")


def ui_words() -> set[str]:
    lists = L.allow_lists()
    return {w.lower() for k in ("ui", "platform") for w in lists.get(k, [])}


def with_memory(rec: dict, rng: random.Random, ui: set[str]) -> dict:
    memory: list[str] = []
    if rng.random() < SESSION:
        texts = {n["id"]: n["text"] for n in rec["raw"]["nodes"]}
        labelled: dict[int, list[tuple[int, int]]] = {}
        for v in rec["values"]:
            labelled.setdefault(v["node"], []).append((v["start"], v["end"]))
            if v["type"] != "NAME":
                continue
            name = texts[v["node"]][v["start"]:v["end"]].strip()
            if name and rng.random() < RECALL and (" " in name or name.lower() not in ui):
                memory.append(name)
        if rng.random() < DECOY:
            harmless = []
            for nid, t in texts.items():
                for m in WORD.finditer(t):
                    inside = any(a < m.end() and m.start() < b for a, b in labelled.get(nid, []))
                    w = m.group(0)
                    if not inside and w[0].isupper() and len(w) > 2 and w.lower() not in ui:
                        harmless.append(w)
            if harmless:
                memory.append(rng.choice(harmless))
    return {**rec, "memory": sorted(set(memory))}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="inp", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--seed", type=int, default=0)
    a = ap.parse_args()
    rng, ui = random.Random(a.seed), ui_words()
    n = with_mem = 0
    with open(a.inp, encoding="utf-8") as fh, open(a.out, "w", encoding="utf-8") as out:
        for line in fh:
            if not line.strip():
                continue
            rec = with_memory(json.loads(line), rng, ui)
            n += 1
            with_mem += bool(rec["memory"])
            out.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(f"{a.inp}: {n} screens, {with_mem} with a non-empty memory")


if __name__ == "__main__":
    main()

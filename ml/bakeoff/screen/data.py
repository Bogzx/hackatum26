"""Candidates grouped by screen (numpy only). A prefix is ids-cli output: .ids.bin, .labels.bin, .meta.jsonl, whose
rows are contiguous per screen."""

import json

import numpy as np

SEQ = 64
MAX_PER_SCREEN = 64  # the phone asks about at most 48 of a screen's words; longer screens are cut into pieces


def read(prefix: str) -> tuple[np.ndarray, np.ndarray | None, np.ndarray, list[str], list[str]]:
    """ids [N, 64] int16, labels (None without the file), node [N], screen id per row, template per row."""
    ids = np.fromfile(prefix + ".ids.bin", dtype="<i4").reshape(-1, SEQ).astype(np.int16)
    try:
        labels = np.fromfile(prefix + ".labels.bin", dtype=np.uint8)
    except FileNotFoundError:
        labels = None
    node, screen, template = [], [], []
    with open(prefix + ".meta.jsonl", encoding="utf-8") as fh:
        for line in fh:
            m = json.loads(line)
            node.append(m["node"])
            screen.append(m["screen"])
            template.append(m.get("template", ""))
    if len(node) != len(ids) or (labels is not None and len(labels) != len(ids)):
        raise ValueError(f"{prefix}: ids, labels and meta disagree")
    return ids, labels, np.array(node, np.int16), screen, template


def pieces(screen: list[str], limit: int = MAX_PER_SCREEN) -> np.ndarray:
    """[S, 2] (first row, rows): one piece per run of rows of the same screen, cut every `limit` rows."""
    out = []
    start = 0
    for i in range(1, len(screen) + 1):
        if i == len(screen) or screen[i] != screen[start] or i - start == limit:
            out.append((start, i - start))
            start = i
    return np.array(out, np.int64).reshape(-1, 2)


def batches(parts: np.ndarray, order: np.ndarray, rows: int):
    """Groups of pieces in `order`, each group holding about `rows` candidates."""
    group, n = [], 0
    for p in order:
        group.append(p)
        n += parts[p, 1]
        if n >= rows:
            yield parts[group]
            group, n = [], 0
    if group:
        yield parts[group]


def slots(group: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """For a group of pieces: the rows to load (flat), and [S, C] indices into that flat list, -1 for padding."""
    rows = np.concatenate([np.arange(s, s + n) for s, n in group])
    slot = np.full((len(group), int(group[:, 1].max())), -1, np.int64)
    at = 0
    for i, (_, n) in enumerate(group):
        slot[i, :n] = np.arange(at, at + n)
        at += n
    return rows, slot

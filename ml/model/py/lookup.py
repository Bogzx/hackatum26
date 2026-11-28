"""Flat "lookup" variants of generated screens: what the Mate's UiTest reader (DriverLookupSource.ets) reads from
a screen. It finds only Text, Button and input components (TextInput, TextArea, SearchField), every one a child of
the root (the window), in reading order (top, then left); Buttons are `clickable`, inputs `editable` (+ `focused`,
`password` when the text is hidden); hints are read only for inputs, and an icon-only Button gets its developer
key, which core's withKeyHints turns into lower-case words ("detail edit menu"). A sheet is read together with the
page behind it. The transform keeps every labelled value (node text and type); only node ids change.

Synthetic data only. Never reads the frozen test set.

Usage: python lookup.py --in <gen.jsonl> --out <out.jsonl> --rate <r> --seed <s> [--sheet-rate <r>]
Writes every input line, each followed (a `rate` share of them) by its flat variant, screen id + "~lookup".
"""

from __future__ import annotations

import argparse
import json
import random

INPUT_ROLES = {"TextInput": "TextInput", "TextField": "TextInput", "TextArea": "TextArea", "Search": "SearchField",
               "SearchField": "SearchField"}
BUTTON_ROLES = {"Button", "BackButton"}
SHEET_ROLES = {"Sheet", "SheetPage", "Dialog"}
# The reader finds each type in this order, then sorts by position (a stable sort): ties keep it.
TYPE_ORDER = ["Text", "Button", "TextInput", "TextArea", "SearchField"]
HIDDEN_CHARS = "*•●"
SUFFIX = "~lookup"

# Words of developer keys on icon buttons, as withKeyHints leaves them (lower case, control noise dropped):
# an optional object, an action, an optional widget word.
KEY_OBJECTS = ["detail", "phone", "contact", "message", "title", "list", "photo", "file", "item", "search", "top",
               "bottom", "nav", "tool", "header", "page", "group", "account", "note", "calendar", "event", "media",
               "card", "chat", "call", "setting", "home", "tab"]
KEY_ACTIONS = ["edit", "add", "more", "back", "close", "cancel", "delete", "share", "send", "save", "done", "call",
               "search", "menu", "filter", "sort", "refresh", "next", "prev", "play", "pause", "scan", "attach",
               "emoji", "voice", "camera", "favorite", "select", "expand", "collapse", "clear", "confirm", "dial",
               "copy", "move", "open", "settings", "guide", "info", "help", "left", "right"]
KEY_WIDGETS = ["menu", "item", "icon", "image", "bar", "view", "panel", "entry", "row"]
NO_KEY = 0.3  # icon buttons without a key, or with none of the common words in it: no hint


def key_hint(rng: random.Random) -> str:
    if rng.random() < NO_KEY:
        return ""
    words = []
    if rng.random() < 0.55:
        words.append(rng.choice(KEY_OBJECTS))
    words.append(rng.choice(KEY_ACTIONS))
    if rng.random() < 0.35:
        words.append(rng.choice(KEY_WIDGETS))
    return " ".join(dict.fromkeys(words))  # each word once, as keyWords does


def _hidden(text: str) -> bool:
    return bool(text) and all(c in HIDDEN_CHARS for c in text)


def _flat(rec: dict, rng: random.Random) -> list[tuple[dict, list[dict]]]:
    """The nodes the reader finds on one record, each with its labels (node ids unset)."""
    nodes = rec["raw"]["nodes"]
    by_id = {n["id"]: n for n in nodes}
    kids: dict[int, list[int]] = {}
    for n in nodes:
        kids.setdefault(n["parent"], []).append(n["id"])
    labels: dict[int, list[dict]] = {}
    for v in rec["values"]:
        labels.setdefault(v["node"], []).append(v)

    def below(i: int) -> list[dict]:
        out, todo = [], list(kids.get(i, []))
        while todo:
            j = todo.pop()
            out.append(by_id[j])
            todo.extend(kids.get(j, []))
        return out

    def bounds(n: dict) -> list[int]:  # the reader always gets bounds: a node without them has its container's
        hops = 0
        while len(n["bounds"]) != 4 and n["parent"] in by_id and hops <= len(nodes):
            n, hops = by_id[n["parent"]], hops + 1
        return list(n["bounds"]) if len(n["bounds"]) == 4 else list(nodes[0]["bounds"])

    def typed_below(i: int) -> set[tuple[str, str]]:
        return {(by_id[v["node"]]["text"][v["start"]:v["end"]], v["type"])
                for d in below(i) for v in labels.get(d["id"], [])}

    found = []
    for n in nodes:
        if n["parent"] < 0:
            continue
        role, flags, hint, text = None, [], "", n["text"]
        under = below(n["id"])
        mine = {(text[v["start"]:v["end"]], v["type"]) for v in labels.get(n["id"], [])}
        if n["role"] in INPUT_ROLES or "editable" in n["flags"]:
            if not any(d["role"] in INPUT_ROLES or "editable" in d["flags"] for d in under):  # else a container
                role, hint = INPUT_ROLES.get(n["role"], "TextInput"), n["hint"]
                flags = ["editable"] + [f for f in ("focused",) if f in n["flags"]]
                if "password" in n["flags"] or _hidden(text):
                    flags.append("password")
        elif n["role"] in BUTTON_ROLES:
            role, flags = "Button", ["clickable"]
            if text == "" and n["role"] == "BackButton":
                hint = "back" if rng.random() < 0.7 else ""
            elif text == "":
                hint = key_hint(rng)
        elif n["role"] == "Text" or (text and not any(d["text"] for d in under)):
            # Text a container holds for its children (an accessibility merge, "Name, 10.2 MB") is read from
            # the children only.
            role = "Text"
        if role is None:
            if not mine <= typed_below(n["id"]):  # a dropped container's labels must be on its children
                raise ValueError(f"{rec['screen']}: labelled node {n['id']} ({n['role']}) would be dropped")
            continue
        node = {"id": -1, "role": role, "text": text, "hint": hint, "bounds": bounds(n), "flags": flags, "parent": 0}
        found.append((node, [dict(v) for v in labels.get(n["id"], [])]))
    return found


def has_sheet(rec: dict) -> bool:
    return any(n["role"] in SHEET_ROLES for n in rec["raw"]["nodes"])


def _page_part(rec: dict) -> list[list[int]]:
    """Boxes of a sheet screen's own page part: every node but the sheets and dialogs, what is under them and
    what holds them (the root, wrappers)."""
    nodes = rec["raw"]["nodes"]
    by_id = {n["id"]: n for n in nodes}
    sheet = {n["id"] for n in nodes if n["role"] in SHEET_ROLES}
    holders = set()
    for i in sheet:
        n, hops = by_id[i], 0
        while n["parent"] in by_id and hops <= len(nodes):
            n, hops = by_id[n["parent"]], hops + 1
            holders.add(n["id"])
    grew = True
    while grew:
        more = {n["id"] for n in nodes if n["parent"] in sheet} - sheet
        sheet |= more
        grew = bool(more)
    return [n["bounds"] for n in nodes if n["id"] not in sheet | holders and len(n["bounds"]) == 4]


def _meet(a: list[int], b: list[int]) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def to_lookup(rec: dict, rng: random.Random, behind: dict | None = None) -> dict:
    """The record as the lookup reader reads it. `behind`: the page under a sheet or dialog, read with it, less
    what the record's own page part covers (its status bar, a title bar it keeps)."""
    found = _flat(rec, rng)
    if behind is not None:
        page = _page_part(rec)
        found += [x for x in _flat(behind, rng) if not any(_meet(x[0]["bounds"], b) for b in page)]
    order = sorted(range(len(found)), key=lambda k: (found[k][0]["bounds"][1], found[k][0]["bounds"][0],
                                                     TYPE_ORDER.index(found[k][0]["role"]), k))
    root = dict(rec["raw"]["nodes"][0], id=0, role="root", text="", hint="", flags=[], parent=-1)
    out_nodes, values = [root], []
    for k in order:
        node, labs = found[k]
        node["id"] = len(out_nodes)
        out_nodes.append(node)
        for v in labs:
            v["node"] = node["id"]
            values.append(v)
    values.sort(key=lambda v: (v["node"], v["start"]))
    out = {k: v for k, v in rec.items() if k not in ("raw", "values")}
    out["screen"] = rec["screen"] + SUFFIX
    out["raw"] = {"kind": "ok", "app": rec["raw"]["app"], "nodes": out_nodes}
    out["values"] = values
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="inp", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--rate", type=float, default=0.3, help="share of screens that get a flat variant")
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--sheet-rate", type=float, default=0.5,
                    help="share of flat sheet/dialog screens read with another screen of the same app behind them")
    a = ap.parse_args()
    rng = random.Random(a.seed)
    with open(a.inp, encoding="utf-8") as fh:
        recs = [json.loads(line) for line in fh if line.strip()]
    by_app: dict[str, list[dict]] = {}
    for r in recs:
        if not has_sheet(r):
            by_app.setdefault(r["raw"]["app"], []).append(r)
    n = 0
    with open(a.out, "w", encoding="utf-8") as fh:
        for r in recs:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
            if rng.random() >= a.rate:
                continue
            pages = by_app.get(r["raw"]["app"], [])
            behind = rng.choice(pages) if has_sheet(r) and pages and rng.random() < a.sheet_rate else None
            fh.write(json.dumps(to_lookup(r, rng, behind), ensure_ascii=False) + "\n")
            n += 1
    print(f"{len(recs)} screens, {n} flat variants -> {a.out}")


if __name__ == "__main__":
    main()

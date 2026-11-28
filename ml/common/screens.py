"""Reads screens into text spans, the unit every baseline scores. Two sources, one shape:

- the frozen test set (`eval/testset/screens.jsonl`: RawScreens as the phone's screen reader produces
  them, WireNode-like nodes with role, text, hint, bounds, flags, parent). Span ids are the test
  set's node ids (`<screen>:<node>`) for `text`, `<screen>:<node>:hint` for hints.
- raw emulator dumps (`oniro-app dump layout`, `{"display", "tree"}`), for sanity runs on screens
  outside the test set. Span ids are `<file stem>/<child path>:<field>`.

A span is one non-empty text field of one node. Hints come first in a node because an input's hint
is its label and should precede its value in screen context.
"""

from __future__ import annotations

import dataclasses
import json
from dataclasses import dataclass, field
from pathlib import Path

DUMP_FIELDS = ("hint", "text", "desc")


@dataclass(frozen=True)
class Span:
    span_id: str
    screen_id: str
    text: str
    field: str  # "text", "hint" or "desc"
    role: str  # node type, e.g. Text, TextInput, Button
    bundle: str  # app / window bundle ("" if unknown)
    bounds: tuple[float, ...]  # as the source gives them, () if absent
    hint: str  # the node's hint (a field label for inputs), "" if none
    prev_text: str  # previous span's text in the same window, "" at the start
    next_text: str  # next span's text in the same window, "" at the end
    # The test set's own context for a scored node (nodes.jsonl "context"); empty for other spans.
    field_label: str = ""
    before: tuple[str, ...] = ()
    after: tuple[str, ...] = ()


@dataclass(frozen=True)
class Screen:
    screen_id: str
    spans: list[Span] = field(default_factory=list)

    def windows(self) -> dict[str, list[Span]]:
        """Spans grouped by window bundle, in reading order (the UI context of a span)."""
        out: dict[str, list[Span]] = {}
        for s in self.spans:
            out.setdefault(s.bundle, []).append(s)
        return out


def _link(screen_id: str, raw: list[dict]) -> Screen:
    spans: list[Span] = []
    for i, r in enumerate(raw):
        prev = raw[i - 1] if i > 0 else None
        nxt = raw[i + 1] if i + 1 < len(raw) else None
        prev_text = prev["text"] if prev is not None and prev["bundle"] == r["bundle"] else ""
        next_text = nxt["text"] if nxt is not None and nxt["bundle"] == r["bundle"] else ""
        spans.append(Span(**r, prev_text=prev_text, next_text=next_text))
    return Screen(screen_id=screen_id, spans=spans)


# --- the frozen test set -------------------------------------------------------------------------


def parse_test_screen(record: dict) -> Screen:
    if record.get("kind", "screen") != "screen" or record.get("raw", {}).get("kind") != "ok":
        raise ValueError(f"not an ok test-set screen record: {str(record)[:80]}")
    screen_id, raw_screen = record["screen"], record["raw"]
    app = raw_screen.get("app", "")
    raw: list[dict] = []
    for node in raw_screen["nodes"]:
        hint = node.get("hint", "") or ""
        for f, value in (("hint", hint), ("text", node.get("text", "") or "")):
            if not value.strip():
                continue
            suffix = "" if f == "text" else ":hint"
            raw.append(
                {
                    "span_id": f"{screen_id}:{node['id']}{suffix}",
                    "screen_id": screen_id,
                    "text": value,
                    "field": f,
                    "role": node.get("role", ""),
                    "bundle": app,
                    "bounds": tuple(node.get("bounds", ())),
                    "hint": hint,
                }
            )
    return _link(screen_id, raw)


def load_test_screens(testset_dir: Path) -> tuple[list[Screen], list[str]]:
    """The test set's screens and the ids of the nodes it scores (nodes.jsonl), in file order."""
    screens = [
        parse_test_screen(json.loads(line))
        for line in (testset_dir / "screens.jsonl").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    scored: list[str] = []
    contexts: dict[str, dict] = {}
    for line in (testset_dir / "nodes.jsonl").read_text(encoding="utf-8").splitlines():
        if line.strip():
            rec = json.loads(line)
            if rec.get("kind") == "node":
                scored.append(rec["id"])
                contexts[rec["id"]] = rec.get("context", {})
    known = {s.span_id for sc in screens for s in sc.spans}
    missing = [i for i in scored if i not in known]
    if missing:
        raise ValueError(f"scored nodes not on any screen: {missing[:5]}")
    screens = [
        Screen(sc.screen_id, [_with_context(s, contexts.get(s.span_id)) for s in sc.spans]) for sc in screens
    ]
    return screens, scored


def _with_context(span: Span, ctx: dict | None) -> Span:
    if not ctx:
        return span
    return dataclasses.replace(
        span,
        field_label=ctx.get("label", "") or "",
        before=tuple(ctx.get("before", [])),
        after=tuple(ctx.get("after", [])),
    )


def load_dev_pairs(pairs_dir: Path) -> tuple[list[Screen], list[str]]:
    """ml-model's generated dev pairs (`screens.jsonl` + `pairs.jsonl`): screens and the ids of both members
    of every pair. The screens' `values` (labels) are never read."""
    screens = [
        parse_test_screen(json.loads(line))
        for line in (pairs_dir / "screens.jsonl").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    scored: list[str] = []
    for line in (pairs_dir / "pairs.jsonl").read_text(encoding="utf-8").splitlines():
        if line.strip():
            p = json.loads(line)
            scored.extend([p["a"]["id"], p["b"]["id"]])
    scored = list(dict.fromkeys(scored))
    known = {s.span_id for sc in screens for s in sc.spans}
    missing = [i for i in scored if i not in known]
    if missing:
        raise ValueError(f"pair members not on any screen: {missing[:5]}")
    return screens, scored


# --- raw emulator dumps ----------------------------------------------------------------------------


def _walk(node: dict, path: str, bundle: str, out: list[tuple[str, str, dict]]) -> None:
    bundle = node.get("bundle", bundle)
    out.append((path, bundle, node))
    for i, child in enumerate(node.get("children", [])):
        _walk(child, f"{path}.{i}" if path else str(i), bundle, out)


def parse_dump(screen_id: str, dump: dict) -> Screen:
    if "tree" not in dump or not isinstance(dump["tree"], dict):
        raise ValueError(f"{screen_id}: not a layout dump (no 'tree' object)")
    nodes: list[tuple[str, str, dict]] = []
    _walk(dump["tree"], "", "", nodes)
    raw: list[dict] = []
    for path, bundle, node in nodes:
        if "attributes" in node:
            raise ValueError(f"{screen_id}: raw uitest dump (attributes form), use the plain dump")
        hint = node.get("hint") if isinstance(node.get("hint"), str) else ""
        for f in DUMP_FIELDS:
            value = node.get(f)
            if isinstance(value, str) and value.strip():
                raw.append(
                    {
                        "span_id": f"{screen_id}/{path or 'root'}:{f}",
                        "screen_id": screen_id,
                        "text": value,
                        "field": f,
                        "role": str(node.get("type", "")),
                        "bundle": bundle,
                        "bounds": tuple(node.get("b", ())),
                        "hint": hint,
                    }
                )
    return _link(screen_id, raw)


def load_dump(path: Path) -> Screen:
    return parse_dump(path.stem, json.loads(path.read_text(encoding="utf-8")))


def load_dumps(paths: list[Path]) -> list[Screen]:
    """Loads every `*.json` dump under the given files/dirs (skips `*.raw.json`), sorted by id."""
    files: list[Path] = []
    for p in paths:
        files.extend(sorted(p.glob("*.json")) if p.is_dir() else [p])
    screens = [load_dump(f) for f in files if not f.name.endswith(".raw.json")]
    ids = [s.screen_id for s in screens]
    dupes = sorted({i for i in ids if ids.count(i) > 1})
    if dupes:
        raise ValueError(f"duplicate screen ids: {dupes}")
    return sorted(screens, key=lambda s: s.screen_id)

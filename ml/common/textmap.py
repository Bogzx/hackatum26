"""Turns spans into model input text and model entities back into per-span character spans.

Two input modes, so a baseline is measured with and without UI context:
- "span": each span's text alone (what a per-node detector sees).
- "screen": the window's distinct span texts, one per line, in reading order, so a label line
  ("IBAN", "Name") sits right before its value; long windows are cut into chunks at line breaks.
- "label": the span with its field label and neighbours prepended, one per line (the test set's own
  context for scored nodes, else the node's hint and the previous/next span); only entities inside the
  span count.
Line breaks inside a text become spaces (same length), so offsets map back 1:1.
"""

from __future__ import annotations

from dataclasses import dataclass

from .screens import Screen, Span


@dataclass(frozen=True)
class Entity:
    start: int  # char (code point) offsets into the text the model was given, end exclusive
    end: int
    score: float
    label: str


@dataclass(frozen=True)
class Chunk:
    bundle: str  # window the lines come from
    text: str
    lines: list[tuple[int, int, str]]  # (start, end, line text) per line in `text`


def one_line(text: str) -> str:
    return text.replace("\r", " ").replace("\n", " ")


def chunk_lines(bundle: str, lines: list[str], max_chars: int) -> list[Chunk]:
    """Joins lines with "\\n" into chunks of at most max_chars (a longer single line is its own chunk)."""
    groups: list[list[str]] = []
    size = 0
    for line in lines:
        if groups and size + 1 + len(line) <= max_chars:
            groups[-1].append(line)
            size += 1 + len(line)
        else:
            groups.append([line])
            size = len(line)
    chunks = []
    for group in groups:
        pos, spans = 0, []
        for line in group:
            spans.append((pos, pos + len(line), line))
            pos += len(line) + 1
        chunks.append(Chunk(bundle=bundle, text="\n".join(group), lines=spans))
    return chunks


def screen_chunks(screen: Screen, max_chars: int) -> list[Chunk]:
    """Chunks per window; each distinct text once (a text repeated on a screen is one line)."""
    chunks: list[Chunk] = []
    for bundle, spans in screen.windows().items():
        lines = list(dict.fromkeys(one_line(s.text) for s in spans))
        chunks.extend(chunk_lines(bundle, lines, max_chars))
    return chunks


def clip(entities: list[Entity], start: int, end: int) -> list[Entity]:
    """Entities overlapping [start, end), clipped to it and shifted to start at 0."""
    out = []
    for e in entities:
        a, b = max(e.start, start), min(e.end, end)
        if a < b:
            out.append(Entity(a - start, b - start, min(1.0, max(0.0, float(e.score))), e.label))
    return out


def spans_from_chunks(
    screen: Screen, chunks: list[Chunk], ents: list[list[Entity]]
) -> dict[str, list[Entity]]:
    """Per span_id: the entities on its line, in the span's own offsets (union over repeated lines)."""
    by_line: dict[tuple[str, str], list[Entity]] = {}
    for chunk, es in zip(chunks, ents, strict=True):
        for start, end, line in chunk.lines:
            by_line.setdefault((chunk.bundle, line), []).extend(clip(es, start, end))
    return {s.span_id: by_line[(s.bundle, one_line(s.text))] for s in screen.spans}


def spans_from_texts(spans: list[Span], ents: list[list[Entity]]) -> dict[str, list[Entity]]:
    return {s.span_id: clip(es, 0, len(s.text)) for s, es in zip(spans, ents, strict=True)}


def label_context(span: Span) -> list[str]:
    """Field label, then the texts before and after the span (distinct, never the span itself)."""
    if span.before or span.after or span.field_label:
        lines = [span.field_label, *span.before, *span.after]
    else:
        lines = [span.hint if span.field == "text" else "", span.prev_text, span.next_text]
    own = one_line(span.text)
    return [ln for ln in dict.fromkeys(one_line(x) for x in lines) if ln.strip() and ln != own]


def label_input(span: Span) -> tuple[str, int]:
    """The model input for "label" mode and the offset where the span starts in it."""
    prefix = "".join(line + "\n" for line in label_context(span))
    return prefix + span.text, len(prefix)

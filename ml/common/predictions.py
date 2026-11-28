"""Prediction files in the format the test-set scorer reads (eval/testset/README.md, "Scoring").

A run named `<name>` in a directory is
- `<name>.jsonl`: one line per scored node, `{"id": "<screen>:<node>", "spans": [{"start", "end",
  "score", "label"}]}`, offsets in code points (Python str indices), end exclusive, no threshold
  applied (the scorer sweeps it). Every scored node gets a line; `"spans": []` = nothing found.
- `<name>.meta.json`: `size` (read by `npm run testset:board`), plus system, version, model id,
  licence, parameters, device, ms per screen and the exact run command.
"""

from __future__ import annotations

import json
import math
from dataclasses import asdict, dataclass
from pathlib import Path

from .textmap import Entity


@dataclass
class RunMeta:
    system: str
    version: str
    model_id: str
    licence: str
    size: str  # e.g. "1.8 GB" (weights on disk) or "0.28 MB lexicons"
    params_m: float  # parameters in millions (0 for rule systems)
    device: str  # "cuda", "cpu-1t" or "cpu-all-threads"
    context: str  # "span" (node text alone), "screen" (window text) or "label" (label + neighbours)
    screens: int
    nodes: int
    ms_per_screen_mean: float
    ms_per_screen_p50: float
    command: str
    notes: str = ""


def check_score(score: float) -> float:
    if isinstance(score, bool) or not isinstance(score, (int, float)) or math.isnan(score):
        raise ValueError(f"score must be a number in [0, 1], got {score!r}")
    if not 0.0 <= score <= 1.0:
        raise ValueError(f"score must be a number in [0, 1], got {score!r}")
    return float(score)


def _row(node_id: str, text_len: int, ents: list[Entity]) -> dict:
    spans = []
    for e in sorted(ents, key=lambda e: (e.start, e.end, -e.score)):
        if not (isinstance(e.start, int) and isinstance(e.end, int) and 0 <= e.start < e.end <= text_len):
            raise ValueError(f"{node_id}: bad span {e.start}..{e.end} for a text of {text_len}")
        span = {"start": e.start, "end": e.end, "score": check_score(e.score)}
        if e.label:
            span["label"] = e.label
        spans.append(span)
    return {"id": node_id, "spans": spans}


def write_run(
    out_dir: Path,
    name: str,
    node_ids: list[str],
    text_len: dict[str, int],
    preds: dict[str, list[Entity]],
    meta: RunMeta,
) -> Path:
    """Writes `<name>.jsonl` (one line per id in node_ids) and `<name>.meta.json`, atomically."""
    missing = [i for i in node_ids if i not in preds]
    if missing:
        raise ValueError(f"no prediction for {len(missing)} scored nodes, e.g. {missing[:3]}")
    out_dir.mkdir(parents=True, exist_ok=True)
    lines = [json.dumps(_row(i, text_len[i], preds[i]), ensure_ascii=False) for i in node_ids]
    path = out_dir / f"{name}.jsonl"
    tmp = path.with_suffix(".jsonl.tmp")
    tmp.write_text("\n".join(lines) + "\n", encoding="utf-8")
    tmp.replace(path)
    mpath = out_dir / f"{name}.meta.json"
    tmp = mpath.with_suffix(".tmp")
    tmp.write_text(json.dumps(asdict(meta), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    tmp.replace(mpath)
    return path


def read_predictions(path: Path) -> dict[str, list[Entity]]:
    out: dict[str, list[Entity]] = {}
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
            out[row["id"]] = [
                Entity(int(s["start"]), int(s["end"]), check_score(s["score"]), s.get("label", ""))
                for s in row["spans"]
            ]
        except (KeyError, TypeError, ValueError) as e:
            raise ValueError(f"{path}:{n}: {e}") from e
    return out

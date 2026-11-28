"""Soft labels from the Qwen3-8B whole-screen judge (judge-v2) for the on-phone model's candidates.

Input per source: screens (RawScreen records as gen.py, the template families and the test-set reader write
them) and the candidates `ml/model/js/src/ids-cli.ts` made from those screens (`<prefix>.meta.jsonl`: one
allow-listed word per line, exactly the words the phone's encoder scores). Output `<out>/<source>.jsonl`, one
line per candidate in meta order (format in ml/distill/README.md).

  python -m distill.label --source <name>=<screens.jsonl>,<meta.jsonl> ... --out <dir> --max-minutes 14

Resumable: screens already written are skipped, so a long run is cut into GPU slices (exit 3 = not finished,
run it again; exit 0 = every source done). Never reads a frozen evaluation set.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from common.screens import Screen, parse_test_screen
from common.textmap import one_line, screen_chunks

LOW_MARGIN = (0.2, 0.8)  # judge p strictly inside this range: flagged "low_margin"
DIGIT = re.compile(r"\d")
FORBIDDEN = ("testset", "pairs", "dumps")  # path parts of the frozen sets and their carriers
NOT_FINISHED = 3


class Judge(Protocol):
    max_chars: int

    def prompt(self, line: str, start: int, end: int, bundle: str, context: str | None) -> str: ...

    def yes_prob(self, prompts: list[str]) -> list[float]: ...


@dataclass(frozen=True)
class Source:
    name: str
    screens: Path
    meta: Path


def parse_source(text: str) -> Source:
    name, sep, paths = text.partition("=")
    screens, comma, meta = paths.partition(",")
    if not (sep and comma and name and screens and meta):
        raise argparse.ArgumentTypeError(f"--source wants <name>=<screens.jsonl>,<meta.jsonl>, got {text!r}")
    for p in (screens, meta):
        if any(part in FORBIDDEN for part in Path(p).parts):
            raise argparse.ArgumentTypeError(
                f"{p}: frozen evaluation sets and their dumps are never labelled"
            )
    return Source(name, Path(screens), Path(meta))


def _jsonl(path: Path) -> list[dict]:
    return [json.loads(x) for x in path.read_text(encoding="utf-8").splitlines() if x.strip()]


def _done_screens(part: Path) -> set[str]:
    """Screens already in a part file; a line cut by a killed run is dropped with the rest of its group."""
    if not part.exists():
        return set()
    lines = part.read_text(encoding="utf-8").splitlines(keepends=True)
    good: list[str] = []
    for line in lines:
        if not line.endswith("\n"):
            break
        try:
            json.loads(line)
        except json.JSONDecodeError:
            break
        good.append(line)
    if len(good) < len(lines):
        part.write_text("".join(good), encoding="utf-8")
    return {json.loads(x)["screen"] for x in good}


def label_screens(judge: Judge, source: str, records: list[dict], cands: list[dict]) -> list[dict]:
    """One output line per candidate of these screens (cands in meta order, all on these screens)."""
    screens: dict[str, Screen] = {}
    has_values: dict[str, bool] = {}
    for rec in records:
        screens[rec["screen"]] = parse_test_screen(rec)
        has_values[rec["screen"]] = "values" in rec
    ctx: dict[tuple[str, str], tuple[str, str]] = {}  # (screen, span id) -> (line, whole-screen chunk)
    for sid, screen in screens.items():
        for chunk in screen_chunks(screen, judge.max_chars):
            texts = {line for _, _, line in chunk.lines}
            for s in screen.spans:
                if s.bundle == chunk.bundle and one_line(s.text) in texts:
                    ctx.setdefault((sid, s.span_id), (one_line(s.text), chunk.text))
    spans = {(sid, s.span_id): s for sid, sc in screens.items() for s in sc.spans}
    prompts = []
    for c in cands:
        key = (c["screen"], f"{c['screen']}:{c['node']}")
        if key not in ctx:
            raise ValueError(f"candidate {c} has no text node on its screen: screens and meta do not match")
        line, chunk = ctx[key]
        if line[c["start"] : c["end"]] != c["word"]:
            raise ValueError(
                f"candidate {c} is not at its offsets in {line!r}: screens and meta do not match"
            )
        prompts.append(judge.prompt(line, c["start"], c["end"], spans[key].bundle, chunk))
    probs = judge.yes_prob(prompts)
    yes_in_node: dict[tuple[str, int], int] = {}
    for c, p in zip(cands, probs, strict=True):
        if p >= 0.5:
            yes_in_node[(c["screen"], c["node"])] = yes_in_node.get((c["screen"], c["node"]), 0) + 1
    out = []
    for c, p in zip(cands, probs, strict=True):
        line, _ = ctx[(c["screen"], f"{c['screen']}:{c['node']}")]
        construction = (1 if c["type"] else 0) if has_values[c["screen"]] else None
        others_yes = yes_in_node.get((c["screen"], c["node"]), 0) - (1 if p >= 0.5 else 0)
        flags = []
        if LOW_MARGIN[0] < p < LOW_MARGIN[1]:
            flags.append("low_margin")
        if others_yes > 0 or DIGIT.search(line):
            flags.append("value_node")
        if construction is not None and (p >= 0.5) != bool(construction):
            flags.append("disagree")
        out.append(
            {
                "source": source,
                "screen": c["screen"],
                "node": c["node"],
                "start": c["start"],
                "end": c["end"],
                "word": c["word"],
                "template": c.get("template", ""),
                "lang": c.get("lang", ""),
                "type": c["type"],
                "construction": construction,
                "p": p,
                "target": float(construction) if construction is not None else p,
                "flags": flags,
            }
        )
    return out


def run_source(
    judge: Judge,
    src: Source,
    out_dir: Path,
    deadline: float,
    clock: Callable[[], float] = time.monotonic,
    group: int = 16,
) -> bool:
    """Labels the source's screens not yet written; True when the source is complete."""
    final = out_dir / f"{src.name}.jsonl"
    if final.exists():
        return True
    part = out_dir / f"{src.name}.part.jsonl"
    done = _done_screens(part)
    records = {r["screen"]: r for r in _jsonl(src.screens) if "raw" in r}
    by_screen: dict[str, list[dict]] = {}
    for c in _jsonl(src.meta):
        by_screen.setdefault(c["screen"], []).append(c)
    missing = [s for s in by_screen if s not in records]
    if missing:
        raise ValueError(f"{src.name}: meta names screens not in {src.screens}: {missing[:3]}")
    todo = [s for s in by_screen if s not in done]
    t0 = clock()
    with part.open("a", encoding="utf-8") as fh:
        for k in range(0, len(todo), group):
            if k > 0 and clock() >= deadline:
                return False
            ids = todo[k : k + group]
            lines = label_screens(
                judge, src.name, [records[s] for s in ids], [c for s in ids for c in by_screen[s]]
            )
            fh.write("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in lines))
            fh.flush()
    _finish(src, part, final, by_screen, clock() - t0)
    return True


def _finish(src: Source, part: Path, final: Path, by_screen: dict[str, list[dict]], secs: float) -> None:
    rows = {(r["screen"], r["node"], r["start"]): r for r in _jsonl(part)}
    ordered = [rows[(c["screen"], c["node"], c["start"])] for cs in by_screen.values() for c in cs]
    tmp = final.with_suffix(".tmp")
    tmp.write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in ordered), encoding="utf-8")
    os.replace(tmp, final)
    part.unlink()
    (final.parent / f"{src.name}.summary.json").write_text(
        json.dumps(summarise(src, ordered, secs), indent=1) + "\n", encoding="utf-8"
    )


def summarise(src: Source, rows: list[dict], last_slice_secs: float) -> dict:
    labelled = [r for r in rows if r["construction"] is not None]
    pos = [r for r in labelled if r["construction"] == 1]
    neg = [r for r in labelled if r["construction"] == 0]

    def share(xs: list[dict], pred: Callable[[dict], bool]) -> float | None:
        return round(sum(map(pred, xs)) / len(xs), 4) if xs else None

    return {
        "source": src.name,
        "screens_file": str(src.screens),
        "meta_file": str(src.meta),
        "screens": len({r["screen"] for r in rows}),
        "candidates": len(rows),
        "by_construction": {"personal": len(pos), "harmless": len(neg), "none": len(rows) - len(labelled)},
        "judge_yes": sum(r["p"] >= 0.5 for r in rows),
        "flags": {f: sum(f in r["flags"] for r in rows) for f in ("low_margin", "value_node", "disagree")},
        "judge_agrees_on_personal": share(pos, lambda r: r["p"] >= 0.5),
        "judge_agrees_on_harmless": share(neg, lambda r: r["p"] < 0.5),
        "last_slice_seconds": round(last_slice_secs, 1),
    }


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", type=parse_source, action="append", required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--max-minutes", type=float, default=14.0, help="stop starting new screens after this")
    ap.add_argument("--device", default="cuda")
    args = ap.parse_args(argv)
    names = [s.name for s in args.source]
    if len(set(names)) != len(names):
        ap.error(f"duplicate source names: {names}")
    args.out.mkdir(parents=True, exist_ok=True)
    deadline = time.monotonic() + args.max_minutes * 60
    if all((args.out / f"{s.name}.jsonl").exists() for s in args.source):
        return 0

    from baselines.systems import LlmJudge

    judge = LlmJudge("judge-v2")
    judge.load(args.device)
    for src in args.source:
        if not run_source(judge, src, args.out, deadline):
            print(f"{src.name}: slice over, run again to continue", flush=True)
            return NOT_FINISHED
        print(f"{src.name}: done -> {args.out / (src.name + '.jsonl')}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

"""Term 3's data: how often the planner acts on a node of each slot kind, from recorded agent sessions ($0: reads
the gateway's session recordings, makes no model call).

For every recorded step (a request with a screen, then the planner's action) each node with text is one exposure of
its slot kind kappa (the rule of extract.ts kappaOf, read from the masked node the planner saw); the node the action
targets (tap, long_press, type) is one use of each node with text in the target's subtree (the target itself when
it has text; a tapped list row is usually a container whose children carry the text that identified it). r_kappa = uses / exposures is the chance that the planner needs a node
of that kind on a step; hiding words of a kind that is used often is what costs a task. Also counted: uses of nodes
whose text held a placeholder (the planner had to act on a masked node).

  python ml/formula/costs.py --runs <dir with eval/runs folders> [--runs ...] --out <csv>

Sessions are deduplicated by content hash. Prints per kind: exposures, uses, r, uses of masked nodes.
"""

from __future__ import annotations

import argparse
import ast
import csv
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

KAPPAS = ["input", "prose", "row", "static"]
MIN_PROSE_WORDS = 4
INPUT_ROLES = {"textinput", "textarea", "search", "textfield", "edittext", "richeditor"}
TARGETED = {"tap", "long_press", "type"}
PLACEHOLDER = re.compile(r"<[A-Z]+_\d+>")
WORD = re.compile(r"[^\W_]+")


def kappa_of(n: dict) -> str:
    """extract.ts kappaOf on a masked node (a placeholder counts as words of its own, as the planner reads it)."""
    flags = n.get("flags", [])
    if "editable" in flags or n.get("role", "").lower() in INPUT_ROLES:
        return "input"
    if len(WORD.findall(PLACEHOLDER.sub(" x ", n.get("text", "")))) >= MIN_PROSE_WORDS:
        return "prose"
    if "clickable" in flags:
        return "row"
    return "static"


def subtree(nodes: list[dict], target: int) -> set[int]:
    """The target and its descendants."""
    children: dict[int, list[int]] = {}
    for n in nodes:
        children.setdefault(n.get("parent", -1), []).append(n["id"])
    out, todo = set(), [target]
    while todo:
        t = todo.pop()
        if t in out:
            continue
        out.add(t)
        todo.extend(children.get(t, []))
    return out


def parse_response(text: object) -> dict | None:
    if isinstance(text, dict):
        return text
    if not isinstance(text, str):
        return None
    for f in (json.loads, ast.literal_eval):
        try:
            v = f(text)
            return v if isinstance(v, dict) else None
        except (ValueError, SyntaxError):
            continue
    return None


def session_steps(path: Path):
    """(screen nodes, action) for each step whose request and response were both recorded."""
    req: dict[int, list] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        r = json.loads(line)
        if r.get("kind") == "request":
            body = r.get("received")
            if isinstance(body, str):
                try:
                    body = json.loads(body)
                except json.JSONDecodeError:
                    continue
            if not isinstance(body, dict):
                continue
            req[r["step"]] = (body.get("screen") or {}).get("nodes") or []
        elif r.get("kind") == "response" and r.get("step") in req:
            v = parse_response(r.get("response", ""))
            if v and v.get("kind") == "action" and isinstance(v.get("action"), dict):
                yield req[r["step"]], v["action"]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--runs", action="append", required=True)
    ap.add_argument("--out")
    a = ap.parse_args()
    seen: set[str] = set()
    expo, use, use_masked, expo_masked = Counter(), Counter(), Counter(), Counter()
    sessions = steps = 0
    for root in a.runs:
        for f in sorted(Path(root).glob("**/sessions/*.jsonl")):
            h = hashlib.sha256(f.read_bytes()).hexdigest()
            if h in seen:
                continue
            seen.add(h)
            sessions += 1
            for nodes, act in session_steps(f):
                steps += 1
                target = act.get("target") if act.get("type") in TARGETED else None
                used = subtree(nodes, target) if target is not None else set()
                for n in nodes:
                    if not str(n.get("text", "")).strip():
                        continue
                    k = kappa_of(n)
                    masked = bool(PLACEHOLDER.search(n["text"]))
                    expo[k] += 1
                    expo_masked[k] += masked
                    if n.get("id") in used:
                        use[k] += 1
                        use_masked[k] += masked
    rows = [[k, expo[k], use[k], use[k] / expo[k] if expo[k] else 0.0, expo_masked[k], use_masked[k]] for k in KAPPAS]
    head = ["kappa", "exposures", "uses", "r", "masked_exposures", "masked_uses"]
    print(f"sessions {sessions}, steps {steps}", file=sys.stderr)
    w = csv.writer(sys.stdout)
    w.writerow(head)
    w.writerows(rows)
    if a.out:
        with open(a.out, "w", newline="", encoding="utf-8") as fh:
            c = csv.writer(fh)
            c.writerow(head)
            c.writerows(rows)


if __name__ == "__main__":
    main()

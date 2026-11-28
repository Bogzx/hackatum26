"""Apply the House Rules rule with frozen constants to E6's per-candidate scores, and build E6's control from the same
input (no labels read).

    s* = beta_kappa * (logit - g) + alpha * g + b - log(1 + eta * r_kappa)      (the rule)
    control: logit                                                              (E6 as trained)

Both are written as the scorers' prediction files with score = sigmoid(.). The scorer hides a span iff its score >=
its threshold t, so the rule hides iff sigmoid(s*) >= t, i.e. s* >= logit(t).

`--candidates` is extract.ts's output at the scoring checkout (one line per candidate of a scored node, with its slot
kind kappa). The scores file must hold exactly those candidates: a missing or an extra one stops the run (exit 2), so
a truncated or foreign file cannot produce a plausible prediction file.

  python ml/formula/apply.py --constants ml/formula/constants.json --scores <e6.jsonl> --candidates <cands.jsonl>
      --out <formula.jsonl> --control-out <e6.jsonl> --encoding-core <commit>
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from collections import defaultdict


def read_jsonl(path: str) -> list[dict]:
    with open(path, encoding="utf-8") as fh:
        return [json.loads(line) for line in fh if line.strip()]


def rule_logit(c: dict, kappa: str, logit: float, g: float) -> float:
    prior = logit - g
    return c["beta"][kappa] * prior + c["alpha"] * g + c["b"] - math.log1p(c["eta"] * c["r"][kappa])


def sigmoid(z: float) -> float:
    return 1.0 / (1.0 + math.exp(-z))


def write_pred(path: str, pred: dict[str, list[dict]], meta: dict) -> None:
    with open(path, "w", encoding="utf-8") as fh:
        for k in sorted(pred):
            fh.write(json.dumps({"id": k, "spans": pred[k]}) + "\n")
    with open(path.removesuffix(".jsonl") + ".meta.json", "w", encoding="utf-8") as fh:
        json.dump(meta, fh, sort_keys=True)
        fh.write("\n")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--constants", required=True)
    ap.add_argument("--scores", required=True)
    ap.add_argument("--candidates", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--control-out", required=True)
    ap.add_argument("--encoding-core", required=True)
    a = ap.parse_args()
    c = json.load(open(a.constants, encoding="utf-8"))
    kappa = {(r["id"], r["start"], r["end"]): r["kappa"] for r in read_jsonl(a.candidates)}
    scores = {}
    for r in read_jsonl(a.scores):
        key = (r["id"], r["start"], r["end"])
        if key in scores:
            print(f"apply: candidate twice in the scores file: {key}", file=sys.stderr)
            return 2
        scores[key] = (float(r["logit"]), float(r["g"]))
    missing = sorted(set(kappa) - set(scores))
    extra = sorted(set(scores) - set(kappa))
    if missing or extra:
        print(
            f"apply: the scores file does not hold exactly the registered candidates: {len(missing)} missing "
            f"(first {missing[:1]}), {len(extra)} extra (first {extra[:1]})",
            file=sys.stderr,
        )
        return 2
    rule: dict[str, list[dict]] = defaultdict(list)
    control: dict[str, list[dict]] = defaultdict(list)
    for key in sorted(scores):
        logit, g = scores[key]
        span = {"start": key[1], "end": key[2]}
        rule[key[0]].append({**span, "score": sigmoid(rule_logit(c, kappa[key], logit, g))})
        control[key[0]].append({**span, "score": sigmoid(logit)})
    meta = {"encoding_core": a.encoding_core, "candidates": len(scores)}
    write_pred(a.out, rule, {**meta, "system": "the House Rules rule (ml/formula)"})
    write_pred(a.control_out, control, {**meta, "system": "E6 as trained: sigmoid(logit)"})
    print(f"apply: {len(scores)} candidates in {len(rule)} nodes -> {a.out}, {a.control_out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

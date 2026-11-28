"""Apply the House Rules rule with frozen constants to a detector's per-candidate scores (no labels read).

    z = beta_kappa * (logit - g) + alpha * g + b - log(1 + eta * r_kappa)

where logit and g are E6's per-candidate outputs (logit = E6's beta * pi(w) + g(c)), kappa comes from
`extract.ts --nodes` (it depends on the node only), and the constants come from constants.json (written by fit.py).
Term 2 needs the phone's history and is off here. Writes the scorers' prediction format with score = sigmoid(z); the
global threshold is then chosen by the scorer (matched over-masking).

  python ml/formula/apply.py --constants ml/formula/constants.json --scores <e6.jsonl> --kappa <kappa.jsonl>
      --out <dir>/formula.jsonl
"""

from __future__ import annotations

import argparse
import json
import math
from collections import defaultdict


def read_jsonl(path: str) -> list[dict]:
    with open(path, encoding="utf-8") as fh:
        return [json.loads(line) for line in fh if line.strip()]


def rule_logit(c: dict, kappa: str, logit: float, g: float) -> float:
    prior = logit - g
    return c["beta"][kappa] * prior + c["alpha"] * g + c["b"] - math.log1p(c["eta"] * c["r"][kappa])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--constants", required=True)
    ap.add_argument("--scores", required=True)
    ap.add_argument("--kappa", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    c = json.load(open(a.constants, encoding="utf-8"))
    kappa = {r["id"]: r["kappa"] for r in read_jsonl(a.kappa)}
    pred: dict[str, list[dict]] = defaultdict(list)
    n = skipped = 0
    for r in read_jsonl(a.scores):
        if r["id"] not in kappa:  # a node the set does not score: the scorers ignore it too
            skipped += 1
            continue
        z = rule_logit(c, kappa[r["id"]], float(r["logit"]), float(r["g"]))
        pred[r["id"]].append({"start": r["start"], "end": r["end"], "score": 1.0 / (1.0 + math.exp(-z))})
        n += 1
    with open(a.out, "w", encoding="utf-8") as fh:
        for k in sorted(pred):
            fh.write(json.dumps({"id": k, "spans": pred[k]}) + "\n")
    print(f"apply: {n} candidates in {len(pred)} nodes -> {a.out} ({skipped} outside scored nodes, skipped)")


if __name__ == "__main__":
    main()

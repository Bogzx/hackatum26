"""Prediction files of the bake-off (stdlib only): one JSON line per node, {"id": "<screen>:<node>",
"spans": [{"start", "end", "score"}]}, code points; higher score = more private.

  from preds import write_pred           # scores in the order of <set>.meta.jsonl
  python preds.py candidates --meta S.meta.jsonl --pred <detections.jsonl> --out <pred.jsonl>
      an entity detector's file (spans only where it found something) at candidate level: each candidate gets the
      highest score of a detected span overlapping it, 0 when none.
"""

import argparse
import json


def read_jsonl(path: str) -> list[dict]:
    with open(path, encoding="utf-8") as fh:
        return [json.loads(line) for line in fh if line.strip()]


def write_pred(meta_path: str, scores, out_path: str) -> None:
    meta = read_jsonl(meta_path)
    if len(meta) != len(scores):
        raise ValueError(f"{len(scores)} scores for {len(meta)} candidates")
    nodes: dict[str, list[dict]] = {}
    for m, s in zip(meta, scores):
        nodes.setdefault(m["id"], []).append({"start": m["start"], "end": m["end"], "score": float(s)})
    with open(out_path, "w", encoding="utf-8") as fh:
        fh.writelines(json.dumps({"id": k, "spans": v}) + "\n" for k, v in nodes.items())


def candidate_scores(meta: list[dict], detections: dict[str, list[dict]]) -> list[float]:
    return [max((float(s["score"]) for s in detections.get(m["id"], [])
                 if s["start"] < m["end"] and m["start"] < s["end"]), default=0.0) for m in meta]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("command", choices=["candidates"])
    ap.add_argument("--meta", required=True)
    ap.add_argument("--pred", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    detections = {p["id"]: p["spans"] for p in read_jsonl(a.pred)}
    meta = read_jsonl(a.meta)
    write_pred(a.meta, candidate_scores(meta, detections), a.out)
    print(f"{len(meta)} candidates -> {a.out}")


if __name__ == "__main__":
    main()

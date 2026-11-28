#!/usr/bin/env python3
"""Regenerate leaks.csv: python3 paper/data/make_leaks.py (requires eval/node_modules).
Runs each commit's public floor/scorer on that commit's allowed eval/realdev set only.
The three full source commits below are the named realdev floor rows in paper/NUMBERS.md.
No frozen-set, pairs, prediction, or dump data is accessed.
"""
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[2]
COMMITS = [
    ("f1b50e2ced3249232741e80fe80f33bc76fe027c", "Earlier floor"),
    ("c5c711a9602f38d4238472cd19461fee40b65f28", "Less UI masking"),
    ("9c821a1b38f85465b758e5317b0573d69436fb09", "Clocks readable"),
]
BRIDGE = r'''
import { pathToFileURL } from 'node:url';
const root=process.argv[2];
const load=async name=>{const m=await import(pathToFileURL(`${root}/eval/src/testset/${name}.ts`).href);return m.default??m;};
const {loadTestSet,runFloor}=await load('load');
const {scoreNodes}=await load('score');
const set=loadTestSet(`${root}/eval/realdev`);
const floor=runFloor(set);
if(floor.kind!=='ok')throw Error('misaligned floor');
const score=scoreNodes(set.nodes,floor.hidden);
console.log(JSON.stringify({values:score.values,leaked:score.leaked,harmless:score.harmless,
 harmless_hidden:score.harmlessHidden,by_type:score.byType}));
'''


def main():
    rows = []
    for order, (commit, label) in enumerate(COMMITS):
        with tempfile.TemporaryDirectory(prefix="paper-leaks-") as tmp:
            root = Path(tmp)
            archive = subprocess.check_output(["git", "archive", commit, "core/src", "core/test/support/dump.ts",
                                               "eval/src/testset", "eval/realdev"], cwd=ROOT)
            with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
                tar.extractall(root, filter="data")
            bridge = root / "score.mts"
            bridge.write_text(BRIDGE)
            output = subprocess.check_output([str(ROOT / "eval/node_modules/.bin/tsx"), str(bridge), str(root)], text=True)
            score = json.loads(output)
            digest = hashlib.sha256()
            for name in ["nodes.jsonl", "screens.jsonl"]:
                digest.update(name.encode() + b"\0" + (root / "eval/realdev" / name).read_bytes() + b"\0")
        for kind, counts in score["by_type"].items():
            rows.append({"commit": commit, "stage": label, "order": order, "dataset_sha256": digest.hexdigest(),
                         "kind": kind, "values": counts["of"], "leaked": counts["leaked"],
                         "total_values": score["values"], "total_leaked": score["leaked"],
                         "harmless": score["harmless"], "harmless_hidden": score["harmless_hidden"]})
        print(commit[:7], score)
    # A changed dataset would confound the over-time comparison; stop rather than quietly plotting it.
    if len({r["dataset_sha256"] for r in rows}) != 1:
        raise RuntimeError("development dataset differs across commits")
    target = Path(__file__).with_name("leaks.csv")
    with target.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys(), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print(f"wrote {target}")


if __name__ == "__main__":
    main()

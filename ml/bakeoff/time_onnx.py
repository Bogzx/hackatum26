"""ms per screen of an exported model on one CPU thread (numpy + onnxruntime): the median and mean over held-out
screens of the model calls a screen needs. A D1-shaped model (input `ids`, one candidate per call, as on the phone)
runs once per candidate; a screen model (inputs `ids`, `node`) once per 64 candidates of a screen.

Usage: python time_onnx.py --onnx <model.onnx> --bundle <dir> [--screens 300] [--ablate structure]
"""

import argparse
import json
import socket
import statistics
import sys
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import onnxruntime as ort


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--onnx", required=True)
    ap.add_argument("--bundle", required=True)
    ap.add_argument("--screens", type=int, default=300)
    ap.add_argument("--ablate", default="", choices=["", "structure"])
    a = ap.parse_args()
    bundle = Path(a.bundle)
    ids = np.fromfile(bundle / "heldout.ids.bin", dtype="<i4").reshape(-1, 64)
    if a.ablate:
        sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "model" / "py"))
        from train_view import structure_off

        ids = structure_off(ids)
    by_screen: dict[str, list[int]] = defaultdict(list)
    node = []
    with open(bundle / "heldout.meta.jsonl", encoding="utf-8") as fh:
        for i, line in enumerate(fh):
            m = json.loads(line)
            by_screen[m["screen"]].append(i)
            node.append(m["node"])
    node = np.array(node, np.int32)
    names = sorted(by_screen)[:: max(len(by_screen) // a.screens, 1)]
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = opts.inter_op_num_threads = 1
    sess = ort.InferenceSession(a.onnx, opts, providers=["CPUExecutionProvider"])
    per_screen = any(i.name == "node" for i in sess.get_inputs())

    def calls(rows: list[int]):
        step = 64 if per_screen else 1
        for at in range(0, len(rows), step):
            r = rows[at : at + step]
            feed = {"ids": ids[r].astype(np.int32)}
            if per_screen:
                feed["node"] = node[r]
            yield feed

    sess.run(["p"], next(calls(by_screen[names[0]])))
    times = []
    for s in names:
        feeds = list(calls(by_screen[s]))
        t0 = time.perf_counter()
        for feed in feeds:
            sess.run(["p"], feed)
        times.append((time.perf_counter() - t0) * 1000)
    cands = statistics.fmean(len(by_screen[s]) for s in names)
    print(f"{len(names)} screens, {cands:.1f} candidates each: p50 {statistics.median(times):.1f} ms, "
          f"mean {statistics.fmean(times):.1f} ms per screen, 1 thread on {socket.gethostname()}")


if __name__ == "__main__":
    main()

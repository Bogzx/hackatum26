"""ms per screen of an exported D1-shaped model (pii.onnx) on one CPU thread (numpy + onnxruntime): every
candidate runs alone, as on the phone; the median and mean over the held-out screens of the sum per screen.

Usage: python time_onnx.py --onnx <pii.onnx> --bundle <dir> [--screens 300] [--ablate structure]
"""

import argparse
import json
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
    with open(bundle / "heldout.meta.jsonl", encoding="utf-8") as fh:
        for i, line in enumerate(fh):
            by_screen[json.loads(line)["screen"]].append(i)
    names = sorted(by_screen)[:: max(len(by_screen) // a.screens, 1)]
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = opts.inter_op_num_threads = 1
    sess = ort.InferenceSession(a.onnx, opts, providers=["CPUExecutionProvider"])
    sess.run(["p"], {"ids": ids[:1].astype(np.int32)})
    times = []
    for s in names:
        t0 = time.perf_counter()
        for i in by_screen[s]:
            sess.run(["p"], {"ids": ids[i : i + 1].astype(np.int32)})
        times.append((time.perf_counter() - t0) * 1000)
    cands = statistics.fmean(len(by_screen[s]) for s in names)
    print(f"{len(names)} screens, {cands:.1f} candidates each: p50 {statistics.median(times):.1f} ms, "
          f"mean {statistics.fmean(times):.1f} ms per screen, 1 thread")


if __name__ == "__main__":
    main()

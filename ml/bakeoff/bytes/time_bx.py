"""ms per screen of an exported BX model (bx.onnx) by the bake-off's protocol (ml/bakeoff/time_onnx.py): one CPU
thread, every candidate alone, sum per screen, median and mean over the same held-out screens. The gram buckets of a
candidate's 64 keys are looked up from a table made beforehand (model time only, as time_onnx.py leaves out the
encoder); --with-grams also hashes each candidate's keys in Python inside the timed loop.

Usage: python time_bx.py --run <run dir> --prep <prep dir> --bundle <dir> [--screens 300] [--with-grams]
"""

import argparse
import json
import statistics
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import onnxruntime as ort

from bx import GMAX, gram_table, grams, read_json, split_key


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--prep", required=True)
    ap.add_argument("--bundle", required=True)
    ap.add_argument("--screens", type=int, default=300)
    ap.add_argument("--with-grams", action="store_true")
    a = ap.parse_args()
    run, prep, bundle = Path(a.run), Path(a.prep), Path(a.bundle)
    cfg = read_json(run / "config.json")
    keys = read_json(prep / "keys.json")
    prefixes = dict(cfg["prefixes"])
    g_np, pre_np = gram_table(keys, cfg["buckets"], prefixes, cfg.get("grams", "all"))
    kidx = np.load(prep / "heldout.kidx.npy")
    by_screen: dict[str, list[int]] = defaultdict(list)
    with open(bundle / "heldout.meta.jsonl", encoding="utf-8") as fh:
        for i, line in enumerate(fh):
            by_screen[json.loads(line)["screen"]].append(i)
    names = sorted(by_screen)[:: max(len(by_screen) // a.screens, 1)]
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = opts.inter_op_num_threads = 1
    sess = ort.InferenceSession(str(run / "bx.onnx"), opts, providers=["CPUExecutionProvider"])
    sess.run(["p"], {"grams": g_np[kidx[:1]], "prefix": pre_np[kidx[:1]]})

    def inputs(i: int) -> dict:
        if not a.with_grams:
            return {"grams": g_np[kidx[i : i + 1]], "prefix": pre_np[kidx[i : i + 1]]}
        g = np.zeros((1, 64, GMAX), dtype=np.int64)
        pre = np.zeros((1, 64), dtype=np.int64)
        for j, k in enumerate(keys[x] for x in kidx[i]):
            p, v = split_key(k)
            pre[0, j] = prefixes[p]
            gs = grams(v, cfg["buckets"], cfg.get("grams", "all"))
            gs = gs if len(gs) <= GMAX else gs[: GMAX - 1] + [gs[-1]]
            g[0, j, : len(gs)] = gs
        return {"grams": g, "prefix": pre}

    times = []
    for s in names:
        t0 = time.perf_counter()
        for i in by_screen[s]:
            sess.run(["p"], inputs(i))
        times.append((time.perf_counter() - t0) * 1000)
    cands = statistics.fmean(len(by_screen[s]) for s in names)
    print(
        f"{len(names)} screens, {cands:.1f} candidates each: p50 {statistics.median(times):.1f} ms, "
        f"mean {statistics.fmean(times):.1f} ms per screen, 1 thread{' (with gram hashing)' if a.with_grams else ''}"
    )


if __name__ == "__main__":
    main()

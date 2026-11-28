"""Runs one baseline and writes `<out>/<name>.jsonl` + `<name>.meta.json` (common/predictions.py).

  python -m baselines.run --system gliner-large --context screen --device cuda \\
      --testset <eval/testset dir> --out <dir> [--name <run name>] [--limit N]
  python -m baselines.run ... --dumps <dump dir or file>...      # sanity runs on raw dumps

`--device cpu` pins torch, BLAS and ONNX Runtime to one thread, the phone-like CPU number.
"""

from __future__ import annotations

import argparse
import os
import shlex
import statistics
import sys
import time
from pathlib import Path


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--system", required=True)
    ap.add_argument("--context", choices=["span", "screen", "label"], required=True)
    ap.add_argument("--device", choices=["cuda", "cpu"], required=True)
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--testset", type=Path, help="dir with screens.jsonl and nodes.jsonl")
    src.add_argument("--dumps", type=Path, nargs="+", help="raw emulator dumps (sanity runs)")
    src.add_argument("--devpairs", type=Path, help="ml-model's generated dev pairs (screens + pairs.jsonl)")
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--name", default="", help="run name (default <system>-<context>-<device>)")
    ap.add_argument("--limit", type=int, default=0, help="first N screens only (for CPU timing)")
    args = ap.parse_args(argv)

    if args.device == "cpu":
        for var in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS"):
            os.environ[var] = "1"
        os.environ["CUDA_VISIBLE_DEVICES"] = ""

    from baselines.systems import SYSTEMS
    from common.predictions import RunMeta, write_run
    from common.screens import load_dev_pairs, load_dumps, load_test_screens

    if args.system not in SYSTEMS:
        ap.error(f"unknown system {args.system!r}; one of {sorted(SYSTEMS)}")
    if args.device == "cpu":
        import torch

        torch.set_num_threads(1)

    if args.testset:
        screens, node_ids = load_test_screens(args.testset)
    elif args.devpairs:
        screens, node_ids = load_dev_pairs(args.devpairs)
    else:
        screens = load_dumps(args.dumps)
        node_ids = [s.span_id for sc in screens for s in sc.spans]
    if args.limit:
        screens = screens[: args.limit]
        kept = {s.span_id for sc in screens for s in sc.spans}
        node_ids = [i for i in node_ids if i in kept]
    text_len = {s.span_id: len(s.text) for sc in screens for s in sc.spans}

    system = SYSTEMS[args.system]()
    if hasattr(system, "only"):
        system.only = set(node_ids)  # per-word judges: skip words of nodes nobody scores
    system.load(args.device)
    system.score_screen(screens[0], args.context)  # warm-up, not timed

    preds = {}
    times: list[float] = []
    for screen in screens:
        if args.device == "cpu" or not preds:
            # timing runs measure every screen from scratch: no memoised inputs (nor the warm-up's)
            system.__dict__.pop("_cache", None)
        t0 = time.perf_counter()
        preds.update(system.score_screen(screen, args.context))
        times.append((time.perf_counter() - t0) * 1000)

    device = ("cuda" if system.info.gpu else "cpu-all-threads") if args.device == "cuda" else "cpu-1t"
    name = args.name or f"{args.system}-{args.context}-{'cpu1t' if args.device == 'cpu' else args.device}"
    meta = RunMeta(
        system=system.info.name,
        version=system.info.version,
        model_id=system.info.model_id,
        licence=system.info.licence,
        size=system.info.size,
        params_m=system.info.params_m,
        device=device,
        context=args.context,
        screens=len(screens),
        nodes=len(node_ids),
        ms_per_screen_mean=round(statistics.fmean(times), 1),
        ms_per_screen_p50=round(statistics.median(times), 1),
        command="python -m baselines.run " + shlex.join(argv),
        notes="" if args.device == "cpu" else "inputs memoised across screens: ms/screen is a lower bound",
    )
    path = write_run(args.out, name, node_ids, text_len, preds, meta)
    print(
        f"{name}: {meta.screens} screens, {meta.nodes} nodes, p50 {meta.ms_per_screen_p50} ms/screen "
        f"({device}), size {meta.size} -> {path}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

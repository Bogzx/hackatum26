"""Scores judge prompt variants on ml-model's generated dev pairs with one model load (dev only: never the
frozen test set or eval/pairs). Writes `<out>/judge-<variant>-<context>.jsonl` (+ meta) per variant.

  python -m baselines.tune_judge --devpairs /workspace/shared/devpairs-v2 --out <dir> \\
      --variants judge-v2 judge-v3 judge-v3p --context screen
Then: python /workspace/shared/devpairs-v2/pairs_score.py --pairs .../pairs.jsonl --pred <name>=<file> ...
"""

from __future__ import annotations

import argparse
import shlex
import statistics
import sys
import time
from pathlib import Path


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--devpairs", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--variants", nargs="+", required=True)
    ap.add_argument("--context", choices=["span", "screen", "label"], default="screen")
    args = ap.parse_args(argv)
    if "testset" in str(args.devpairs) or args.devpairs.name == "pairs":
        ap.error("dev pairs only: this script must never read a frozen evaluation set")

    from baselines.systems import JUDGE_PROMPTS, LlmJudge
    from common.predictions import RunMeta, write_run
    from common.screens import load_dev_pairs

    unknown = [v for v in args.variants if v not in JUDGE_PROMPTS]
    if unknown:
        ap.error(f"unknown variants {unknown}; one of {sorted(JUDGE_PROMPTS)}")
    screens, node_ids = load_dev_pairs(args.devpairs)
    text_len = {s.span_id: len(s.text) for sc in screens for s in sc.spans}
    judge = LlmJudge(args.variants[0])
    judge.only = set(node_ids)
    judge.load("cuda")
    for variant in args.variants:
        judge.prompt_version = variant
        judge.info.version = judge.info.version.rsplit(" ", 1)[0] + f" {variant}"
        preds, times = {}, []
        for screen in screens:
            t0 = time.perf_counter()
            preds.update(judge.score_screen(screen, args.context))
            times.append((time.perf_counter() - t0) * 1000)
        meta = RunMeta(
            system=f"qwen3-8b-{variant}",
            version=judge.info.version,
            model_id=judge.info.model_id,
            licence=judge.info.licence,
            size=judge.info.size,
            params_m=judge.info.params_m,
            device="cuda",
            context=args.context,
            screens=len(screens),
            nodes=len(node_ids),
            ms_per_screen_mean=round(statistics.fmean(times), 1),
            ms_per_screen_p50=round(statistics.median(times), 1),
            command="python -m baselines.tune_judge " + shlex.join(argv),
            notes="dev pairs only",
        )
        path = write_run(args.out, f"judge-{variant}-{args.context}", node_ids, text_len, preds, meta)
        print(
            f"{variant}: {len(screens)} screens, mean {meta.ms_per_screen_mean} ms/screen -> {path}",
            flush=True,
        )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

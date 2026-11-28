"""Export a D1-S run to ONNX (one screen per call, any number of candidates), check it against PyTorch on held-out
screens, and time it on one CPU thread.

Usage: python export.py --run <run dir> --bundle <bake-off bundle> [--screens 300]
Writes <run>/screen.onnx (fp32) and <run>/screen.int8.onnx (onnxruntime dynamic quantisation), and the ONNX
models' predictions on every bundle set: <run>/<set>.jsonl (fp32) and <run>/<set>.int8.jsonl.
"""

import argparse
import json
import statistics
import sys
import time
from pathlib import Path

import data
import numpy as np
import onnxruntime as ort
import torch
from onnxruntime.quantization import QuantType, quantize_dynamic

from model import ScreenReviewer

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from preds import write_pred


def session(path: Path) -> ort.InferenceSession:
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = opts.inter_op_num_threads = 1
    return ort.InferenceSession(str(path), opts, providers=["CPUExecutionProvider"])


def run_screens(sess, ids: np.ndarray, node: np.ndarray, parts: np.ndarray) -> tuple[np.ndarray, list[float]]:
    out, times = np.full(len(ids), np.nan), []
    for start, n in parts:
        feed = {"ids": ids[start : start + n].astype(np.int32), "node": node[start : start + n].astype(np.int32)}
        t0 = time.perf_counter()
        p = sess.run(["p"], feed)[0]
        times.append((time.perf_counter() - t0) * 1000)
        out[start : start + n] = p[:, 1]
    return out, times


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--bundle", required=True)
    ap.add_argument("--screens", type=int, default=300)
    a = ap.parse_args()
    run = Path(a.run)
    cfg = json.loads((run / "config.json").read_text()) if (run / "config.json").exists() else {}
    model = ScreenReviewer(cfg.get("emb", 64), cfg.get("width", 96), cfg.get("local_layers", 2),
                           cfg.get("screen_layers", 2), dropout=0.0)
    model.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
    model.eval()
    ids, _, node, screen, _ = data.read(a.bundle + "/heldout")
    parts = data.pieces(screen)
    example = (torch.from_numpy(ids[:7].astype(np.int32)), torch.from_numpy(node[:7].astype(np.int32)))
    torch.onnx.export(model, example, str(run / "screen.onnx"), input_names=["ids", "node"], output_names=["p"],
                      dynamic_axes={"ids": {0: "n"}, "node": {0: "n"}, "p": {0: "n"}}, opset_version=14,
                      dynamo=False)
    sess = session(run / "screen.onnx")
    pick = parts[:: max(len(parts) // a.screens, 1)]
    worst = 0.0
    with torch.no_grad():
        for start, n in pick[:40]:
            x = torch.from_numpy(ids[start : start + n].astype(np.int32))
            m = torch.from_numpy(node[start : start + n].astype(np.int32))
            p = sess.run(["p"], {"ids": x.numpy(), "node": m.numpy()})[0]
            # against the training path (nn.TransformerEncoder, masked), not against the exported forward
            ref = torch.softmax(model.logits(x.long(), m.long(), torch.arange(int(n))[None]), dim=-1)
            worst = max(worst, float(np.abs(p - ref.numpy()).max()))
    if worst >= 1e-4:
        raise SystemExit(f"ONNX differs from PyTorch by {worst}")
    quantize_dynamic(str(run / "screen.onnx"), str(run / "screen.int8.onnx"), weight_type=QuantType.QInt8)
    report = {"params": sum(p.numel() for p in model.parameters()), "onnx_vs_torch": worst}
    for tag, path in [("fp32", run / "screen.onnx"), ("int8", run / "screen.int8.onnx")]:
        s = session(path)
        run_screens(s, ids, node, pick[:1])
        _, times = run_screens(s, ids, node, pick)
        report[tag] = {"bytes": path.stat().st_size, "ms_per_screen_p50": round(statistics.median(times), 2),
                       "screens": len(pick)}
    q = session(run / "screen.int8.onnx")
    for name in ["devpairs", "realdev", "devhard", "heldout"]:
        b_ids, _, b_node, b_screen, _ = data.read(f"{a.bundle}/{name}")
        parts = data.pieces(b_screen)
        for tag, one in [(".int8", q), ("", session(run / "screen.onnx"))]:
            p, _ = run_screens(one, b_ids, b_node, parts)
            write_pred(f"{a.bundle}/{name}.meta.jsonl", p, str(run / f"{name}{tag}.jsonl"))
    (run / "export.json").write_text(json.dumps(report, indent=1))
    print(json.dumps(report))


if __name__ == "__main__":
    main()

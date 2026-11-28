"""Export a trained run to ONNX (opset 14, the exporter device-a11y's converted graphs used), check the ONNX
against PyTorch on dev candidates, and write golden inputs/outputs for the converter and phone checks.

Usage: python export.py --run <run dir> --data <data dir> [--golden 20]
Writes <run>/pii.onnx and <run>/golden-io.json ({"ids": [[64 ints]...], "p": [[p0, p1]...]}).
"""

import argparse
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch

from train import D1, D3, SEQ, load


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--data", required=True)
    ap.add_argument("--golden", type=int, default=20)
    a = ap.parse_args()
    run = Path(a.run)
    cfg = json.load(open(run / "config.json"))
    model = D1(cfg["vocab"], cfg["width"], cfg["layers"], dropout=0.0) if cfg["arch"] == "d1" else D3(cfg["vocab"])
    model.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
    model.eval()
    torch.onnx.export(model, (torch.zeros(1, SEQ, dtype=torch.int32),), str(run / "pii.onnx"), input_names=["ids"],
                      output_names=["p"], opset_version=14, dynamo=False)
    ids, labels, _ = load(Path(a.data) / "dev")
    rng = np.random.default_rng(0)
    pick = np.concatenate([rng.choice(np.flatnonzero(labels == 1), a.golden // 2, replace=False),
                           rng.choice(np.flatnonzero(labels == 0), a.golden - a.golden // 2, replace=False)])
    sess = ort.InferenceSession(str(run / "pii.onnx"), providers=["CPUExecutionProvider"])
    worst = 0.0
    rows, outs = [], []
    with torch.no_grad():
        for i in pick:
            x = ids[i:i + 1].astype(np.int32)
            p_onnx = sess.run(["p"], {"ids": x})[0]
            p_torch = model(torch.from_numpy(x)).numpy()
            worst = max(worst, float(np.abs(p_onnx - p_torch).max()))
            rows.append(x[0].tolist())
            outs.append(p_onnx[0].tolist())
    json.dump({"ids": rows, "p": outs, "max_abs_diff_onnx_vs_torch": worst}, open(run / "golden-io.json", "w"))
    size = (run / "pii.onnx").stat().st_size
    print(json.dumps({"onnx": str(run / "pii.onnx"), "bytes": size, "max_abs_diff_onnx_vs_torch": worst}))
    assert worst < 1e-4, worst


if __name__ == "__main__":
    main()

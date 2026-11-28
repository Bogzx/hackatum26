"""Export a D2 run to ONNX (opset 14, as export.py), check ONNX against PyTorch on dev windows, and write golden
inputs/outputs for the converter check (convert.sh with --seq 128).

Usage: python export_d2.py --run <run dir> --data <data dir> [--split ho-dev] [--golden 20]
Writes <run>/pii.onnx (ids int32 [1,128] -> p float32 [1,128,2]) and <run>/golden-io.json.
"""

import argparse
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch
from train_d2 import D2, SEQ, load


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--data", required=True)
    ap.add_argument("--split", default="ho-dev")
    ap.add_argument("--golden", type=int, default=20)
    a = ap.parse_args()
    run = Path(a.run)
    cfg = json.load(open(run / "config.json"))
    model = D2(cfg["vocab"], cfg["width"], cfg["layers"], cfg["heads"], dropout=0.0)
    model.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
    model.eval()
    torch.onnx.export(model, (torch.zeros(1, SEQ, dtype=torch.int32),), str(run / "pii.onnx"), input_names=["ids"],
                      output_names=["p"], opset_version=14, dynamo=False)
    ids, _, _, _ = load(Path(a.data), a.split, with_meta=False)
    pick = np.random.default_rng(0).choice(len(ids), a.golden, replace=False)
    sess = ort.InferenceSession(str(run / "pii.onnx"), providers=["CPUExecutionProvider"])
    worst = 0.0
    rows, outs = [], []
    with torch.no_grad():
        for i in pick:
            x = ids[i:i + 1].astype(np.int32)
            p_onnx = sess.run(["p"], {"ids": x})[0]
            worst = max(worst, float(np.abs(p_onnx - model(torch.from_numpy(x)).numpy()).max()))
            rows.append(x[0].tolist())
            outs.append(p_onnx[0].reshape(-1).tolist())
    json.dump({"ids": rows, "p": outs, "max_abs_diff_onnx_vs_torch": worst}, open(run / "golden-io.json", "w"))
    size = (run / "pii.onnx").stat().st_size
    print(json.dumps({"onnx": str(run / "pii.onnx"), "bytes": size, "max_abs_diff_onnx_vs_torch": worst}))
    assert worst < 1e-4, worst


if __name__ == "__main__":
    main()

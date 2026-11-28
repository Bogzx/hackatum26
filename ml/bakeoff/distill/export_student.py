"""ONNX of a trained student (opset 14, as ml/model/py/export.py), checked against PyTorch on held-out candidates,
with golden inputs/outputs in the shape ml/model/convert.sh reads.

Usage: python export_student.py --run <run dir> --bundle <bakeoff bundle>   -> <run>/pii.onnx, golden-io.json
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch

from train_student import SEQ, Student


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--bundle", required=True)
    a = ap.parse_args()
    run = Path(a.run)
    cfg = json.load(open(run / "config.json"))
    model = Student(cfg["emb"], cfg["width"], cfg["layers"])
    model.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
    model.eval()
    # the fused encoder fast path does not export to opset 14
    torch.backends.mha.set_fastpath_enabled(False)
    torch.onnx.export(model, (torch.zeros(1, SEQ, dtype=torch.int32),), str(run / "pii.onnx"), input_names=["ids"],
                      output_names=["p"], opset_version=14, dynamo=False)
    ids = np.fromfile(Path(a.bundle) / "heldout.ids.bin", dtype="<i4").reshape(-1, SEQ)
    sess = ort.InferenceSession(str(run / "pii.onnx"), providers=["CPUExecutionProvider"])
    rows, outs, worst = [], [], 0.0
    with torch.no_grad():
        for i in np.random.default_rng(0).choice(len(ids), 20, replace=False):
            x = ids[i:i + 1].astype(np.int32)
            p = sess.run(["p"], {"ids": x})[0]
            worst = max(worst, float(np.abs(p - model(torch.from_numpy(x)).numpy()).max()))
            rows.append(x[0].tolist())
            outs.append(p[0].tolist())
    json.dump({"ids": rows, "p": outs, "max_abs_diff_onnx_vs_torch": worst}, open(run / "golden-io.json", "w"))
    print(json.dumps({"onnx_bytes": (run / "pii.onnx").stat().st_size, "max_abs_diff": worst,
                      "params": cfg["params"]}))
    assert worst < 1e-4, worst


if __name__ == "__main__":
    main()

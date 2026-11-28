"""PyTorch scores of a weight file, for the runner's equality check, and the committed fixtures of its test.

python golden.py scores <model.bfw> <candidates prefix> <out.f32> [--n 1000]
    the first n candidates' P(personal) from the weights in the file, float32 on the CPU; also writes
    <out.f32>.ids.bin with those candidates.
python golden.py fixtures <out dir>
    one small random model per weight encoding, with 6 random candidates and PyTorch's scores.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import torch

import bfw
from model import SEQ, Tiny, build

SCHEMES = ["fp32", "fp16", "q8", "q4", "t", "s8", "s16", "t+q8"]


def from_file(path: str) -> Tiny:
    config, state = bfw.read(path)
    model = build(config, dropout=0.0)
    model.load_state_dict({k: torch.from_numpy(np.ascontiguousarray(v)) for k, v in state.items()})
    return model.eval()


@torch.no_grad()
def torch_scores(model: Tiny, ids: np.ndarray) -> np.ndarray:
    out = [model(torch.from_numpy(ids[i:i + 64]))[:, 1].numpy() for i in range(0, len(ids), 64)]
    return np.concatenate(out).astype("<f4")


def fixtures(out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(0)
    cases = []
    for k, scheme in enumerate(SCHEMES):
        torch.manual_seed(k)
        # odd sizes on purpose: rows that do not end on a byte (q4, t) and a folded vocabulary
        model = Tiny(vocab=37, emb=5 if k % 2 else 6, width=6, layers=2, heads=2, dropout=0.0)
        with torch.no_grad():
            for p in model.parameters():
                p.mul_(3)  # large enough that attention and GELU leave their linear range
                if scheme.startswith("s"):
                    p.mul_(torch.rand_like(p) > 0.5)
        state = {n: v.numpy() for n, v in model.state_dict().items()}
        name = scheme.replace("+", "_")
        bfw.write(str(out / f"{name}.bfw"), model.config, state, scheme)
        ids = rng.integers(0, 8192, size=(6, SEQ)).astype(np.int32)
        scores = torch_scores(from_file(str(out / f"{name}.bfw")), ids)
        cases.append({"file": f"{name}.bfw", "ids": ids.tolist(), "p": [float(s) for s in scores]})
    json.dump(cases, open(out / "cases.json", "w"), separators=(",", ":"))


def main() -> None:
    if sys.argv[1] == "fixtures":
        fixtures(Path(sys.argv[2]))
        return
    model_path, prefix, out = sys.argv[2:5]
    n = int(sys.argv[sys.argv.index("--n") + 1]) if "--n" in sys.argv else 1000
    ids = np.fromfile(prefix + ".ids.bin", dtype="<i4").reshape(-1, SEQ)
    pick = np.linspace(0, len(ids) - 1, n).astype(np.int64)  # spread over the file, not its first screens
    ids = ids[pick]
    ids.tofile(out + ".ids.bin")
    torch_scores(from_file(model_path), ids).tofile(out)


if __name__ == "__main__":
    main()

"""Models for the phone's PII model contract: ids int32 [1,64] in, p float32 [1,2] softmax out.

  d1_random        design D1 placeholder: 4 x 128 encoder, 4 heads, FFN 512, GELU, CLS pooling, random weights
                   (seed 0). Scores 0.18-0.38 on the 59 pii-encode-v2 golden candidates, so at threshold 0.5 it
                   marks none of them (5 MB, not in git; scripts/fetch-model.sh puts it in the HAP).
  pii_placeholder  same size, head bias so p[1] ~ 0 for every input: marks nothing personal, ever.
  pii_probe        tiny test model (device/entry/src/ohosTest/resources/rawfile/mltest/probe and otherencoder):
                   p[1] ~ 1 only if token id 5 is in the input, else ~ 0.
  mlp              float32 [1,64] input, the wrong shape on purpose (mltest/wrongshape).

  python pii_models.py OUTDIR      (torch 2.x CPU, onnx)
Then, with MindSpore Lite 2.3.1 linux-x64 (ms-release.obs.cn-north-4.myhuaweicloud.com):
  LD_LIBRARY_PATH=$M/tools/converter/lib $M/tools/converter/converter/converter_lite --fmk=ONNX \
    --modelFile=OUTDIR/pii_probe.onnx --outputFile=OUTDIR/pii_probe --inputShape=ids:1,64     (mlp: x:1,64)
"""
import sys

import torch
from torch import nn

out = sys.argv[1]
SEQ, VOCAB = 64, 8192


class Placeholder(nn.Module):
    def __init__(self, d=128, layers=4, heads=4):
        super().__init__()
        self.emb = nn.Embedding(VOCAB, d)
        self.pos = nn.Parameter(torch.randn(1, SEQ, d) * 0.02)
        layer = nn.TransformerEncoderLayer(d, heads, dim_feedforward=4 * d, dropout=0.0, batch_first=True,
                                           activation="gelu")
        self.enc = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
        self.head = nn.Linear(d, 2)
        with torch.no_grad():
            self.head.weight.mul_(0.01)
            self.head.bias.copy_(torch.tensor([10.0, -10.0]))

    def forward(self, ids):
        h = self.enc(self.emb(ids) + self.pos)
        return torch.softmax(self.head(h[:, 0, :]), dim=-1)


class D1(nn.Module):
    def __init__(self, d=128, layers=4, heads=4):
        super().__init__()
        self.emb = nn.Embedding(VOCAB, d, padding_idx=0)
        self.pos = nn.Parameter(torch.randn(1, SEQ, d) * 0.02)
        layer = nn.TransformerEncoderLayer(d, heads, dim_feedforward=4 * d, dropout=0.0, batch_first=True,
                                           activation="gelu")
        self.enc = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
        self.head = nn.Linear(d, 2)

    def forward(self, ids):
        h = self.enc(self.emb(ids) + self.pos)
        return torch.softmax(self.head(h[:, 0, :]), dim=-1)


class Probe(nn.Module):
    def __init__(self):
        super().__init__()
        self.emb = nn.Embedding(VOCAB, 2)
        with torch.no_grad():
            self.emb.weight.zero_()
            self.emb.weight[5] = torch.tensor([0.0, 20.0])
        self.bias = nn.Parameter(torch.tensor([10.0, 0.0]))

    def forward(self, ids):
        return torch.softmax(self.emb(ids).sum(dim=1) + self.bias, dim=-1)


class Mlp(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(nn.Linear(64, 128), nn.ReLU(), nn.Linear(128, 64), nn.ReLU(), nn.Linear(64, 2))

    def forward(self, x):
        return torch.softmax(self.net(x), dim=-1)


def export(model, name, example, input_name):
    torch.onnx.export(model.eval(), (example,), f"{out}/{name}.onnx", input_names=[input_name],
                      output_names=["p"], opset_version=14, dynamo=False)


ids = torch.zeros(1, SEQ, dtype=torch.int32)
torch.manual_seed(0)
export(D1(), "d1_random", ids, "ids")
torch.manual_seed(0)
export(Placeholder(), "pii_placeholder", ids, "ids")
export(Probe(), "pii_probe", ids, "ids")
torch.manual_seed(0)
export(Mlp(), "mlp", torch.randn(1, 64), "x")

"""The sweep's model family: D1 (train.py) with a folded hashed vocabulary and a factorized embedding. With
vocab 8192 and emb = width it is D1 itself, with the same state-dict names, so a D1 checkpoint loads strictly."""

from __future__ import annotations

import torch
from torch import nn

SEQ = 64
ID_VOCAB = 8192  # the encoder's hash space; ids from core are always in it
RESERVED = 4


def fold(ids: torch.Tensor, vocab: int) -> torch.Tensor:
    """A smaller hashed vocabulary without re-encoding: bucket (id - 4) of the encoder's 8188 folds into vocab - 4
    buckets. Reserved ids (PAD, CLS, SEP) stay."""
    if vocab == ID_VOCAB:
        return ids
    return torch.where(ids < RESERVED, ids, RESERVED + (ids - RESERVED) % (vocab - RESERVED))


class Tiny(nn.Module):
    def __init__(self, vocab: int = ID_VOCAB, emb: int = 128, width: int = 128, layers: int = 4, heads: int = 4,
                 dropout: float = 0.1):
        super().__init__()
        self.config = {"vocab": vocab, "emb": emb, "width": width, "layers": layers, "heads": heads, "seq": SEQ,
                       "idVocab": ID_VOCAB, "encoder": "pii-encode-v3"}
        self.vocab = vocab
        self.emb = nn.Embedding(vocab, emb)
        self.proj = nn.Linear(emb, width, bias=False) if emb != width else None
        if self.proj is not None:
            nn.init.normal_(self.emb.weight, std=emb ** -0.5)
        self.pos = nn.Parameter(torch.randn(1, SEQ, width) * 0.02)
        layer = nn.TransformerEncoderLayer(width, heads, dim_feedforward=4 * width, dropout=dropout,
                                           batch_first=True, activation="gelu")
        self.enc = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
        self.head = nn.Linear(width, 2)

    def logits(self, ids: torch.Tensor) -> torch.Tensor:
        x = self.emb(fold(ids, self.vocab))
        if self.proj is not None:
            x = self.proj(x)
        return self.head(self.enc(x + self.pos)[:, 0, :])

    def forward(self, ids: torch.Tensor) -> torch.Tensor:
        return torch.softmax(self.logits(ids), dim=-1)


def build(config: dict, dropout: float = 0.1) -> Tiny:
    return Tiny(config["vocab"], config["emb"], config["width"], config["layers"], config["heads"], dropout)

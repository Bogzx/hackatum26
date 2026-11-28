"""D1-S: a PII reviewer that reads a whole screen at once. A small encoder turns each candidate's pii-encode-v3 ids
into one vector; a second transformer lets the screen's candidates attend to each other; each candidate is then
classified from its own vector plus what the screen told it. `screen_layers=0` is the ablation: the same local
encoder, no view of the other candidates.

Inputs, flat over a batch of screens: ids [N, 64], node [N] (the node's index on its screen, reading order), and
`slot` [S, C]: for each of S screens the rows of its candidates, -1 where it has fewer than C.
"""

import torch
from torch import nn

SEQ, VOCAB = 64, 8192
NODES = 128  # node indices above this share the last embedding


def layer(d: int, heads: int, dropout: float) -> nn.TransformerEncoderLayer:
    return nn.TransformerEncoderLayer(d, heads, dim_feedforward=4 * d, dropout=dropout, batch_first=True,
                                      activation="gelu", norm_first=False)


class ScreenReviewer(nn.Module):
    def __init__(self, emb: int = 64, d: int = 96, local_layers: int = 2, screen_layers: int = 2, heads: int = 4,
                 dropout: float = 0.1, context_drop: float = 0.0):
        super().__init__()
        self.context_drop = context_drop
        self.emb = nn.Embedding(VOCAB, emb)
        self.up = nn.Linear(emb, d)
        self.pos = nn.Parameter(torch.randn(1, SEQ, d) * 0.02)
        self.local = nn.TransformerEncoder(layer(d, heads, dropout), local_layers, enable_nested_tensor=False)
        self.node = nn.Embedding(NODES, d)
        nn.init.normal_(self.node.weight, std=0.02)
        self.screen = nn.TransformerEncoder(layer(d, heads, dropout), screen_layers,
                                            enable_nested_tensor=False) if screen_layers else None
        self.head = nn.Linear(2 * d, 2)

    def encode(self, ids: torch.Tensor) -> torch.Tensor:
        """[N, 64] -> [N, d]. Padding ids are masked out wherever they are (training blanks whole segments), and the
        columns past the last id of the batch are not computed."""
        used = ids != 0
        width = int(used.any(0).nonzero().max()) + 1
        ids, used = ids[:, :width], used[:, :width]
        h = self.up(self.emb(ids)) + self.pos[:, :width]
        return self.local(h, src_key_padding_mask=~used)[:, 0]

    def logits(self, ids: torch.Tensor, node: torch.Tensor, slot: torch.Tensor) -> torch.Tensor:
        """[N, 2], in the order of ids; every row must appear in exactly one slot."""
        own = self.encode(ids)
        have = slot >= 0
        rows = slot[have]
        ctx = own
        if self.screen is not None:
            grid = own.new_zeros(*slot.shape, own.shape[1])
            grid[have] = own[rows] + self.node(node[rows].clamp(max=NODES - 1))
            seen = self.screen(grid, src_key_padding_mask=~have)
            ctx = torch.zeros_like(own)
            ctx[rows] = seen[have].to(ctx.dtype)
            if self.training and self.context_drop:
                # a share of the screens is classified as the local-only model would, so word evidence stays usable
                lost = (torch.rand(len(slot), device=slot.device) < self.context_drop)[:, None].expand_as(slot)[have]
                ctx = ctx.index_copy(0, rows[lost], own[rows[lost]].to(ctx.dtype))
        return self.head(torch.cat([own, ctx], dim=1))

    def forward(self, ids: torch.Tensor, node: torch.Tensor) -> torch.Tensor:
        """One screen, as the phone would call it: ids [N, 64], node [N] -> p [N, 2]. This is what ONNX holds; the
        layers are run by hand (run_layers) because the traced nn.TransformerEncoder fixes N at the example's."""
        used = ids != 0
        h = self.up(self.emb(ids)) + self.pos
        own = run_layers(self.local, h, (~used)[:, None, None, :].to(h.dtype) * -1e9)[:, 0]
        ctx = own
        if self.screen is not None:
            grid = (own + self.node(node.clamp(max=NODES - 1))).unsqueeze(0)
            ctx = run_layers(self.screen, grid, None).squeeze(0)
        return torch.softmax(self.head(torch.cat([own, ctx], dim=1)), dim=-1)


def run_layers(encoder: nn.TransformerEncoder, x: torch.Tensor, bias: torch.Tensor | None) -> torch.Tensor:
    """The encoder's post-norm layers on x [B, T, d] without dropout, shapes left symbolic; bias is added to the
    attention logits [B, heads, T, T]."""
    for lay in encoder.layers:
        att = lay.self_attn
        d, heads = att.embed_dim, att.num_heads
        q, k, v = nn.functional.linear(x, att.in_proj_weight, att.in_proj_bias).chunk(3, dim=-1)
        q, k, v = (t.reshape(x.shape[0], x.shape[1], heads, d // heads).transpose(1, 2) for t in (q, k, v))
        logits = q @ k.transpose(-1, -2) / (d // heads) ** 0.5
        if bias is not None:
            logits = logits + bias
        mixed = (torch.softmax(logits, dim=-1) @ v).transpose(1, 2).reshape(x.shape[0], x.shape[1], d)
        x = lay.norm1(x + att.out_proj(mixed))
        x = lay.norm2(x + lay.linear2(nn.functional.gelu(lay.linear1(x))))
    return x

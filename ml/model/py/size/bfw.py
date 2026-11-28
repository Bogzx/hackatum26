"""BFW1: the weight file of the plain-code runner (ml/model/js/src/runner.ts), and the weight encodings of the size
sweep. Every point of the sweep is written to such a file and evaluated from the weights read back from it, so the
bytes and the accuracy in the table belong to the same file.

Layout: "BFW1", uint32 LE header length, JSON header {"config": {...}, "tensors": [...]}, padding to 4, tensor data.
A tensor entry is {name, shape, enc, offset, length} (offset from the start of the data, each aligned to 4).

enc       data
fp32      float32
fp16      float16
q8        float16 scale per row, int8 per value
q4        float16 scale per row, 4 bits per value (two's complement, low nibble first)
t         float16 scale per row, values in {-1, 0, 1}, five per byte (base 3, digit = value + 1)
s8 / s16  sparse: float16 scale per row (s8 only), 1 bit per value (LSB first), then the nonzero values as int8 /
          float16 in order
A "row" is one slice along axis 0. One-dimensional tensors (biases, LayerNorm) are always stored fp16 or fp32.
"""

from __future__ import annotations

import json

import numpy as np

MAGIC = b"BFW1"
QMAX = {"q8": 127, "q4": 7}


def _scales(rows: np.ndarray, qmax: int) -> np.ndarray:
    """Per-row scale. For 4 bits the clipping point is searched (least squared error); 8 bits uses the row maximum."""
    peak = np.abs(rows).max(axis=1)
    best = (peak / qmax).astype(np.float16)
    if qmax >= 127:
        return best
    err = np.full(len(rows), np.inf)
    out = best.copy()
    for f in (1.0, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4):
        s = (peak * f / qmax).astype(np.float16)
        d = np.where(s == 0, 1.0, s).astype(np.float32)[:, None]
        e = ((np.clip(np.rint(rows / d), -qmax, qmax) * d - rows) ** 2).sum(axis=1)
        better = e < err
        err = np.where(better, e, err)
        out = np.where(better, s, out)
    return out


def _int_rows(rows: np.ndarray, qmax: int) -> tuple[np.ndarray, np.ndarray]:
    s = _scales(rows, qmax)
    d = np.where(s == 0, 1.0, s).astype(np.float32)[:, None]
    q = np.clip(np.rint(rows / d), -qmax, qmax).astype(np.int8)
    return s, q


def _ternary(rows: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """TWN (Li and Liu 2016): zero below 0.7 * mean|w|; the row's scale is the mean magnitude of the rest."""
    a = np.abs(rows)
    keep = a > 0.7 * a.mean(axis=1, keepdims=True)
    count = np.maximum(keep.sum(axis=1), 1)
    s = ((a * keep).sum(axis=1) / count).astype(np.float16)
    return s, (np.sign(rows) * keep).astype(np.int8)


def encode(w: np.ndarray, enc: str) -> bytes:
    w = np.asarray(w, dtype=np.float32)
    if enc == "fp32":
        return w.astype("<f4").tobytes()
    if enc == "fp16":
        return w.astype("<f2").tobytes()
    rows = w.reshape(w.shape[0], -1)
    if enc == "q8":
        s, q = _int_rows(rows, 127)
        return s.tobytes() + q.tobytes()
    if enc == "q4":
        s, q = _int_rows(rows, 7)
        v = (q.reshape(-1).astype(np.int16) & 15).astype(np.uint8)
        if len(v) % 2:
            v = np.append(v, 0).astype(np.uint8)
        return s.tobytes() + (v[0::2] | (v[1::2] << 4)).tobytes()
    if enc == "t":
        s, q = _ternary(rows)
        v = (q.reshape(-1).astype(np.int16) + 1).astype(np.uint8)
        v = np.append(v, np.ones((-len(v)) % 5, dtype=np.uint8)).reshape(-1, 5)
        return s.tobytes() + (v * np.array([1, 3, 9, 27, 81], dtype=np.uint8)).sum(axis=1).astype(np.uint8).tobytes()
    if enc in ("s8", "s16"):
        flat = rows.reshape(-1)
        mask = flat != 0
        bits = np.packbits(mask, bitorder="little").tobytes()
        if enc == "s16":
            return bits + flat[mask].astype("<f2").tobytes()
        s, q = _int_rows(rows, 127)
        # a surviving weight that rounds to 0 is still stored, as 0
        return s.tobytes() + bits + q.reshape(-1)[mask].tobytes()
    raise ValueError(enc)


def decode(buf: bytes, shape: list[int], enc: str) -> np.ndarray:
    n = int(np.prod(shape))
    if enc == "fp32":
        return np.frombuffer(buf, "<f4", n).reshape(shape).copy()
    if enc == "fp16":
        return np.frombuffer(buf, "<f2", n).astype(np.float32).reshape(shape)
    r = shape[0]
    cols = n // r
    if enc == "s16":
        nb = (n + 7) // 8
        mask = np.unpackbits(np.frombuffer(buf, np.uint8, nb), bitorder="little")[:n].astype(bool)
        out = np.zeros(n, dtype=np.float32)
        out[mask] = np.frombuffer(buf, "<f2", int(mask.sum()), nb)
        return out.reshape(shape)
    s = np.frombuffer(buf, "<f2", r).astype(np.float32)
    body = buf[2 * r:]
    if enc == "q8":
        q = np.frombuffer(body, np.int8, n).astype(np.float32)
    elif enc == "q4":
        b = np.frombuffer(body, np.uint8, (n + 1) // 2)
        v = np.stack([b & 15, b >> 4], axis=1).reshape(-1)[:n].astype(np.int16)
        q = np.where(v > 7, v - 16, v).astype(np.float32)
    elif enc == "t":
        b = np.frombuffer(body, np.uint8, (n + 4) // 5).astype(np.int16)
        q = np.stack([(b // p) % 3 for p in (1, 3, 9, 27, 81)], axis=1).reshape(-1)[:n].astype(np.float32) - 1
    elif enc == "s8":
        nb = (n + 7) // 8
        mask = np.unpackbits(np.frombuffer(body, np.uint8, nb), bitorder="little")[:n].astype(bool)
        q = np.zeros(n, dtype=np.float32)
        q[mask] = np.frombuffer(body, np.int8, int(mask.sum()), nb)
    else:
        raise ValueError(enc)
    return (q.reshape(r, cols) * s[:, None]).reshape(shape).astype(np.float32)


def tensor_enc(name: str, w: np.ndarray, scheme: str) -> str:
    """scheme is one encoding for every matrix, or "<embedding enc>+<rest enc>"."""
    emb, rest = scheme.split("+") if "+" in scheme else (scheme, scheme)
    enc = emb if name == "emb.weight" else rest
    if w.ndim == 1:
        return "fp32" if enc == "fp32" else "fp16"
    return enc


def write(path: str, config: dict, state: dict[str, np.ndarray], scheme: str) -> int:
    entries, blobs, offset = [], [], 0
    for name, w in state.items():
        enc = tensor_enc(name, w, scheme)
        blob = encode(w, enc)
        entries.append({"name": name, "shape": list(w.shape), "enc": enc, "offset": offset, "length": len(blob)})
        pad = (-len(blob)) % 4
        blobs.append(blob + b"\0" * pad)
        offset += len(blob) + pad
    head = json.dumps({"config": config, "scheme": scheme, "tensors": entries}, separators=(",", ":")).encode()
    head += b" " * ((-len(head)) % 4)
    data = MAGIC + len(head).to_bytes(4, "little") + head + b"".join(blobs)
    with open(path, "wb") as fh:
        fh.write(data)
    return len(data)


def read(path: str) -> tuple[dict, dict[str, np.ndarray]]:
    with open(path, "rb") as fh:
        data = fh.read()
    if data[:4] != MAGIC:
        raise ValueError(f"{path}: not a BFW1 file")
    n = int.from_bytes(data[4:8], "little")
    head = json.loads(data[8:8 + n])
    base = 8 + n
    state = {t["name"]: decode(data[base + t["offset"]:base + t["offset"] + t["length"]], t["shape"], t["enc"])
             for t in head["tensors"]}
    return head["config"], state

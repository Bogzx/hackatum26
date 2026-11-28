// The PII reviewer as plain code: reads a BFW1 weight file (ml/model/py/size/bfw.py describes it) and scores one
// pii-encode-v3 candidate (64 ids -> P(personal)) with float arithmetic and nothing else: no ML runtime, no
// platform API, no dependency, in the ArkTS-compatible subset. The model is the sweep's Tiny (size/model.py): a
// hashed embedding, optionally folded to fewer buckets and projected up, and post-norm transformer layers as in
// torch.nn.TransformerEncoderLayer with exact GELU.

export interface RunnerConfig {
  vocab: number;
  emb: number;
  width: number;
  layers: number;
  heads: number;
  seq: number;
  idVocab: number;
  encoder: string;
}

interface TensorEntry {
  name: string;
  shape: number[];
  enc: string;
  offset: number;
  length: number;
}

interface Header {
  config: RunnerConfig;
  tensors: TensorEntry[];
}

interface Layer {
  inW: Float32Array; // 3 width x width: the rows of q, then k, then v
  inB: Float32Array;
  outW: Float32Array;
  outB: Float32Array;
  w1: Float32Array;
  b1: Float32Array;
  w2: Float32Array;
  b2: Float32Array;
  n1w: Float32Array;
  n1b: Float32Array;
  n2w: Float32Array;
  n2b: Float32Array;
}

export class Model {
  config: RunnerConfig;
  emb: Float32Array;
  proj: Float32Array | null;
  pos: Float32Array;
  layers: Layer[];
  headW: Float32Array;
  headB: Float32Array;

  constructor(config: RunnerConfig, emb: Float32Array, proj: Float32Array | null, pos: Float32Array,
    layers: Layer[], headW: Float32Array, headB: Float32Array) {
    this.config = config;
    this.emb = emb;
    this.proj = proj;
    this.pos = pos;
    this.layers = layers;
    this.headW = headW;
    this.headB = headB;
  }
}

export interface Loaded {
  kind: 'ok';
  model: Model;
}

export interface BadFile {
  kind: 'bad_file';
  reason: string;
}

export type LoadResult = Loaded | BadFile;

export interface Scored {
  kind: 'ok';
  p: number;
}

export interface BadIds {
  kind: 'bad_ids';
  reason: string;
}

export type ScoreResult = Scored | BadIds;

const RESERVED = 4;

function half(h: number): number {
  const sign = (h & 0x8000) !== 0 ? -1 : 1;
  const exp = (h >> 10) & 0x1f;
  const frac = h & 0x3ff;
  if (exp === 0) {
    return sign * frac * Math.pow(2, -24);
  }
  if (exp === 31) {
    return frac !== 0 ? NaN : sign * Infinity;
  }
  return sign * (1024 + frac) * Math.pow(2, exp - 25);
}

function int8(b: number): number {
  return b > 127 ? b - 256 : b;
}

// The tensor's bytes -> float32, or null for an unknown encoding or a length that does not fit the shape.
function decode(view: DataView, start: number, length: number, shape: number[], enc: string): Float32Array | null {
  let n = 1;
  for (const d of shape) {
    n *= d;
  }
  const out = new Float32Array(n);
  if (enc === 'fp32') {
    if (length !== 4 * n) {
      return null;
    }
    for (let i = 0; i < n; i++) {
      out[i] = view.getFloat32(start + 4 * i, true);
    }
    return out;
  }
  if (enc === 'fp16') {
    if (length !== 2 * n) {
      return null;
    }
    for (let i = 0; i < n; i++) {
      out[i] = half(view.getUint16(start + 2 * i, true));
    }
    return out;
  }
  const rows = shape[0];
  const cols = n / rows;
  const nBits = Math.floor((n + 7) / 8);
  const sparse = enc === 's8' || enc === 's16';
  if (sparse) {
    const scaleBytes = enc === 's8' ? 2 * rows : 0;
    const each = enc === 's8' ? 1 : 2;
    const bits = start + scaleBytes;
    let next = bits + nBits;
    for (let i = 0; i < n; i++) {
      if ((view.getUint8(bits + (i >> 3)) & (1 << (i & 7))) === 0) {
        continue;
      }
      if (next + each > start + length) {
        return null;
      }
      out[i] = enc === 's8' ?
        int8(view.getUint8(next)) * half(view.getUint16(start + 2 * Math.floor(i / cols), true)) :
        half(view.getUint16(next, true));
      next += each;
    }
    return next === start + length ? out : null;
  }
  let body = 0;
  if (enc === 'q8') {
    body = n;
  } else if (enc === 'q4') {
    body = Math.floor((n + 1) / 2);
  } else if (enc === 't') {
    body = Math.floor((n + 4) / 5);
  } else {
    return null;
  }
  if (length !== 2 * rows + body) {
    return null;
  }
  const data = start + 2 * rows;
  for (let i = 0; i < n; i++) {
    let q = 0;
    if (enc === 'q8') {
      q = int8(view.getUint8(data + i));
    } else if (enc === 'q4') {
      const v = (view.getUint8(data + (i >> 1)) >> (4 * (i & 1))) & 15;
      q = v > 7 ? v - 16 : v;
    } else {
      let v = view.getUint8(data + Math.floor(i / 5));
      for (let k = i % 5; k > 0; k--) {
        v = Math.floor(v / 3);
      }
      q = (v % 3) - 1;
    }
    out[i] = q * half(view.getUint16(start + 2 * Math.floor(i / cols), true));
  }
  return out;
}

export function loadModel(file: ArrayBuffer): LoadResult {
  const view = new DataView(file);
  // "BFW1" read little-endian
  if (file.byteLength < 8 || view.getUint32(0, true) !== 0x31574642) {
    return { kind: 'bad_file', reason: 'not a BFW1 file' };
  }
  const headLength = view.getUint32(4, true);
  if (8 + headLength > file.byteLength) {
    return { kind: 'bad_file', reason: 'header cut off' };
  }
  let text = '';
  for (let i = 0; i < headLength; i++) {
    text += String.fromCharCode(view.getUint8(8 + i));
  }
  const header = JSON.parse(text) as Header;
  const c = header.config;
  const base = 8 + headLength;
  const found = new Map<string, TensorEntry>();
  for (const t of header.tensors) {
    found.set(t.name, t);
  }
  let problem = '';
  const get = (name: string, shape: number[]): Float32Array => {
    const t = found.get(name);
    let data: Float32Array | null = null;
    if (t !== undefined && t.shape.join('x') === shape.join('x') && base + t.offset + t.length <= file.byteLength) {
      data = decode(view, base + t.offset, t.length, t.shape, t.enc);
    }
    if (data === null) {
      problem = `tensor ${name} is missing, misshaped or cut off`;
      return new Float32Array(0);
    }
    return data;
  };
  const d = c.width;
  const layers: Layer[] = [];
  for (let i = 0; i < c.layers; i++) {
    const p = `enc.layers.${i}.`;
    const layer: Layer = {
      inW: get(p + 'self_attn.in_proj_weight', [3 * d, d]),
      inB: get(p + 'self_attn.in_proj_bias', [3 * d]),
      outW: get(p + 'self_attn.out_proj.weight', [d, d]),
      outB: get(p + 'self_attn.out_proj.bias', [d]),
      w1: get(p + 'linear1.weight', [4 * d, d]),
      b1: get(p + 'linear1.bias', [4 * d]),
      w2: get(p + 'linear2.weight', [d, 4 * d]),
      b2: get(p + 'linear2.bias', [d]),
      n1w: get(p + 'norm1.weight', [d]),
      n1b: get(p + 'norm1.bias', [d]),
      n2w: get(p + 'norm2.weight', [d]),
      n2b: get(p + 'norm2.bias', [d]),
    };
    layers.push(layer);
  }
  const emb = get('emb.weight', [c.vocab, c.emb]);
  const proj = c.emb !== d ? get('proj.weight', [d, c.emb]) : null;
  const pos = get('pos', [1, c.seq, d]);
  const headW = get('head.weight', [2, d]);
  const headB = get('head.bias', [2]);
  if (problem.length > 0) {
    return { kind: 'bad_file', reason: problem };
  }
  return { kind: 'ok', model: new Model(c, emb, proj, pos, layers, headW, headB) };
}

// out[o] = w[wRow + o] . x[xOff ..] + b[wRow + o], for `rows` output rows.
function linear(w: Float32Array, b: Float32Array | null, wRow: number, rows: number, x: Float32Array, xOff: number,
  cols: number, out: Float32Array, outOff: number): void {
  const whole = cols - (cols % 4);
  for (let o = 0; o < rows; o++) {
    const base = (wRow + o) * cols;
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    let s3 = 0;
    let i = 0;
    for (; i < whole; i += 4) {
      s0 += w[base + i] * x[xOff + i];
      s1 += w[base + i + 1] * x[xOff + i + 1];
      s2 += w[base + i + 2] * x[xOff + i + 2];
      s3 += w[base + i + 3] * x[xOff + i + 3];
    }
    for (; i < cols; i++) {
      s0 += w[base + i] * x[xOff + i];
    }
    out[outOff + o] = s0 + s1 + s2 + s3 + (b === null ? 0 : b[wRow + o]);
  }
}

function layerNorm(x: Float32Array, off: number, d: number, w: Float32Array, b: Float32Array): void {
  let mean = 0;
  for (let i = 0; i < d; i++) {
    mean += x[off + i];
  }
  mean /= d;
  let variance = 0;
  for (let i = 0; i < d; i++) {
    const c = x[off + i] - mean;
    variance += c * c;
  }
  const scale = 1 / Math.sqrt(variance / d + 1e-5);
  for (let i = 0; i < d; i++) {
    x[off + i] = (x[off + i] - mean) * scale * w[i] + b[i];
  }
}

// x * Phi(x). erfc by the Chebyshev fit of Numerical Recipes (relative error below 1.2e-7).
function gelu(x: number): number {
  const z = Math.abs(x) * Math.SQRT1_2;
  const t = 1 / (1 + 0.5 * z);
  const erfc = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 +
      t * 0.17087277)))))))));
  return x >= 0 ? x * (1 - 0.5 * erfc) : x * 0.5 * erfc;
}

// P(personal) of one candidate. The head reads position 0 only, so the last layer computes that position only.
export function score(model: Model, ids: Int32Array): ScoreResult {
  const c = model.config;
  const seq = c.seq;
  const d = c.width;
  const dk = d / c.heads;
  if (ids.length !== seq) {
    return { kind: 'bad_ids', reason: `${ids.length} ids, expected ${seq}` };
  }
  const x = new Float32Array(seq * d);
  for (let t = 0; t < seq; t++) {
    let id = ids[t];
    if (id < 0 || id >= c.idVocab) {
      return { kind: 'bad_ids', reason: `id ${id} outside the encoder's ${c.idVocab}` };
    }
    if (c.vocab !== c.idVocab && id >= RESERVED) {
      id = RESERVED + ((id - RESERVED) % (c.vocab - RESERVED));
    }
    const proj = model.proj;
    if (proj === null) {
      for (let i = 0; i < d; i++) {
        x[t * d + i] = model.emb[id * d + i];
      }
    } else {
      linear(proj, null, 0, d, model.emb, id * c.emb, c.emb, x, t * d);
    }
    for (let i = 0; i < d; i++) {
      x[t * d + i] += model.pos[t * d + i];
    }
  }
  const qkv = new Float32Array(seq * 3 * d);
  const ctx = new Float32Array(d);
  const att = new Float32Array(seq);
  const tmp = new Float32Array(d);
  const hidden = new Float32Array(4 * d);
  const next = new Float32Array(seq * d);
  for (let l = 0; l < model.layers.length; l++) {
    const layer = model.layers[l];
    const outputs = l === model.layers.length - 1 ? 1 : seq;
    for (let t = 0; t < seq; t++) {
      const first = t < outputs ? 0 : d; // no query for a position that has no output
      linear(layer.inW, layer.inB, first, 3 * d - first, x, t * d, d, qkv, t * 3 * d + first);
    }
    for (let t = 0; t < outputs; t++) {
      for (let h = 0; h < c.heads; h++) {
        const q = t * 3 * d + h * dk;
        let max = -Infinity;
        for (let s = 0; s < seq; s++) {
          const k = s * 3 * d + d + h * dk;
          let dot = 0;
          for (let i = 0; i < dk; i++) {
            dot += qkv[q + i] * qkv[k + i];
          }
          att[s] = dot / Math.sqrt(dk);
          if (att[s] > max) {
            max = att[s];
          }
        }
        let sum = 0;
        for (let s = 0; s < seq; s++) {
          att[s] = Math.exp(att[s] - max);
          sum += att[s];
        }
        for (let i = 0; i < dk; i++) {
          ctx[h * dk + i] = 0;
        }
        for (let s = 0; s < seq; s++) {
          const a = att[s] / sum;
          const v = s * 3 * d + 2 * d + h * dk;
          for (let i = 0; i < dk; i++) {
            ctx[h * dk + i] += a * qkv[v + i];
          }
        }
      }
      linear(layer.outW, layer.outB, 0, d, ctx, 0, d, tmp, 0);
      for (let i = 0; i < d; i++) {
        next[t * d + i] = x[t * d + i] + tmp[i];
      }
      layerNorm(next, t * d, d, layer.n1w, layer.n1b);
      linear(layer.w1, layer.b1, 0, 4 * d, next, t * d, d, hidden, 0);
      for (let i = 0; i < 4 * d; i++) {
        hidden[i] = gelu(hidden[i]);
      }
      linear(layer.w2, layer.b2, 0, d, hidden, 0, 4 * d, tmp, 0);
      for (let i = 0; i < d; i++) {
        next[t * d + i] += tmp[i];
      }
      layerNorm(next, t * d, d, layer.n2w, layer.n2b);
    }
    for (let i = 0; i < outputs * d; i++) {
      x[i] = next[i];
    }
  }
  const logits = new Float32Array(2);
  linear(model.headW, model.headB, 0, 2, x, 0, d, logits, 0);
  return { kind: 'ok', p: 1 / (1 + Math.exp(logits[0] - logits[1])) };
}

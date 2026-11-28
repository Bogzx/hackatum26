// BX's input on the phone: one pii-encode-v3 key -> its prefix and the hashed byte n-grams of its value, exactly as
// bx.py's grams() (ArkTS-compatible subset: no TextEncoder, no platform imports). The model then sums the gram rows
// of its int8 table and adds the prefix row.

export const NMAX = 5;
export const GMAX = 48;

// UTF-16 string -> UTF-8 bytes (a lone surrogate becomes U+FFFD, as Python's encode would refuse; keys never hold one).
export function utf8(s: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      } else {
        c = 0xfffd;
      }
    } else if (c >= 0xd800 && c <= 0xdfff) {
      c = 0xfffd;
    }
    if (c < 0x80) {
      out.push(c);
    } else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    } else if (c < 0x10000) {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    } else {
      out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
  }
  return out;
}

function fnv(tag: number, b: number[], from: number, to: number): number {
  let h = 2166136261;
  h = Math.imul((h ^ tag) >>> 0, 16777619) >>> 0;
  for (let i = from; i < to; i++) {
    h = Math.imul((h ^ b[i]) >>> 0, 16777619) >>> 0;
  }
  return h;
}

export interface KeyInput {
  prefix: string;
  grams: number[];
}

export function splitKey(key: string): KeyInput {
  if (key === '[PAD]' || key === '[CLS]' || key === '[SEP]') {
    return { prefix: key, grams: [] };
  }
  const i = key.indexOf(':');
  return { prefix: i < 0 ? key : key.substring(0, i), grams: [] };
}

// Buckets 1..buckets-1 of the n-grams (1..NMAX bytes) of \x02 value \x03, then the whole value; at most GMAX.
export function keyGrams(key: string, buckets: number): KeyInput {
  const k = splitKey(key);
  const i = key.indexOf(':');
  const value = k.prefix === key ? '' : key.substring(i + 1);
  if (value.length === 0) {
    return k;
  }
  const b = [2].concat(utf8(value), [3]);
  const g: number[] = [];
  for (let n = 1; n <= NMAX; n++) {
    for (let s = 0; s + n <= b.length; s++) {
      g.push(1 + (fnv(n, b, s, s + n) % (buckets - 1)));
    }
  }
  if (b.length > NMAX) {
    g.push(1 + (fnv(0xff, b, 0, b.length) % (buckets - 1)));
  }
  k.grams = g.length > GMAX ? g.slice(0, GMAX - 1).concat([g[g.length - 1]]) : g;
  return k;
}

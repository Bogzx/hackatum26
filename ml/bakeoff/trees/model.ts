// The .bfgb reader: gbdt.py's compact tree ensemble, read as bytes (no parsing step, no runtime library).

const LEAF = 0xffff;
const CATEGORICAL = 0x8000;

export class Trees {
  private readonly view: DataView;
  private readonly roots: number[] = [];

  constructor(blob: Uint8Array) {
    this.view = new DataView(blob.buffer, blob.byteOffset, blob.byteLength);
    if (new TextDecoder().decode(blob.subarray(0, 4)) !== 'BFGB') {
      throw new Error('not a .bfgb file');
    }
    const trees = this.view.getUint16(4, true);
    let at = 6;
    for (let i = 0; i < trees; i++) {
      this.roots.push(at + 4);
      at += 4 + this.view.getUint32(at, true);
    }
    if (at !== blob.byteLength) {
      throw new Error('truncated .bfgb file');
    }
  }

  // The feature columns any split reads.
  used(): Set<number> {
    const v = this.view;
    const out = new Set<number>();
    const walk = (p: number): void => {
      const head = v.getUint16(p, true);
      if (head === LEAF) {
        return;
      }
      out.add(head & 0x7fff);
      const size = (head & CATEGORICAL) !== 0 ? 6 + 2 * v.getUint16(p + 4, true) : 6;
      walk(p + size);
      walk(p + v.getUint16(p + 2, true));
    };
    this.roots.forEach(walk);
    return out;
  }

  // The probability that the candidate with these features is personal.
  predict(row: number[]): number {
    const v = this.view;
    let total = 0;
    for (const root of this.roots) {
      let p = root;
      let head = v.getUint16(p, true);
      while (head !== LEAF) {
        const x = row[head & 0x7fff];
        let left = false;
        let size = 6;
        if ((head & CATEGORICAL) !== 0) {
          const n = v.getUint16(p + 4, true);
          for (let i = 0; i < n && !left; i++) {
            left = v.getUint16(p + 6 + 2 * i, true) === x;
          }
          size = 6 + 2 * n;
        } else {
          left = x <= v.getInt16(p + 4, true);
        }
        p += left ? size : v.getUint16(p + 2, true);
        head = v.getUint16(p, true);
      }
      total += v.getFloat16(p + 2, true);
    }
    return 1 / (1 + Math.exp(-total));
  }
}

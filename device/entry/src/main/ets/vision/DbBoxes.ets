// Text boxes from a DB text detector's probability map (PP-OCR det): pixels above SEG_THRESH are joined into
// connected regions; a region whose mean probability is below BOX_THRESH is noise; each kept region becomes an
// axis-aligned box grown by the DB unclip offset (area * UNCLIP / perimeter), because the detector marks a
// shrunk core of each text line. Axis-aligned boxes cover rotated text too, with extra margin.

const SEG_THRESH = 0.3;
const BOX_THRESH = 0.5;
const UNCLIP = 1.5;
const MIN_SIDE = 3;

// Map pixel coordinates, right and bottom exclusive.
export interface TextBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  score: number;
}

// prob: w*h values, row-major. Boxes come in reading order (top to bottom, then left to right).
export function dbBoxes(prob: Float32Array, w: number, h: number): TextBox[] {
  const label = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  const boxes: TextBox[] = [];
  let next = 0;
  for (let start = 0; start < w * h; start++) {
    if (label[start] !== 0 || prob[start] <= SEG_THRESH) {
      continue;
    }
    next++;
    label[start] = next;
    let top = 0;
    stack[top++] = start;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    let sum = 0;
    let count = 0;
    while (top > 0) {
      const p = stack[--top];
      const x = p % w;
      const y = (p - x) / w;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      sum += prob[p];
      count++;
      // 8-connected neighbours
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) {
          continue;
        }
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w || (dx === 0 && dy === 0)) {
            continue;
          }
          const q = ny * w + nx;
          if (label[q] === 0 && prob[q] > SEG_THRESH) {
            label[q] = next;
            stack[top++] = q;
          }
        }
      }
    }
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const score = sum / count;
    if (Math.min(bw, bh) < MIN_SIDE || score < BOX_THRESH) {
      continue;
    }
    const d = (bw * bh * UNCLIP) / (2 * (bw + bh));
    boxes.push({
      x1: Math.max(0, Math.floor(minX - d)),
      y1: Math.max(0, Math.floor(minY - d)),
      x2: Math.min(w, Math.ceil(maxX + 1 + d)),
      y2: Math.min(h, Math.ceil(maxY + 1 + d)),
      score: score,
    });
  }
  boxes.sort((a: TextBox, b: TextBox) => (a.y1 !== b.y1 ? a.y1 - b.y1 : a.x1 - b.x1));
  return boxes;
}

// Where a node's pixels are in a screen capture. Node bounds are [left, top, right, bottom] in the accessibility
// tree's coordinates; the capture may have another size (a scaled display), so the rectangle is scaled to it and
// clamped to its edges.

export interface CropRegion {
  kind: 'ok';
  x: number;
  y: number;
  width: number;
  height: number;
}

// The node has no visible pixels in the capture: no bounds, no area, or entirely off the screen.
export interface CropEmpty {
  kind: 'empty';
}

export type CropResult = CropRegion | CropEmpty;

function empty(): CropEmpty {
  const e: CropEmpty = { kind: 'empty' };
  return e;
}

// screen: the root node's bounds (the coordinate space of every node); imageW/imageH: the capture's size in pixels.
export function cropRegion(bounds: number[], screen: number[], imageW: number, imageH: number): CropResult {
  if (bounds.length !== 4 || screen.length !== 4 || imageW <= 0 || imageH <= 0) {
    return empty();
  }
  const sw = screen[2] - screen[0];
  const sh = screen[3] - screen[1];
  if (sw <= 0 || sh <= 0) {
    return empty();
  }
  const fx = imageW / sw;
  const fy = imageH / sh;
  const left = Math.max(0, Math.floor((bounds[0] - screen[0]) * fx));
  const top = Math.max(0, Math.floor((bounds[1] - screen[1]) * fy));
  const right = Math.min(imageW, Math.ceil((bounds[2] - screen[0]) * fx));
  const bottom = Math.min(imageH, Math.ceil((bounds[3] - screen[1]) * fy));
  if (right <= left || bottom <= top) {
    return empty();
  }
  const r: CropRegion = { kind: 'ok', x: left, y: top, width: right - left, height: bottom - top };
  return r;
}

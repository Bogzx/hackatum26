import { ImageTextLine, PhotoField } from 'blindfold_core';

// What a read reports while it runs: the photo's size in the pixels the line boxes use, then each line as it is read.
export interface PhotoProgress {
  size(width: number, height: number): void;
  line(line: ImageTextLine): void;
}

// A box on the photo as fractions of its width and height, so the screen can place it at any size.
export class ScanBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;

  constructor(x: number, y: number, w: number, h: number) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
  }
}

// The OCR line's pixel box (x1, y1, x2, y2) in a photo of the given size, as fractions clamped to the photo.
export function scanBoxOf(bounds: number[], width: number, height: number): ScanBox | undefined {
  if (bounds.length < 4 || width <= 0 || height <= 0) {
    return undefined;
  }
  const x1 = Math.max(0, Math.min(1, bounds[0] / width));
  const y1 = Math.max(0, Math.min(1, bounds[1] / height));
  const x2 = Math.max(0, Math.min(1, bounds[2] / width));
  const y2 = Math.max(0, Math.min(1, bounds[3] / height));
  if (x2 <= x1 || y2 <= y1) {
    return undefined;
  }
  return new ScanBox(x1, y1, x2 - x1, y2 - y1);
}

function union(a: ScanBox, b: ScanBox): ScanBox {
  const x1 = Math.min(a.x, b.x);
  const y1 = Math.min(a.y, b.y);
  const x2 = Math.max(a.x + a.w, b.x + b.w);
  const y2 = Math.max(a.y + a.h, b.y + b.h);
  return new ScanBox(x1, y1, x2 - x1, y2 - y1);
}

// The box of a field's value on the photo: the lines whose text is the value (or one of the ', '-joined parts of a
// multi-line value), also when a line reads "Label: value". Undefined when no line matches.
export function valueBoxOf(field: PhotoField, lines: ImageTextLine[], width: number, height: number): ScanBox | undefined {
  const parts = field.value.split(', ').map((p: string) => p.trim()).filter((p: string) => p.length > 0);
  const wanted = parts.length > 1 ? parts.concat([field.value]) : parts;
  const taken: boolean[] = lines.map((): boolean => false);
  let box: ScanBox | undefined = undefined;
  for (const part of wanted) {
    const at = lines.findIndex((l: ImageTextLine, i: number) => !taken[i] &&
      (l.text.trim() === part || l.text.trim().endsWith(': ' + part)));
    if (at < 0) {
      continue;
    }
    taken[at] = true;
    const b = scanBoxOf(lines[at].bounds, width, height);
    if (b !== undefined) {
      box = box === undefined ? b : union(box, b);
    }
    if (part === field.value) {
      break;
    }
  }
  return box;
}

function normal(text: string): string {
  return text.trim().replace(/:$/, '').trim().toLowerCase();
}

function centerIn(inner: ScanBox, outer: ScanBox): boolean {
  const cx = inner.x + inner.w / 2;
  const cy = inner.y + inner.h / 2;
  return cx >= outer.x && cx <= outer.x + outer.w && cy >= outer.y && cy <= outer.y + outer.h;
}

// The printed label of a field: the line that reads as its label, nearest to its value's box.
export function labelBoxOf(field: PhotoField, lines: ImageTextLine[], width: number, height: number,
  value: ScanBox | undefined): ScanBox | undefined {
  const want = normal(field.label);
  let best: ScanBox | undefined = undefined;
  let bestDistance = Number.MAX_VALUE;
  for (const l of lines) {
    if (normal(l.text) !== want) {
      continue;
    }
    const b = scanBoxOf(l.bounds, width, height);
    if (b === undefined) {
      continue;
    }
    const d = value === undefined ? 0 : Math.abs(b.x + b.w / 2 - value.x - value.w / 2) +
      Math.abs(b.y + b.h / 2 - value.y - value.h / 2);
    if (d < bestDistance) {
      best = b;
      bestDistance = d;
    }
  }
  return best;
}

// The lines read that no kept field uses (a title, the machine-readable lines, "NO PHOTO"): they fade back.
export function fadedBoxes(seen: ScanBox[], kept: ScanBox[]): ScanBox[] {
  return seen.filter((b: ScanBox) => !kept.some((k: ScanBox) => centerIn(b, k)));
}

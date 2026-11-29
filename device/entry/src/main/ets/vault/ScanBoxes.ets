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
  readonly fades: boolean; // when no kept field uses the line, it fades back (a notice of several words stays)

  constructor(x: number, y: number, w: number, h: number, fades: boolean = true) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.fades = fades;
  }
}

// The OCR line's pixel box (x1, y1, x2, y2) in a photo of the given size, as fractions clamped to the photo.
export function scanBoxOf(bounds: number[], width: number, height: number, fades: boolean = true): ScanBox | undefined {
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
  return new ScanBox(x1, y1, x2 - x1, y2 - y1, fades);
}

function union(a: ScanBox, b: ScanBox): ScanBox {
  const x1 = Math.min(a.x, b.x);
  const y1 = Math.min(a.y, b.y);
  const x2 = Math.max(a.x + a.w, b.x + b.w);
  const y2 = Math.max(a.y + a.h, b.y + b.h);
  return new ScanBox(x1, y1, x2 - x1, y2 - y1);
}

// The box of a field's value on the photo: the lines whose text is the value (or one of the ', '-joined parts of a
// multi-line value), also when a line reads "Label: value". A value the machine-readable lines corrected (STRAUB read
// for STRAUß) is on no line as it stands; then it is the line just under its label that reads almost like it.
// Undefined when no line matches.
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
  return box ?? nearReadingUnderLabel(field, lines, width, height);
}

// Edit distance between two strings, case-insensitive.
function distance(a: string, b: string): number {
  const x = a.toUpperCase();
  const y = b.toUpperCase();
  let prev: number[] = [];
  for (let j = 0; j <= y.length; j++) {
    prev.push(j);
  }
  for (let i = 1; i <= x.length; i++) {
    const row: number[] = [i];
    for (let j = 1; j <= y.length; j++) {
      row.push(Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (x.charAt(i - 1) === y.charAt(j - 1) ? 0 : 1)));
    }
    prev = row;
  }
  return prev[y.length];
}

function nearReadingUnderLabel(field: PhotoField, lines: ImageTextLine[], width: number, height: number):
  ScanBox | undefined {
  const label = labelBoxOf(field, lines, width, height, undefined);
  if (label === undefined) {
    return undefined;
  }
  const limit = Math.max(2, Math.floor(field.value.length / 4));
  let best: ScanBox | undefined = undefined;
  let bestGap = Number.MAX_VALUE;
  for (const l of lines) {
    const b = scanBoxOf(l.bounds, width, height);
    if (b === undefined || b.y < label.y + label.h / 2 || b.x > label.x + label.w || b.x + b.w < label.x) {
      continue;
    }
    const gap = b.y - (label.y + label.h);
    if (gap < bestGap && distance(l.text.trim(), field.value) <= limit) {
      best = b;
      bestGap = gap;
    }
  }
  return best;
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
  return seen.filter((b: ScanBox) => b.fades && !kept.some((k: ScanBox) => centerIn(b, k)));
}

// Whether an unused line fades back: the machine-readable lines (they hold '<') and titles or stray words of one or
// two words. A notice of several words ("Synthetic specimen for a software demo.") stays readable.
export function fadesBack(text: string): boolean {
  return text.indexOf('<') >= 0 || text.trim().split(/\s+/).length <= 2;
}

function overlaps(a: ScanBox, b: ScanBox): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

// Where a field's label chip (w x h, as fractions of the photo) goes: right of its value, else left of it, so it
// covers no other line; else over its printed label, growing upward so the value under it stays readable (or just above the value when the
// photo has none).
export function chipSpot(value: ScanBox, label: ScanBox | undefined, obstacles: ScanBox[], w: number,
  h: number): ScanBox {
  const gap = 0.012;
  const y = Math.max(0, Math.min(1 - h, value.y + value.h / 2 - h / 2));
  const spots: ScanBox[] = [new ScanBox(value.x + value.w + gap, y, w, h), new ScanBox(value.x - gap - w, y, w, h)];
  for (const spot of spots) {
    const others = obstacles.filter((o: ScanBox) => !overlaps(o, value) && (label === undefined || !overlaps(o, label)));
    if (spot.x >= 0 && spot.x + spot.w <= 1 && !others.some((o: ScanBox) => overlaps(o, spot))) {
      return spot;
    }
  }
  if (label !== undefined) {
    return new ScanBox(label.x, Math.max(0, label.y + label.h - h), w, h);
  }
  return new ScanBox(value.x, Math.max(0, value.y - h), w, h);
}

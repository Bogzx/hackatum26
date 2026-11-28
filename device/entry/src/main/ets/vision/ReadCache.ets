import { TextBox } from './DbBoxes';
import { Rgba } from './Rgba';

// Reads of images already seen, keyed on the crop's pixels: the agent observes the same photo on several steps,
// and reading it again costs over a second. The same pixels give the same lines, so an entry never goes stale; a
// photo that scrolls, changes or is replaced has other pixels and is read again. Holds the last CAPACITY images.
const CAPACITY = 8;

export class CachedRead {
  boxes: TextBox[]; // in crop pixels
  texts: string[];

  constructor(boxes: TextBox[], texts: string[]) {
    this.boxes = boxes;
    this.texts = texts;
  }
}

// The size plus two independent 32-bit hashes of the visible pixels (row padding excluded).
export function pixelKey(img: Rgba): string {
  const words = new Uint32Array(img.data.buffer, img.data.byteOffset, img.data.byteLength / 4);
  const rowWords = img.stride / 4;
  let h1 = 2166136261;
  let h2 = 0x9747b28c;
  for (let y = 0; y < img.height; y++) {
    const row = y * rowWords;
    for (let x = 0; x < img.width; x++) {
      const v = words[row + x];
      h1 = Math.imul(h1 ^ v, 16777619);
      h2 = Math.imul(h2 ^ (v >>> 16 | v << 16), 0x5bd1e995) ^ (h2 >>> 15);
    }
  }
  return `${img.width}x${img.height}:${(h1 >>> 0).toString(16)}:${(h2 >>> 0).toString(16)}`;
}

export class ReadCache {
  private entries: Map<string, CachedRead> = new Map<string, CachedRead>();

  get(key: string): CachedRead | undefined {
    const hit = this.entries.get(key);
    if (hit !== undefined) {
      this.entries.delete(key);
      this.entries.set(key, hit); // most recently used last
    }
    return hit;
  }

  put(key: string, read: CachedRead): void {
    this.entries.delete(key);
    this.entries.set(key, read);
    while (this.entries.size > CAPACITY) {
      this.entries.delete(this.entries.keys().next().value as string);
    }
  }
}

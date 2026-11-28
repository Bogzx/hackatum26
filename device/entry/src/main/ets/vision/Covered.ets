import { AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import { common } from '@kit.AbilityKit';
import { readBounds } from '../agent/A11yRead';

// The screen capture shows whatever is drawn on top, so where another window lies over an image (the soft keyboard,
// the status bar, a dialog) the capture holds that window's pixels: the keyboard's keys came out as "1 2 3 4 5" and
// "r t y u" under a picture on Contacts' new-contact form. Only the part of an image no window covers is read.

// A window as the accessibility extension lists it: its layer (higher is drawn on top), its bounds in screen
// pixels, and whether it is the active window (the app the screen was read from).
export class WindowBox {
  layer: number;
  bounds: number[];
  active: boolean;

  constructor(layer: number, bounds: number[], active: boolean) {
    this.layer = layer;
    this.bounds = bounds;
    this.active = active;
  }
}

// Less than this share of the image's height left visible: not worth reading (a sliver reads as noise).
const MIN_VISIBLE_SHARE = 0.5;

function overlaps(a: number[], b: number[]): boolean {
  return a.length === 4 && b.length === 4 && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
}

// The part of `bounds` that no window above the active one covers. A covering window that spans the image's width
// from above it (the status bar) or below it (the keyboard) cuts that band off; any other cover (a dialog in the
// middle), or a band that leaves less than half the image, leaves nothing to read ([]). With no active window
// nothing is known to be on top, and the image is read whole.
export function visiblePart(bounds: number[], windows: WindowBox[]): number[] {
  const app = windows.find((w: WindowBox) => w.active);
  if (app === undefined || bounds.length !== 4) {
    return bounds;
  }
  let top = bounds[1];
  let bottom = bounds[3];
  for (const w of windows) {
    const b = w.bounds;
    if (w.active || w.layer <= app.layer || !overlaps(b, [bounds[0], top, bounds[2], bottom])) {
      continue;
    }
    const spans = b[0] <= bounds[0] && b[2] >= bounds[2];
    if (spans && b[1] <= top) {
      top = b[3];
    } else if (spans && b[3] >= bottom) {
      bottom = b[1];
    } else {
      return [];
    }
  }
  if (bottom - top < (bounds[3] - bounds[1]) * MIN_VISIBLE_SHARE) {
    return [];
  }
  return [bounds[0], top, bounds[2], bottom];
}

export interface WindowList {
  list(): Promise<WindowBox[]>;
}

class A11yWindows implements WindowList {
  private ctx: AccessibilityExtensionContext;

  constructor(ctx: AccessibilityExtensionContext) {
    this.ctx = ctx;
  }

  async list(): Promise<WindowBox[]> {
    const out: WindowBox[] = [];
    for (const w of await this.ctx.getWindows()) {
      // A window has no rect of its own (9300004); its root element has. A window that refuses the connection
      // (9300000) is left out.
      let bounds: number[] = [];
      try {
        bounds = await readBounds(await w.attributeValue('rootElement'));
      } catch (e) {
        continue;
      }
      const layer: number = await w.attributeValue('layer');
      const active: boolean = await w.attributeValue('isActive');
      out.push(new WindowBox(layer, bounds, active));
    }
    return out;
  }
}

// Outside the accessibility extension (the UiTest runner) no window list is read here.
class NoWindows implements WindowList {
  async list(): Promise<WindowBox[]> {
    return [];
  }
}

// The windows of the context the reader runs in: the extension's own list when it is the accessibility extension.
export function windowsOf(ctx: common.Context): WindowList {
  const a11y = ctx as AccessibilityExtensionContext;
  return typeof a11y.getWindows === 'function' ? new A11yWindows(a11y) : new NoWindows();
}

import { AccessibilityElement, AccessibilityExtensionContext, GesturePath, GesturePoint, Rect } from '@kit.AccessibilityKit';
import { inputMethod } from '@kit.IMEKit';

// Small typed wrappers over the accessibility element API. Every read that fails becomes a neutral value, so one
// odd node never breaks a whole observation.

export async function readString(p: Promise<string>): Promise<string> {
  try {
    const v = await p;
    return typeof v === 'string' ? v : '';
  } catch (e) {
    return '';
  }
}

export async function readBool(p: Promise<boolean>): Promise<boolean> {
  try {
    return (await p) === true;
  } catch (e) {
    return false;
  }
}

export async function readNumber(p: Promise<number>): Promise<number> {
  try {
    const v = await p;
    return typeof v === 'number' ? v : -1;
  } catch (e) {
    return -1;
  }
}

export async function readChildren(el: AccessibilityElement): Promise<AccessibilityElement[]> {
  try {
    const cs = await el.attributeValue('children');
    return Array.isArray(cs) ? cs : [];
  } catch (e) {
    return [];
  }
}

// [x1, y1, x2, y2] in screen pixels, or [] when the element has no rect.
export async function readBounds(el: AccessibilityElement): Promise<number[]> {
  try {
    const r: Rect = await el.attributeValue('rect');
    if (!r) {
      return [];
    }
    return [r.left, r.top, r.left + r.width, r.top + r.height];
  } catch (e) {
    return [];
  }
}

// A window that is still starting refuses the connection (9300000) for a few hundred ms: retry a bounded number
// of times before giving up.
const ROOT_ATTEMPTS = 5;
const ROOT_RETRY_MS = 300;

export async function activeRoot(ctx: AccessibilityExtensionContext): Promise<AccessibilityElement> {
  let last: Error = new Error('no active window');
  for (let i = 0; i < ROOT_ATTEMPTS; i++) {
    if (i > 0) {
      await sleep(ROOT_RETRY_MS);
    }
    try {
      const root = await ctx.getWindowRootElement();
      if (root) {
        return root;
      }
    } catch (e) {
      last = new Error(errorText(e as Object));
    }
  }
  throw last;
}

// A global action (home, back) on the active window, with the same bounded retry while a window is starting.
export async function globalAction(ctx: AccessibilityExtensionContext, action: string): Promise<void> {
  let last: Error = new Error('global action failed');
  for (let i = 0; i < ROOT_ATTEMPTS; i++) {
    if (i > 0) {
      await sleep(ROOT_RETRY_MS);
    }
    try {
      const root = await activeRoot(ctx);
      await root.performAction(action);
      return;
    } catch (e) {
      last = new Error(errorText(e as Object));
    }
  }
  throw last;
}

// The keyboard's window stays listed for about 3 s after Back while it slides away (measured on the emulator).
const KEYBOARD_POLLS = 25;
const KEYBOARD_POLL_MS = 200;

// The soft keyboard is a window of the current input method's bundle, listed only while it is shown.
async function keyboardShown(ctx: AccessibilityExtensionContext): Promise<boolean> {
  const ime = inputMethod.getCurrentInputMethod().name;
  for (const w of await ctx.getWindows()) {
    try {
      const root: AccessibilityElement = await w.attributeValue('rootElement');
      if ((await readString(root.attributeValue('bundleName'))) === ime) {
        return true;
      }
    } catch (e) {
      // A window that refuses the connection (9300000) is not the keyboard: the keyboard's window answers.
    }
  }
  return false;
}

// The agent types with setText and never uses the soft keyboard, but a tap on a text field brings it up over the
// lower part of the app, where it takes the next touch. Back hides it without navigating; it is sent only while the
// keyboard is shown, and the wait lasts until its window is gone, so a second Back never lands on the app. Back goes
// to the window in front, so it is sent only while `app` is that window: another app that came forward is left
// alone (the action's own target check then reports the change). false if the keyboard is still up afterwards.
export async function hideKeyboard(ctx: AccessibilityExtensionContext, app: string): Promise<boolean> {
  if (!(await keyboardShown(ctx))) {
    return true;
  }
  const root = await activeRoot(ctx);
  if ((await readString(root.attributeValue('bundleName'))) !== app) {
    return true;
  }
  await root.performAction('back');
  for (let i = 0; i < KEYBOARD_POLLS; i++) {
    await sleep(KEYBOARD_POLL_MS);
    if (!(await keyboardShown(ctx))) {
      return true;
    }
  }
  return false;
}

// The visible element with this accessibility id in the live tree under `root`, or undefined. Element attributes
// are snapshots taken when the element was read, so a stale element cannot be detected by re-reading it: the
// tree has to be walked again.
export async function findLive(root: AccessibilityElement, componentId: number,
  limit: number): Promise<AccessibilityElement | undefined> {
  const queue: AccessibilityElement[] = [root];
  let head = 0;
  while (head < queue.length && head < limit) {
    const el = queue[head];
    head++;
    if (head > 1 && !(await readBool(el.attributeValue('isVisible')))) {
      continue;
    }
    if ((await readNumber(el.attributeValue('componentId'))) === componentId) {
      return el;
    }
    for (const c of await readChildren(el)) {
      queue.push(c);
    }
  }
  return undefined;
}

export function centreOf(bounds: number[]): number[] {
  return [Math.round((bounds[0] + bounds[2]) / 2), Math.round((bounds[1] + bounds[3]) / 2)];
}

export function hasArea(bounds: number[]): boolean {
  return bounds.length === 4 && bounds[2] > bounds[0] && bounds[3] > bounds[1];
}

export function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function tapGesture(ctx: AccessibilityExtensionContext, x: number, y: number, ms: number): void {
  const path = new GesturePath(ms);
  path.points = [new GesturePoint(x, y)];
  ctx.injectGestureSync(path);
}

export function swipeGesture(ctx: AccessibilityExtensionContext, from: number[], to: number[], ms: number): void {
  const path = new GesturePath(ms);
  path.points = [new GesturePoint(from[0], from[1]), new GesturePoint(to[0], to[1])];
  ctx.injectGestureSync(path);
}

export function errorText(e: Object): string {
  const err = e as Error;
  const code = (e as Record<string, Object>)['code'];
  return (code !== undefined ? String(code) + ' ' : '') + (err.message ?? String(e));
}

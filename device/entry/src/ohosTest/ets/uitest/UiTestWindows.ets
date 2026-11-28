import { Driver, UiWindow } from '@kit.TestKit';
import { inputMethod } from '@kit.IMEKit';
import { WindowBox, WindowList } from '../../../main/ets/vision/Covered';

// The windows over the app as UiTest sees them, for the picture reader (Covered): the active window (the app) and
// the soft keyboard. UiTest gives windows no layer, but the keyboard is always drawn over the app it types into.
// Other windows over the app (a dialog) are usually the active window themselves, so the screen is read from them.
const APP_LAYER = 1;
const KEYBOARD_LAYER = 2;

async function boundsOf(w: UiWindow): Promise<number[]> {
  const r = await w.getBounds();
  return [r.left, r.top, r.right, r.bottom];
}

export class UiTestWindows implements WindowList {
  private driver: Driver;

  constructor(driver: Driver) {
    this.driver = driver;
  }

  async list(): Promise<WindowBox[]> {
    const out: WindowBox[] = [];
    const app: UiWindow = await this.driver.findWindow({ active: true });
    if (app === null || app === undefined) {
      return out;
    }
    out.push(new WindowBox(APP_LAYER, await boundsOf(app), true));
    let ime = '';
    try {
      ime = inputMethod.getCurrentInputMethod().name;
    } catch (e) {
      return out;
    }
    const keyboard: UiWindow = await this.driver.findWindow({ bundleName: ime });
    if (keyboard !== null && keyboard !== undefined) {
      out.push(new WindowBox(KEYBOARD_LAYER, await boundsOf(keyboard), false));
    }
    return out;
  }
}

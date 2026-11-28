import { abilityDelegatorRegistry, Driver, UiWindow } from '@kit.TestKit';
import { fileIo } from '@kit.CoreFileKit';
import { inputMethod } from '@kit.IMEKit';
import { ObserveError, ObserveResult, RawNode, RawScreen, ScreenReader } from 'blindfold_core';
import { LayoutRead, layoutScreen } from './LayoutScreen';

// ScreenReader over UiTest, for a phone where the accessibility extension cannot read other apps. Only a test HAP
// started with `aa test` may use UiTest. The tree comes from `uitest dumpLayout` (one call, ~0.6 s; reading each
// component through the Driver API takes seconds, since UiTest takes one call at a time). The dump is written into
// the agent's own data folder and deleted after the read, so the raw screen never leaves the app's sandbox.

// uitest runs as the shell user: it writes the app's folder through its real path, which the app sees under its
// sandbox path.
const REAL_FILES = '/data/app/el2/100/base/org.blindfold.agent/files/';
const SANDBOX_FILES = '/data/storage/el2/base/files/';
const DUMP_FILE = 'uitest-layout.json';
const SHELL_TIMEOUT_S = 5;
// As the accessibility reader: settled once two reads this far apart are the same and no node sticks out sideways
// (a page sliding in); a screen not settled within the budget is published as last read.
const SETTLE_GAP_MS = 100;
const SETTLE_BUDGET_MS = 1500;

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function failure(code: 'no_window' | 'timeout' | 'failed', message: string): ObserveError {
  const e: ObserveError = { kind: 'error', code: code, message: message };
  return e;
}

function same(a: RawScreen, b: RawScreen): boolean {
  return a.app === b.app && JSON.stringify(a.nodes) === JSON.stringify(b.nodes);
}

// A node that sticks out past the window's left or right edge: a page sliding in or out.
function sideways(nodes: RawNode[]): boolean {
  if (nodes.length === 0 || nodes[0].bounds.length !== 4) {
    return false;
  }
  const w = nodes[0].bounds;
  for (const n of nodes) {
    const b = n.bounds;
    const hasArea = b.length === 4 && b[2] > b[0] && b[3] > b[1];
    if (hasArea && ((b[0] < w[0] && b[2] > w[0]) || (b[0] < w[2] && b[2] > w[2]))) {
      return true;
    }
  }
  return false;
}

function errorText(e: Object): string {
  return e instanceof Error ? e.message : JSON.stringify(e);
}

type ReadOnce = LayoutRead | ObserveError;

export class UiTestScreenReader implements ScreenReader {
  private driver: Driver;
  private ownBundle: string;
  private last: LayoutRead | undefined = undefined;

  constructor(driver: Driver, ownBundle: string) {
    this.driver = driver;
    this.ownBundle = ownBundle;
  }

  // The last published read, for the action performer (node ids refer to it).
  lastRead(): LayoutRead | undefined {
    return this.last;
  }

  async observe(): Promise<ObserveResult> {
    const until = Date.now() + SETTLE_BUDGET_MS;
    let prev: LayoutRead | undefined = undefined;
    let now: LayoutRead | undefined = undefined;
    for (let i = 0; i === 0 || Date.now() < until; i++) {
      if (i > 0) {
        await sleep(SETTLE_GAP_MS);
      }
      const r = await this.readOnce();
      if (!(r instanceof LayoutRead)) {
        return r as ObserveError;
      }
      now = r as LayoutRead;
      const settled = prev !== undefined && same(now.screen, (prev as LayoutRead).screen) &&
        !sideways(now.screen.nodes);
      prev = now;
      if (settled) {
        break;
      }
    }
    this.last = now;
    return (now as LayoutRead).screen;
  }

  private async readOnce(): Promise<ReadOnce> {
    let app = '';
    try {
      const w: UiWindow = await this.driver.findWindow({ active: true });
      if (w === null || w === undefined) {
        return failure('no_window', 'no active window');
      }
      app = await w.getBundleName();
    } catch (e) {
      return failure('no_window', errorText(e as Object));
    }
    let text = '';
    try {
      const delegator = abilityDelegatorRegistry.getAbilityDelegator();
      const r = await delegator.executeShellCommand(`uitest dumpLayout -p ${REAL_FILES}${DUMP_FILE}`, SHELL_TIMEOUT_S);
      if (r.exitCode !== 0) {
        return failure('failed', `dumpLayout exit ${r.exitCode}: ${r.stdResult.trim()}`);
      }
      text = fileIo.readTextSync(SANDBOX_FILES + DUMP_FILE);
      fileIo.unlinkSync(SANDBOX_FILES + DUMP_FILE);
    } catch (e) {
      return failure('failed', 'layout dump unreadable: ' + errorText(e as Object));
    }
    let keyboard = '';
    try {
      keyboard = inputMethod.getCurrentInputMethod().name;
    } catch (e) {
      keyboard = '';
    }
    return layoutScreen(text, app, this.ownBundle, keyboard);
  }
}

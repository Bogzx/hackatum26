import { ObserveError, ObserveResult, RawNode, RawScreen, ScreenReader } from 'blindfold_core';
import { LayoutRead, LayoutResult } from './LayoutScreen';

// ScreenReader over UiTest, for a phone where the accessibility extension cannot read other apps. Only a test HAP
// started with `aa test` may use UiTest. How one read is taken is a ScreenSource (dumpLayout on the emulator; the
// Mate needs another), so the strategy can change without touching the reader or the performer. Reading every
// property of every component through the Driver API is not a source: one call at a time, ~0.42 s a node on the
// Mate.

// One read of the screen as it is now: the front app's nodes (breadth-first ids, the accessibility reader's flags),
// a key per node that stays the same while its component lives, and whether the keyboard is shown.
export interface ScreenSource {
  read(): Promise<LayoutResult>;
}

// A cheap check that the screen is still the one last read: a few lookups instead of a full read (1.5-4 s on the
// Mate). Its fingerprint equals the last read's LayoutRead.fingerprint while the screen has not changed; '' when it
// cannot tell.
export interface ScreenProbe {
  fingerprint(): Promise<string>;
}

// As the accessibility reader: settled once two reads this far apart are the same and no node sticks out sideways
// (a page sliding in); a screen not settled within the budget is published as last read. With a probe, the second
// look is the probe: a matching fingerprint settles the read, a different one leads to another full read.
const SETTLE_GAP_MS = 100;
const SETTLE_BUDGET_MS = 1500;

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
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

export class UiTestScreenReader implements ScreenReader {
  private source: ScreenSource;
  private probe: ScreenProbe | undefined;
  private last: LayoutRead | undefined = undefined;

  constructor(source: ScreenSource, probe?: ScreenProbe) {
    this.source = source;
    this.probe = probe;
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
        if (await this.unchanged(now as LayoutRead)) {
          break;
        }
      }
      const r = await this.readNow();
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

  // The probe confirms `read` is still the screen. A page sliding in is never confirmed, nor a window with no node
  // besides its root (an app still drawing).
  private async unchanged(read: LayoutRead): Promise<boolean> {
    if (this.probe === undefined || read.fingerprint === '' || sideways(read.screen.nodes) ||
      read.screen.nodes.length <= 1) {
      return false;
    }
    const now = await (this.probe as ScreenProbe).fingerprint();
    return now !== '' && now === read.fingerprint;
  }

  // One read of the screen as it is now, not settled and not published (the performer's live check).
  readNow(): Promise<LayoutResult> {
    return this.source.read();
  }
}

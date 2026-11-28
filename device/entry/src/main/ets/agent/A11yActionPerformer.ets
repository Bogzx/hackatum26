import { AccessibilityElement, AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import {
  ActionOutcome,
  ActionPerformer,
  DeviceAction,
  Direction,
  LongPressAction,
  OutcomeFailed,
  OutcomeNotFound,
  OutcomeOk,
  RawNode,
  SCREEN_TARGET,
  ScrollAction,
  SetTextAction,
  TapAction,
} from 'blindfold_core';
import { centreOf, errorText, globalAction, hasArea, sleep, swipeGesture, tapGesture } from './A11yRead';
import { ScreenCache } from './ScreenCache';

const TAP_MS = 80;
const LONG_PRESS_MS = 1200;
const SWIPE_MS = 400;
// Time for the app to react before the next observe (navigation, animations, onChange).
const SETTLE_MS = 500;
// A text field only accepts setText once it has focus (EMULATOR-FINDINGS 3.5).
const FOCUS_MS = 200;

class SetTextArgs {
  setText: string = '';
}

function ok(): OutcomeOk {
  const o: OutcomeOk = { kind: 'ok' };
  return o;
}

function notFound(message: string): OutcomeNotFound {
  const o: OutcomeNotFound = { kind: 'not_found', message: message };
  return o;
}

function failed(message: string): OutcomeFailed {
  const o: OutcomeFailed = { kind: 'failed', message: message };
  return o;
}

// Start and end points of a swipe inside `b` that moves the content so that more of `direction` comes into view
// ('down' = see what is below: the finger moves up).
export function swipeFor(b: number[], direction: Direction): number[][] {
  const w = b[2] - b[0];
  const h = b[3] - b[1];
  const cx = Math.round(b[0] + w / 2);
  const cy = Math.round(b[1] + h / 2);
  const near = 0.25;
  const far = 0.75;
  switch (direction) {
    case 'down':
      return [[cx, Math.round(b[1] + h * far)], [cx, Math.round(b[1] + h * near)]];
    case 'up':
      return [[cx, Math.round(b[1] + h * near)], [cx, Math.round(b[1] + h * far)]];
    case 'right':
      return [[Math.round(b[0] + w * far), cy], [Math.round(b[0] + w * near), cy]];
    default:
      return [[Math.round(b[0] + w * near), cy], [Math.round(b[0] + w * far), cy]];
  }
}

// ActionPerformer over the accessibility API. Targets are node ids of the last observed screen (ScreenCache).
export class A11yActionPerformer implements ActionPerformer {
  private ctx: AccessibilityExtensionContext;
  private cache: ScreenCache;

  constructor(ctx: AccessibilityExtensionContext, cache: ScreenCache) {
    this.ctx = ctx;
    this.cache = cache;
  }

  async perform(action: DeviceAction): Promise<ActionOutcome> {
    try {
      let outcome: ActionOutcome;
      switch (action.type) {
        case 'tap':
          outcome = await this.tap((action as TapAction).target);
          break;
        case 'long_press':
          outcome = await this.longPress((action as LongPressAction).target);
          break;
        case 'set_text': {
          const a = action as SetTextAction;
          outcome = await this.setText(a.target, a.value);
          break;
        }
        case 'scroll': {
          const a = action as ScrollAction;
          outcome = await this.scroll(a.target, a.direction);
          break;
        }
        case 'back':
        case 'home':
          outcome = await this.global(action.type);
          break;
        default:
          outcome = failed('unsupported action');
      }
      if (outcome.kind === 'ok') {
        await sleep(SETTLE_MS);
      }
      return outcome;
    } catch (e) {
      return failed(errorText(e as Object));
    }
  }

  private target(id: number): AccessibilityElement | undefined {
    return this.cache.element(id);
  }

  private async tap(id: number): Promise<ActionOutcome> {
    const el = this.target(id);
    const node = this.cache.node(id);
    if (!el || !node) {
      return notFound(`no node ${id} on the last screen`);
    }
    // A touch at the centre, like a person's tap: some components report clickable but ignore the accessibility
    // click (launcher icons, the Dark/Light columns in Settings), and performAction still resolves. The
    // accessibility click is only the fallback for a node without bounds.
    if (hasArea(node.bounds)) {
      const c = centreOf(node.bounds);
      tapGesture(this.ctx, c[0], c[1], TAP_MS);
    } else {
      await el.performAction('click');
    }
    return ok();
  }

  private async longPress(id: number): Promise<ActionOutcome> {
    const el = this.target(id);
    const node = this.cache.node(id);
    if (!el || !node) {
      return notFound(`no node ${id} on the last screen`);
    }
    if (hasArea(node.bounds)) {
      const c = centreOf(node.bounds);
      tapGesture(this.ctx, c[0], c[1], LONG_PRESS_MS);
      await sleep(LONG_PRESS_MS);
    } else {
      await el.performAction('longClick');
    }
    return ok();
  }

  private async setText(id: number, value: string): Promise<ActionOutcome> {
    const el = this.target(id);
    const node = this.cache.node(id);
    if (!el || !node) {
      return notFound(`no node ${id} on the last screen`);
    }
    if (node.flags.indexOf('editable') < 0) {
      return failed(`node ${id} is not editable`);
    }
    if (node.flags.indexOf('focused') < 0) {
      await el.performAction('click');
      await sleep(FOCUS_MS);
    }
    const args = new SetTextArgs();
    args.setText = value;
    await el.performAction('setText', args);
    return ok();
  }

  // The screen target scrolls the largest scrollable, non-editable node (the main content), or the whole window
  // when nothing reports scrollable.
  private mainScrollBounds(): number[] {
    let best: number[] = this.cache.screenBounds;
    let bestArea = 0;
    for (const n of this.cache.nodes) {
      if (n.flags.indexOf('scrollable') >= 0 && n.flags.indexOf('editable') < 0 && hasArea(n.bounds)) {
        const area = (n.bounds[2] - n.bounds[0]) * (n.bounds[3] - n.bounds[1]);
        if (area > bestArea) {
          bestArea = area;
          best = n.bounds;
        }
      }
    }
    return best;
  }

  private async scroll(id: number, direction: Direction): Promise<ActionOutcome> {
    let bounds: number[] = this.mainScrollBounds();
    if (id !== SCREEN_TARGET) {
      const node: RawNode | undefined = this.cache.node(id);
      if (!node) {
        return notFound(`no node ${id} on the last screen`);
      }
      bounds = node.bounds;
    }
    if (!hasArea(bounds)) {
      return failed('nothing to scroll: no bounds');
    }
    const pts = swipeFor(bounds, direction);
    swipeGesture(this.ctx, pts[0], pts[1], SWIPE_MS);
    await sleep(SWIPE_MS);
    return ok();
  }

  private async global(kind: string): Promise<ActionOutcome> {
    await globalAction(this.ctx, kind);
    return ok();
  }
}

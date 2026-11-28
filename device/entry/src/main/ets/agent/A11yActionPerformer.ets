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
import {
  activeRoot, centreOf, errorText, findLive, globalAction, hasArea, hideKeyboard, readBool, readBounds, readChildren,
  readString, sleep, swipeGesture, tapGesture
} from './A11yRead';
import { ScreenCache } from './ScreenCache';

const TAP_MS = 80;
const LONG_PRESS_MS = 1200;
const SWIPE_MS = 400;
// A fling keeps moving and an overscroll at the end of a list bounces back after the swipe: the content is read
// again every SCROLL_POLL_MS until two reads agree, at most SCROLL_POLLS times.
const SCROLL_POLL_MS = 200;
const SCROLL_POLLS = 8;
// Time for the app to react before the next observe (navigation, animations, onChange).
const SETTLE_MS = 500;
// A text field only accepts setText once it has focus (EMULATOR-FINDINGS 3.5).
const FOCUS_MS = 200;
// Time for the app to take a typed text before it is read back.
const READ_BACK_MS = 200;
// Time for a clicked field to get the input focus.
const CLICK_FOCUS_MS = 600;

// Apps reformat what they show (spaces in an IBAN or a phone number, separators in an amount), so a typed text is
// compared with the field without spaces and separators.
function comparable(text: string): string {
  return text.replace(/[\s\-.,\/()]/g, '');
}

class SetTextArgs {
  setText: string = '';
}

class SelectionArgs {
  selectTextBegin: string = '0';
  selectTextEnd: string = '0';
  selectTextInForWard: string = 'true';
}

// A field's setText inserts at the cursor: what the field shows is selected first, so the value replaces it. A
// field that refuses the selection is typed into anyway; the caller's read-back tells whether it took the value.
async function replaceText(el: AccessibilityElement, shown: string, args: SetTextArgs): Promise<void> {
  if (shown !== '') {
    const all = new SelectionArgs();
    all.selectTextEnd = String(shown.length);
    try {
      await el.performAction('setSelection', all);
    } catch (e) {
      // typed without a selection
    }
  }
  await el.performAction('setText', args);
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

// A node of the last observed screen, found again in the live tree just before acting.
class LiveTarget {
  el: AccessibilityElement;
  node: RawNode;
  bounds: number[];
  generation: number; // of the screen the node was found on

  constructor(el: AccessibilityElement, node: RawNode, bounds: number[], generation: number) {
    this.el = el;
    this.node = node;
    this.bounds = bounds;
    this.generation = generation;
  }
}

type Resolution = LiveTarget | OutcomeNotFound;

// The live element is still the text field `node` describes: same role, same label, still editable. The label is
// derived as A11yScreenReader does: the hint, or for an editable node without one its accessibility text.
async function sameField(el: AccessibilityElement, node: RawNode): Promise<boolean> {
  const role = await readString(el.attributeValue('componentType'));
  const hintText = await readString(el.attributeValue('hintText'));
  const editable = await readBool(el.attributeValue('editable'));
  const hint = hintText !== '' ? hintText : await readString(el.attributeValue('accessibilityText'));
  return editable && role === node.role && hint === node.hint;
}

// The tree walk that re-finds a target stops after this many elements (the reader keeps at most 400).
const FIND_LIMIT = 800;
// Elements whose positions tell whether a scroll moved the content.
const MOVE_LIMIT = 150;
// A list settles up to a pixel away from where it was after bouncing at its end; a real scroll moves it much more.
const MOVE_MIN_PX = 8;

// The bounds of the first elements under `el`.
async function positions(el: AccessibilityElement): Promise<number[][]> {
  const out: number[][] = [];
  const queue: AccessibilityElement[] = [el];
  while (queue.length > 0 && out.length < MOVE_LIMIT) {
    const e = queue.shift() as AccessibilityElement;
    out.push(await readBounds(e));
    for (const c of await readChildren(e)) {
      queue.push(c);
    }
  }
  return out;
}

function moved(a: number[][], b: number[][], minPx: number): boolean {
  if (a.length !== b.length) {
    return true;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i].length !== b[i].length) {
      return true;
    }
    for (let j = 0; j < a[i].length; j++) {
      if (Math.abs(a[i][j] - b[i][j]) > minPx) {
        return true;
      }
    }
  }
  return false;
}

// The positions once the content has stopped moving.
async function settledPositions(el: AccessibilityElement): Promise<number[][]> {
  let last = await positions(el);
  for (let i = 0; i < SCROLL_POLLS; i++) {
    await sleep(SCROLL_POLL_MS);
    const now = await positions(el);
    if (!moved(now, last, 0)) {
      break;
    }
    last = now;
  }
  return last;
}

// ActionPerformer over the accessibility API. Targets are node ids of the last observed screen (ScreenCache).
// Before acting on one, the node is found again in the live tree: if the app in front changed or the node is
// gone, the outcome is not_found and nothing is touched (a gesture at stale coordinates would hit whatever is
// there now, possibly the agent's own Blindfold switch).
export class A11yActionPerformer implements ActionPerformer {
  private ctx: AccessibilityExtensionContext;
  private cache: ScreenCache;

  constructor(ctx: AccessibilityExtensionContext, cache: ScreenCache) {
    this.ctx = ctx;
    this.cache = cache;
  }

  async perform(action: DeviceAction): Promise<ActionOutcome> {
    try {
      // Targets are read and touched with the keyboard down, so a node under it gets the touch, not a key.
      const touches = action.type !== 'back' && action.type !== 'home';
      if (touches && !(await hideKeyboard(this.ctx, this.cache.app))) {
        return failed('the soft keyboard covers the app and did not close');
      }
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

  // not_found unless the same app is still in front.
  private async sameApp(): Promise<OutcomeNotFound | undefined> {
    const generation = this.cache.generation;
    const root = await activeRoot(this.ctx);
    const front = await readString(root.attributeValue('bundleName'));
    if (front !== this.cache.app) {
      return notFound(`the screen changed: ${front} is in front, not ${this.cache.app}`);
    }
    return this.sameGeneration(generation);
  }

  // not_found when the screen the action was planned on is no longer the one held (it was read again meanwhile).
  private sameGeneration(generation: number): OutcomeNotFound | undefined {
    if (generation === 0 || this.cache.generation !== generation) {
      return notFound('the screen the action was planned on is gone');
    }
    return undefined;
  }

  // The last check before a touch or a typed value: a gesture lands on whatever is in front at that moment, and the
  // awaited reads before it let another app come forward. Nothing is awaited between this check and the action.
  private async lastCheck(t: LiveTarget): Promise<OutcomeNotFound | undefined> {
    const front = await readString((await activeRoot(this.ctx)).attributeValue('bundleName'));
    if (front !== this.cache.app) {
      return notFound(`the screen changed: ${front} is in front, not ${this.cache.app}`);
    }
    return this.sameGeneration(t.generation);
  }

  private async resolve(id: number): Promise<Resolution> {
    const generation = this.cache.generation;
    const node = this.cache.node(id);
    const componentId = this.cache.componentId(id);
    if (!node || componentId < 0) {
      return notFound(`no node ${id} on the last screen`);
    }
    const root = await activeRoot(this.ctx);
    const front = await readString(root.attributeValue('bundleName'));
    if (front !== this.cache.app) {
      return notFound(`the screen changed: ${front} is in front, not ${this.cache.app}`);
    }
    const el = await findLive(root, componentId, FIND_LIMIT);
    if (!el) {
      return notFound(`node ${id} is no longer on the screen`);
    }
    const changed = this.sameGeneration(generation);
    if (changed !== undefined) {
      return changed;
    }
    return new LiveTarget(el, node, await readBounds(el), generation);
  }

  private async tap(id: number): Promise<ActionOutcome> {
    const r = await this.resolve(id);
    if (!(r instanceof LiveTarget)) {
      return r as OutcomeNotFound;
    }
    const t = r as LiveTarget;
    const moved = await this.lastCheck(t);
    if (moved !== undefined) {
      return moved;
    }
    // A touch at the centre, like a person's tap: some components report clickable but ignore the accessibility
    // click (launcher icons, the Dark/Light columns in Settings), and performAction still resolves. The
    // accessibility click is only the fallback for a node without bounds.
    if (hasArea(t.bounds)) {
      const c = centreOf(t.bounds);
      tapGesture(this.ctx, c[0], c[1], TAP_MS);
    } else {
      await t.el.performAction('click');
    }
    return ok();
  }

  private async longPress(id: number): Promise<ActionOutcome> {
    const r = await this.resolve(id);
    if (!(r instanceof LiveTarget)) {
      return r as OutcomeNotFound;
    }
    const t = r as LiveTarget;
    const moved = await this.lastCheck(t);
    if (moved !== undefined) {
      return moved;
    }
    if (hasArea(t.bounds)) {
      const c = centreOf(t.bounds);
      tapGesture(this.ctx, c[0], c[1], LONG_PRESS_MS);
      await sleep(LONG_PRESS_MS);
    } else {
      await t.el.performAction('longClick');
    }
    return ok();
  }

  private async setText(id: number, value: string): Promise<ActionOutcome> {
    const r = await this.resolve(id);
    if (!(r instanceof LiveTarget)) {
      return r as OutcomeNotFound;
    }
    const t = r as LiveTarget;
    if (t.node.flags.indexOf('editable') < 0) {
      return failed(`node ${id} is not editable`);
    }
    // The sink policy judged the field as it was read. An app can reuse the same component for another field (an
    // IBAN field becomes a message box), so the live node must still be that field before the value is typed.
    if (!(await sameField(t.el, t.node))) {
      return notFound(`node ${id} is no longer the field that was read`);
    }
    // Always focus: the observed focus flag can be stale (hiding the keyboard takes the focus away). The focus
    // action, not a click: a click also brings up the soft keyboard over the app. Some fields refuse the focus
    // action (9300000) and still take the text; the read-back below tells whether they did.
    try {
      await t.el.performAction('focus');
    } catch (e) {
      // the field is typed into unfocused
    }
    await sleep(FOCUS_MS);
    const moved = await this.lastCheck(t);
    if (moved !== undefined) {
      return moved;
    }
    const before = await this.shownText(id);
    const args = new SetTextArgs();
    args.setText = value;
    await replaceText(t.el, before, args);
    await sleep(READ_BACK_MS);
    const after = await this.shownText(id);
    if (comparable(after) === comparable(value)) {
      return ok();
    }
    // A field that took the text may show it its own way (dots for a password, a currency added to an amount).
    // A field's setText can insert at the cursor, so a field that changed is never typed into a second time.
    if (t.node.flags.indexOf('password') >= 0) {
      return after !== before ? ok() : failed(`not_taken: node ${id} still shows what it showed before`);
    }
    if (after !== before) {
      return failed(`not_taken: node ${id} shows other text than the typed text`);
    }
    // An unchanged field: an ArkUI SearchField takes a text only with the input focus, which the click action
    // gives (and the soft keyboard with it, closed again once the text is in).
    await t.el.performAction('click');
    await sleep(CLICK_FOCUS_MS);
    const clicked = await findLive(await activeRoot(this.ctx), this.cache.componentId(id), FIND_LIMIT);
    if (clicked !== undefined) {
      await replaceText(clicked, before, args);
    }
    await sleep(READ_BACK_MS);
    const taken = comparable(await this.shownText(id)) === comparable(value);
    await hideKeyboard(this.ctx, this.cache.app);
    // A field that shows the app's own state (a dialer's number, a calculator's expression) ignores the text.
    return taken ? ok() : failed(`not_taken: node ${id} does not show the typed text; use the app's own keys`);
  }

  // The text the field `id` shows now. An element keeps the attributes it was read with, so the field is found
  // again.
  private async shownText(id: number): Promise<string> {
    const now = await findLive(await activeRoot(this.ctx), this.cache.componentId(id), FIND_LIMIT);
    return now !== undefined ? await readString(now.attributeValue('text')) : '';
  }

  // The screen target scrolls the largest scrollable, non-editable node (the main content), or the whole window
  // when nothing reports scrollable.
  private mainScrollNode(): number {
    let best = SCREEN_TARGET;
    let bestArea = 0;
    for (const n of this.cache.nodes) {
      if (n.flags.indexOf('scrollable') >= 0 && n.flags.indexOf('editable') < 0 && hasArea(n.bounds)) {
        const area = (n.bounds[2] - n.bounds[0]) * (n.bounds[3] - n.bounds[1]);
        if (area > bestArea) {
          bestArea = area;
          best = n.id;
        }
      }
    }
    return best;
  }

  private async scroll(id: number, direction: Direction): Promise<ActionOutcome> {
    const targetId = id === SCREEN_TARGET ? this.mainScrollNode() : id;
    let bounds: number[] = this.cache.screenBounds;
    // The content's positions are read before the last check, so nothing is awaited between it and the swipe.
    let content: AccessibilityElement;
    let before: number[][];
    if (targetId === SCREEN_TARGET) {
      content = await activeRoot(this.ctx);
      before = await positions(content);
      const changed = await this.sameApp();
      if (changed !== undefined) {
        return changed;
      }
    } else {
      const r = await this.resolve(targetId);
      if (!(r instanceof LiveTarget)) {
        return r as OutcomeNotFound;
      }
      content = (r as LiveTarget).el;
      before = await positions(content);
      const moved = await this.lastCheck(r as LiveTarget);
      if (moved !== undefined) {
        return moved;
      }
      bounds = (r as LiveTarget).bounds;
    }
    if (!hasArea(bounds)) {
      return failed('nothing to scroll: no bounds');
    }
    const pts = swipeFor(bounds, direction);
    swipeGesture(this.ctx, pts[0], pts[1], SWIPE_MS);
    await sleep(SWIPE_MS);
    if (!moved(await settledPositions(content), before, MOVE_MIN_PX)) {
      return failed(`nothing moved: the content cannot scroll further ${direction}`);
    }
    return ok();
  }

  private async global(kind: string): Promise<ActionOutcome> {
    await globalAction(this.ctx, kind);
    return ok();
  }
}

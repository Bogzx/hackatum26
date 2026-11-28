import { Component, Driver, ON, UiWindow } from '@kit.TestKit';
import { inputMethod } from '@kit.IMEKit';
import { pasteboard } from '@kit.BasicServicesKit';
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
import { swipeFor } from '../../../main/ets/agent/A11yActionPerformer';
import { centreOf, hasArea } from '../../../main/ets/agent/A11yRead';
import { LayoutRead, LayoutResult } from './LayoutScreen';
import { UiTestScreenReader } from './UiTestScreenReader';

// ActionPerformer over UiTest, beside UiTestScreenReader. As the accessibility performer: a target is a node id of
// the last published screen, found again in a fresh read just before acting (by its accessibilityId); if the app in
// front changed or the node is gone, nothing is touched (a touch at stale coordinates would hit whatever is there
// now). A value is typed only into the field the sink policy judged.

const SWIPE_MS = 400;
// A swipe below UiTest's minimum speed is clamped by UiTest itself; this keeps the gesture about SWIPE_MS long.
const MIN_SWIPE_SPEED = 200;
// Time for the app to react before the next observe (navigation, animations, onChange).
const SETTLE_MS = 500;
// The keyboard's window stays listed for a few seconds after Back while it slides away.
const KEYBOARD_POLLS = 10;
const KEYBOARD_POLL_MS = 300;
// After a scroll the content is read again until two reads agree (a fling, a bounce at the end), at most this often.
const SCROLL_READS = 3;
// Elements whose positions tell whether a scroll moved the content.
const MOVE_LIMIT = 150;
// A list settles up to a pixel away from where it was after bouncing at its end; a real scroll moves it much more.
const MOVE_MIN_PX = 8;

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

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function errorText(e: Object): string {
  return e instanceof Error ? e.message : JSON.stringify(e);
}

// A node of the planned screen as it is in the live read.
// Runs `type` and clears the system clipboard if it changed meanwhile, also when `type` throws. UiTest pastes what
// it cannot type as keys (several lines, umlauts) even outside the paste mode; the clipboard then holds UiTest's copy
// of the value, whatever was there before.
export async function withoutPasteLeft(type: () => Promise<void>): Promise<void> {
  const board = pasteboard.getSystemPasteboard();
  const changes = board.getChangeCount();
  try {
    await type();
  } finally {
    if (board.getChangeCount() !== changes) {
      board.clearDataSync();
    }
  }
}

export class LiveTarget {
  kind: 'found' = 'found';
  node: RawNode; // as planned
  live: RawNode; // as it is now (bounds move with the keyboard or a scroll)

  constructor(node: RawNode, live: RawNode) {
    this.node = node;
    this.live = live;
  }
}

export type Retarget = LiveTarget | OutcomeNotFound;

// The planned node `id` in the live read: same app in front, same component (accessibilityId), still visible.
export function findAgain(planned: LayoutRead, live: LayoutRead, id: number): Retarget {
  if (id < 0 || id >= planned.screen.nodes.length) {
    return notFound(`no node ${id} on the last screen`);
  }
  if (live.screen.app !== planned.screen.app) {
    return notFound(`the screen changed: ${live.screen.app} is in front, not ${planned.screen.app}`);
  }
  const key = planned.keys[id];
  const at = key === '' ? -1 : live.keys.indexOf(key);
  if (at < 0) {
    return notFound(`node ${id} is no longer on the screen`);
  }
  return new LiveTarget(planned.screen.nodes[id], live.screen.nodes[at]);
}

// The live node is still the text field the sink policy judged: same role and hint, still editable. An app can
// reuse a component for another field (an IBAN field becomes a message box).
export function sameField(t: LiveTarget): boolean {
  return t.live.flags.indexOf('editable') >= 0 && t.live.role === t.node.role && t.live.hint === t.node.hint;
}

// Bounds of the first nodes of the live subtree under `id` (breadth-first ids: a child comes after its parent).
function subtreeBounds(read: LayoutRead, id: number): number[][] {
  const inside = new Set<number>([id]);
  const out: number[][] = [];
  for (const n of read.screen.nodes) {
    if (out.length >= MOVE_LIMIT) {
      break;
    }
    if (n.id === id || inside.has(n.parent)) {
      inside.add(n.id);
      out.push(n.bounds);
    }
  }
  return out;
}

function moved(a: number[][], b: number[][]): boolean {
  if (a.length !== b.length) {
    return true;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i].length !== b[i].length) {
      return true;
    }
    for (let j = 0; j < a[i].length; j++) {
      if (Math.abs(a[i][j] - b[i][j]) > MOVE_MIN_PX) {
        return true;
      }
    }
  }
  return false;
}

// The largest scrollable, non-editable node (the main content), else the window's root.
function mainScrollNode(nodes: RawNode[]): number {
  let best = 0;
  let bestArea = 0;
  for (const n of nodes) {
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

export class UiTestActionPerformer implements ActionPerformer {
  private driver: Driver;
  private reader: UiTestScreenReader;

  constructor(driver: Driver, reader: UiTestScreenReader) {
    this.driver = driver;
    this.reader = reader;
  }

  async perform(action: DeviceAction): Promise<ActionOutcome> {
    try {
      const planned = this.reader.lastRead();
      if (planned === undefined) {
        return notFound('no screen was observed');
      }
      let outcome: ActionOutcome;
      if (action.type === 'back') {
        await this.driver.pressBack();
        outcome = ok();
      } else if (action.type === 'home') {
        await this.driver.pressHome();
        outcome = ok();
      } else {
        // Targets are found and touched with the keyboard down, so a node under it gets the touch, not a key.
        const live = await this.liveWithoutKeyboard(planned.screen.app);
        if (!(live instanceof LayoutRead)) {
          return live as ActionOutcome;
        }
        outcome = await this.act(action, planned, live as LayoutRead);
      }
      if (outcome.kind === 'ok') {
        await sleep(SETTLE_MS);
      }
      return outcome;
    } catch (e) {
      return failed(errorText(e as Object));
    }
  }

  private async act(action: DeviceAction, planned: LayoutRead, live: LayoutRead): Promise<ActionOutcome> {
    switch (action.type) {
      case 'tap':
        return this.press(planned, live, (action as TapAction).target, false);
      case 'long_press':
        return this.press(planned, live, (action as LongPressAction).target, true);
      case 'set_text': {
        const a = action as SetTextAction;
        return this.setText(planned, live, a.target, a.value);
      }
      case 'scroll': {
        const a = action as ScrollAction;
        return this.scroll(planned, live, a.target, a.direction);
      }
      default:
        return failed('unsupported action');
    }
  }

  private async live(): Promise<LayoutRead | OutcomeNotFound> {
    const r: LayoutResult = await this.reader.readNow();
    if (!(r instanceof LayoutRead)) {
      return notFound('the screen cannot be read: ' + r.message);
    }
    return r as LayoutRead;
  }

  // A fresh read with the keyboard down. One read: on the Mate a read takes 1.5-4 s, so the keyboard is watched
  // through its window alone.
  private async liveWithoutKeyboard(app: string): Promise<LayoutRead | ActionOutcome> {
    const closed = await this.closeKeyboard(app);
    if (closed.kind !== 'ok') {
      return closed;
    }
    return this.live();
  }

  // Back hides the keyboard without navigating; it is sent only while the keyboard is shown and `app` is in front,
  // and the wait lasts until the keyboard's window is gone.
  private async closeKeyboard(app: string): Promise<OutcomeOk | OutcomeFailed> {
    if (!(await this.keyboardShown()) || (await this.lastCheck(app)) !== undefined) {
      return ok();
    }
    await this.driver.pressBack();
    for (let i = 0; i < KEYBOARD_POLLS; i++) {
      await sleep(KEYBOARD_POLL_MS);
      if (!(await this.keyboardShown())) {
        return ok();
      }
    }
    return failed('the soft keyboard covers the app and did not close');
  }

  // The input method's window is listed: one window lookup, not a read of the screen.
  private async keyboardShown(): Promise<boolean> {
    let ime = '';
    try {
      ime = inputMethod.getCurrentInputMethod().name;
    } catch (e) {
      return false;
    }
    const k: UiWindow = await this.driver.findWindow({ bundleName: ime });
    return k !== null && k !== undefined;
  }

  // The last check before a touch or a typed value: the planned app is still the one in front.
  private async lastCheck(app: string): Promise<OutcomeNotFound | undefined> {
    const w: UiWindow = await this.driver.findWindow({ active: true });
    const front = w === null || w === undefined ? '' : await w.getBundleName();
    return front === app ? undefined : notFound(`the screen changed: ${front} is in front, not ${app}`);
  }

  // The live component of an input node: the one of its role with exactly its bounds (the active window is checked
  // before typing; ON.inWindow finds nothing on the Mate).
  private async componentAt(node: RawNode): Promise<Component | undefined> {
    const all: Component[] | null = await this.driver.findComponents(ON.type(node.role));
    for (const c of all ?? []) {
      const b = await c.getBounds();
      if (b.left === node.bounds[0] && b.top === node.bounds[1] && b.right === node.bounds[2] &&
        b.bottom === node.bounds[3]) {
        return c;
      }
    }
    return undefined;
  }

  private async press(planned: LayoutRead, live: LayoutRead, id: number, long: boolean): Promise<ActionOutcome> {
    const r = findAgain(planned, live, id);
    if (!(r instanceof LiveTarget)) {
      return r as OutcomeNotFound;
    }
    const t = r as LiveTarget;
    if (!hasArea(t.live.bounds)) {
      return failed(`node ${id} has no area to touch`);
    }
    const changed = await this.lastCheck(planned.screen.app);
    if (changed !== undefined) {
      return changed;
    }
    const c = centreOf(t.live.bounds);
    if (long) {
      await this.driver.longClick(c[0], c[1]);
    } else {
      await this.driver.click(c[0], c[1]);
    }
    return ok();
  }

  private async setText(planned: LayoutRead, live: LayoutRead, id: number, value: string): Promise<ActionOutcome> {
    const r = findAgain(planned, live, id);
    if (!(r instanceof LiveTarget)) {
      return r as OutcomeNotFound;
    }
    const t = r as LiveTarget;
    if (t.node.flags.indexOf('editable') < 0) {
      return failed(`node ${id} is not editable`);
    }
    if (!sameField(t)) {
      return notFound(`node ${id} is no longer the field that was read`);
    }
    if (!hasArea(t.live.bounds)) {
      return failed(`node ${id} has no area to type into`);
    }
    const changed = await this.lastCheck(planned.screen.app);
    if (changed !== undefined) {
      return changed;
    }
    const field = await this.componentAt(t.live);
    if (field === undefined) {
      return notFound(`node ${id} is no longer on the screen`);
    }
    // Typed key by key into the field, replacing its text. Never the paste mode: it puts the value on the
    // clipboard, where the keyboard offers it in every other app.
    await withoutPasteLeft(() => field.inputText(value, { paste: false, addition: false }));
    // Typing brings the keyboard up over the lower part of the app, where it hides what the planner needs next (a
    // form's Review button). The accessibility performer types without it; here it is closed after typing. The next
    // observe reads the screen, so the performer does not.
    return this.closeKeyboard(planned.screen.app);
  }

  private async scroll(planned: LayoutRead, before: LayoutRead, id: number, direction: Direction):
    Promise<ActionOutcome> {
    const targetId = id === SCREEN_TARGET ? mainScrollNode(planned.screen.nodes) : id;
    const target = findAgain(planned, before, targetId);
    if (!(target instanceof LiveTarget)) {
      return target as OutcomeNotFound;
    }
    const b = (target as LiveTarget).live.bounds;
    if (!hasArea(b)) {
      return failed('nothing to scroll: no bounds');
    }
    const from = subtreeBounds(before, (target as LiveTarget).live.id);
    const changed = await this.lastCheck(planned.screen.app);
    if (changed !== undefined) {
      return changed;
    }
    const pts = swipeFor(b, direction);
    const dist = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    const speed = Math.max(MIN_SWIPE_SPEED, Math.round(dist * 1000 / SWIPE_MS));
    await this.driver.swipe(pts[0][0], pts[0][1], pts[1][0], pts[1][1], speed);
    let last = from;
    let any = false;
    for (let i = 0; i < SCROLL_READS; i++) {
      const after = await this.live();
      if (!(after instanceof LayoutRead)) {
        return after as OutcomeNotFound;
      }
      const again = findAgain(planned, after as LayoutRead, targetId);
      if (!(again instanceof LiveTarget)) {
        // The content was replaced (a list that navigates): it moved.
        return ok();
      }
      const now = subtreeBounds(after as LayoutRead, (again as LiveTarget).live.id);
      const settled = !moved(now, last);
      any = moved(now, from);
      last = now;
      if (settled) {
        break;
      }
    }
    if (!any) {
      return failed(`nothing moved: the content cannot scroll further ${direction}`);
    }
    return ok();
  }
}

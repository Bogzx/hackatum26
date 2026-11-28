import { AccessibilityElement, AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import {
  CommonWords, NO_PARENT, ObserveError, ObserveErrorCode, ObserveResult, RawNode, RawScreen, ScreenReader, withKeyHints
} from 'blindfold_core';
import {
  activeRoot, errorText, hasArea, readBool, readBounds, readChildren, readNumber, readString, sleep
} from './A11yRead';
import { ScreenCache } from './ScreenCache';

// Upper bound on nodes per screen: keeps a PlanRequest well under the gateway's 256 KB limit.
const MAX_NODES = 400;
const OBSERVE_TIMEOUT_MS = 4000;
// During a page transition the tree holds both pages, the outgoing one pushed partly past the window's side, and
// its bounds can stay unchanged for most of a second. The screen counts as settled once two reads this far apart
// are the same and no node sticks out sideways. A screen not settled after SETTLE_BUDGET_MS (live content, or a
// sideways-scrolling strip at rest) is published as last read, well inside the observe timeout. A window still
// drawing (right after open_app: one root with no area) is never settled, and one still empty after the budget is
// no window, so core reads again instead of sending an empty screen to the planner.
const SETTLE_GAP_MS = 100;
const SETTLE_BUDGET_MS = 1500;
export const OWN_WINDOW = "the agent's own window is in front";

class Pending {
  el: AccessibilityElement;
  parent: number;

  constructor(el: AccessibilityElement, parent: number) {
    this.el = el;
    this.parent = parent;
  }
}

// One read of the tree, not yet published.
class Snapshot {
  app: string;
  nodes: RawNode[];
  elements: Map<number, AccessibilityElement>;
  componentIds: Map<number, number>;

  constructor(app: string, nodes: RawNode[], elements: Map<number, AccessibilityElement>,
    componentIds: Map<number, number>) {
    this.app = app;
    this.nodes = nodes;
    this.elements = elements;
    this.componentIds = componentIds;
  }

  // Some node has an area: the window has drawn its content.
  drawn(): boolean {
    return this.nodes.some((n: RawNode) => hasArea(n.bounds));
  }

  same(other: Snapshot): boolean {
    return this.app === other.app && JSON.stringify(this.nodes) === JSON.stringify(other.nodes);
  }

  // A node that sticks out past the window's left or right edge: a page sliding in or out. Pages move sideways;
  // content that only overflows at the bottom is a scrollable list at rest.
  sideways(): boolean {
    if (this.nodes.length === 0 || this.nodes[0].bounds.length !== 4) {
      return false;
    }
    const w = this.nodes[0].bounds;
    for (const n of this.nodes) {
      const b = n.bounds;
      const hasArea = b.length === 4 && b[2] > b[0] && b[3] > b[1];
      if (hasArea && ((b[0] < w[0] && b[2] > w[0]) || (b[0] < w[2] && b[2] > w[2]))) {
        return true;
      }
    }
    return false;
  }
}

type ReadResult = Snapshot | ObserveError;

// The developer keys of the controls that may be icon-only (clickable, no text or hint of their own), for core's
// withKeyHints. Read once per observation, from the screen that is published.
async function iconKeys(s: Snapshot): Promise<Map<number, string>> {
  const ids = s.nodes.filter((n: RawNode) => n.text === '' && n.hint === '' && n.flags.indexOf('clickable') >= 0 &&
    s.elements.has(n.id)).map((n: RawNode) => n.id);
  const values = await Promise.all<string>(ids.map((id: number) =>
    readString((s.elements.get(id) as AccessibilityElement).attributeValue('inspectorKey'))));
  const keys = new Map<number, string>();
  for (let i = 0; i < ids.length; i++) {
    keys.set(ids[i], values[i]);
  }
  return keys;
}

function observeError(code: ObserveErrorCode, message: string): ObserveError {
  const e: ObserveError = { kind: 'error', code: code, message: message };
  return e;
}

// ScreenReader over the accessibility tree of the active window. Reads every visible node breadth-first and
// numbers them in that order; the live elements go into the ScreenCache for the ActionPerformer.
export class A11yScreenReader implements ScreenReader {
  private ctx: AccessibilityExtensionContext;
  private cache: ScreenCache;
  private ownBundle: string;
  private words: CommonWords;

  constructor(ctx: AccessibilityExtensionContext, cache: ScreenCache, ownBundle: string, words: CommonWords) {
    this.ctx = ctx;
    this.cache = cache;
    this.ownBundle = ownBundle;
    this.words = words;
  }

  async observe(): Promise<ObserveResult> {
    const generation = this.cache.begin();
    let timer = -1;
    const timeout = new Promise<ObserveResult>((resolve) => {
      timer = setTimeout(() => {
        // The read keeps running after this; abandoning its generation stops it from publishing later.
        this.cache.abandon(generation);
        resolve(observeError('timeout', `no screen after ${OBSERVE_TIMEOUT_MS} ms`));
      }, OBSERVE_TIMEOUT_MS);
    });
    const result = await Promise.race([this.read(generation), timeout]);
    clearTimeout(timer);
    return result;
  }

  // Reads until the screen is settled (or SETTLE_BUDGET_MS has passed), then publishes the last read.
  private async read(generation: number): Promise<ObserveResult> {
    const until = Date.now() + SETTLE_BUDGET_MS;
    let last: Snapshot | undefined = undefined;
    for (let i = 0; i === 0 || Date.now() < until; i++) {
      if (i > 0) {
        await sleep(SETTLE_GAP_MS);
      }
      const r = await this.readOnce();
      if (!this.cache.isNewest(generation)) {
        return observeError('timeout', 'a newer observation replaced this one');
      }
      if (!(r instanceof Snapshot)) {
        return r as ObserveError;
      }
      const now = r as Snapshot;
      const settled = last !== undefined && now.same(last as Snapshot) && !now.sideways() && now.drawn();
      last = now;
      if (settled) {
        break;
      }
    }
    const s = last as Snapshot;
    if (!s.drawn()) {
      return observeError('no_window', `${s.app} has drawn nothing yet`);
    }
    const nodes = withKeyHints(s.nodes, await iconKeys(s), this.words);
    const screenBounds = nodes.length > 0 ? nodes[0].bounds : [];
    if (!this.cache.publish(generation, s.app, nodes, s.elements, s.componentIds, screenBounds)) {
      return observeError('timeout', 'a newer observation replaced this one');
    }
    const screen: RawScreen = { kind: 'ok', app: s.app, nodes: nodes };
    return screen;
  }

  private async readOnce(): Promise<ReadResult> {
    let root: AccessibilityElement;
    try {
      root = await activeRoot(this.ctx);
    } catch (e) {
      return observeError('no_window', errorText(e as Object));
    }
    try {
      const app = await readString(root.attributeValue('bundleName'));
      if (app === this.ownBundle) {
        // The agent never reads or acts on its own window: it holds the Blindfold switch and the step log.
        return observeError('no_window', OWN_WINDOW);
      }
      const nodes: RawNode[] = [];
      const elements = new Map<number, AccessibilityElement>();
      const componentIds = new Map<number, number>();
      const queue: Pending[] = [new Pending(root, NO_PARENT)];
      let head = 0;
      while (head < queue.length && nodes.length < MAX_NODES) {
        const item = queue[head];
        head++;
        const node = await this.describe(item.el, nodes.length, item.parent);
        if (node === undefined) {
          continue;
        }
        nodes.push(node);
        elements.set(node.id, item.el);
        componentIds.set(node.id, await readNumber(item.el.attributeValue('componentId')));
        for (const c of await readChildren(item.el)) {
          queue.push(new Pending(c, node.id));
        }
      }
      return new Snapshot(app, nodes, elements, componentIds);
    } catch (e) {
      return observeError('failed', errorText(e as Object));
    }
  }

  // undefined for a node that is not visible (its subtree is skipped too).
  private async describe(el: AccessibilityElement, id: number, parent: number): Promise<RawNode | undefined> {
    const strings = await Promise.all<string>([
      readString(el.attributeValue('componentType')),
      readString(el.attributeValue('text')),
      readString(el.attributeValue('accessibilityText')),
      readString(el.attributeValue('hintText')),
    ]);
    const bools = await Promise.all<boolean>([
      readBool(el.attributeValue('isVisible')),
      readBool(el.attributeValue('clickable')),
      readBool(el.attributeValue('editable')),
      readBool(el.attributeValue('checkable')),
      readBool(el.attributeValue('checked')),
      readBool(el.attributeValue('scrollable')),
      readBool(el.attributeValue('isFocused')),
      readBool(el.attributeValue('selected')),
      readBool(el.attributeValue('isPassword')),
    ]);
    if (!bools[0] && parent !== NO_PARENT) {
      return undefined;
    }
    const names = ['clickable', 'editable', 'checkable', 'checked', 'scrollable', 'focused', 'selected', 'password'];
    const flags: string[] = [];
    for (let i = 0; i < names.length; i++) {
      if (bools[i + 1]) {
        flags.push(names[i]);
      }
    }
    // A text field's text is its value: an empty field sends '' and keeps its label in the hint, so the planner
    // can tell it from a filled one. Other nodes fall back to their accessibility text. A field's accessibility
    // text is its label only when it differs from the value: a web editor reports its content there too.
    const editable = bools[2];
    const labelFromA11y = editable && strings[3] === '' && strings[2] !== strings[1];
    const node: RawNode = {
      id: id,
      role: strings[0],
      text: strings[1] !== '' || editable ? strings[1] : strings[2],
      hint: labelFromA11y ? strings[2] : strings[3],
      bounds: await readBounds(el),
      flags: flags,
      parent: parent,
    };
    return node;
  }
}

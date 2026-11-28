import { AccessibilityElement, AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import { NO_PARENT, ObserveError, ObserveErrorCode, ObserveResult, RawNode, RawScreen, ScreenReader } from 'blindfold_core';
import { errorText, readBool, readBounds, readChildren, readString, sleep } from './A11yRead';
import { ScreenCache } from './ScreenCache';

// Upper bound on nodes per screen: keeps a PlanRequest well under the gateway's 256 KB limit.
const MAX_NODES = 400;
const OBSERVE_TIMEOUT_MS = 4000;
// A window that is still starting refuses the connection (9300000) for a few hundred ms.
const ROOT_ATTEMPTS = 4;
const ROOT_RETRY_MS = 300;

class Pending {
  el: AccessibilityElement;
  parent: number;

  constructor(el: AccessibilityElement, parent: number) {
    this.el = el;
    this.parent = parent;
  }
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

  constructor(ctx: AccessibilityExtensionContext, cache: ScreenCache) {
    this.ctx = ctx;
    this.cache = cache;
  }

  async observe(): Promise<ObserveResult> {
    let timer = -1;
    const timeout = new Promise<ObserveResult>((resolve) => {
      timer = setTimeout(() => resolve(observeError('timeout', `no screen after ${OBSERVE_TIMEOUT_MS} ms`)),
        OBSERVE_TIMEOUT_MS);
    });
    const result = await Promise.race([this.read(), timeout]);
    clearTimeout(timer);
    return result;
  }

  private async read(): Promise<ObserveResult> {
    let root: AccessibilityElement | undefined = undefined;
    let lastError = 'no active window';
    for (let i = 0; i < ROOT_ATTEMPTS && root === undefined; i++) {
      if (i > 0) {
        await sleep(ROOT_RETRY_MS);
      }
      try {
        root = await this.ctx.getWindowRootElement();
      } catch (e) {
        lastError = errorText(e as Object);
      }
    }
    if (root === undefined) {
      return observeError('no_window', lastError);
    }
    try {
      const app = await readString(root.attributeValue('bundleName'));
      const nodes: RawNode[] = [];
      const elements = new Map<number, AccessibilityElement>();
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
        for (const c of await readChildren(item.el)) {
          queue.push(new Pending(c, node.id));
        }
      }
      const screenBounds = nodes.length > 0 ? nodes[0].bounds : [];
      this.cache.replace(app, nodes, elements, screenBounds);
      const screen: RawScreen = { kind: 'ok', app: app, nodes: nodes };
      return screen;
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
    const node: RawNode = {
      id: id,
      role: strings[0],
      text: strings[1] !== '' ? strings[1] : strings[2],
      hint: strings[3],
      bounds: await readBounds(el),
      flags: flags,
      parent: parent,
    };
    return node;
  }
}

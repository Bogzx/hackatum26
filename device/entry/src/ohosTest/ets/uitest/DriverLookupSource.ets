import { Component, Driver, On, ON, UiWindow } from '@kit.TestKit';
import { inputMethod } from '@kit.IMEKit';
import { CommonWords, NO_PARENT, ObserveError, RawNode, RawScreen, withKeyHints } from 'blindfold_core';
import { isHidden, LayoutRead, LayoutResult, OWN_WINDOW } from './LayoutScreen';
import { ScreenProbe, ScreenSource } from './UiTestScreenReader';

// A ScreenSource for the Mate, where the test app cannot read a layout dump by any route. One Driver lookup per
// component type, then only the properties the planner needs: text and bounds for every node, hint and focus for
// fields. Each lookup is ~60-80 ms and each property ~45 ms there, one call at a time (phone-uitest-read.md), so
// the chat thread reads in about 1 s; reading every property of every node would take ~20 s.
// Controls are read too: switches, check boxes and radios (one lookup for every checkable component, with its type,
// state and developer key), sliders (value and key) and clickable images that have a developer key (a "+" icon).
// A slider is not flagged scrollable: on a screen without lists it would be the largest scrollable node, and a
// whole-screen scroll would swipe the slider instead of the page.
// What this source cannot see: containers (rows, lists), so no parents, no clickable rows and no scrollable lists;
// images without a key. Nodes are numbered in reading order under one root, the window. An icon-only button (no
// text: a "+", a check mark) and every control also get their developer key read, one call more, which core's
// withKeyHints turns into their hint.

// Text-bearing and input types. A tap on a row's text lands on the row.
const TEXT_TYPES: string[] = ['Text', 'Button'];
const INPUT_TYPES: string[] = ['TextInput', 'TextArea', 'SearchField'];

function failure(code: 'no_window' | 'failed', message: string): ObserveError {
  const e: ObserveError = { kind: 'error', code: code, message: message };
  return e;
}

function errorText(e: Object): string {
  return e instanceof Error ? e.message : JSON.stringify(e);
}

// One component as read: its type and the few properties read for it.
export class Found {
  role: string;
  text: string;
  hint: string;
  bounds: number[];
  focused: boolean;
  key: string; // the developer key, read only for a button without text and for controls ('' otherwise)
  checkable: boolean;
  checked: boolean;

  constructor(role: string, text: string, hint: string, bounds: number[], focused: boolean, key: string,
    checkable: boolean = false, checked: boolean = false) {
    this.role = role;
    this.text = text;
    this.hint = hint;
    this.bounds = bounds;
    this.focused = focused;
    this.key = key;
    this.checkable = checkable;
    this.checked = checked;
  }
}

// The probe's fingerprint: the front app and its window, the keyboard, how many components each lookup finds, and
// the text of every field in the window (a typed text changes no count).
function fingerprintOf(app: string, window: number[], keyboard: boolean, counts: number[], fields: string[]): string {
  return [app, window.join(','), keyboard ? 'kb' : '', counts.join(','), fields.join('\u0000')].join('|');
}

function inside(b: number[], w: number[]): boolean {
  return b.length === 4 && w.length === 4 && b[2] > b[0] && b[3] > b[1] && b[0] >= w[0] && b[1] >= w[1] &&
    b[2] <= w[2] && b[3] <= w[3];
}

// The screen from the components found: only those inside the app's window (the lookups also find the status
// bar's and the keyboard's), in reading order (top, then left), each a child of the window's root. A node's key is
// its type with its hint (fields: their text changes as they are typed into), its text or its developer key, and
// its rank among equal keys, so the performer finds the same node again in the next read.
export function lookupScreen(app: string, window: number[], found: Found[], keyboardShown: boolean,
  words: CommonWords): LayoutRead {
  const kept = found.filter((f: Found) => inside(f.bounds, window));
  kept.sort((a: Found, b: Found) => a.bounds[1] !== b.bounds[1] ? a.bounds[1] - b.bounds[1] :
    a.bounds[0] - b.bounds[0]);
  const root: RawNode = {
    id: 0, role: 'root', text: '', hint: '', bounds: window.slice(), flags: [], parent: NO_PARENT
  };
  const nodes: RawNode[] = [root];
  const keys: string[] = ['root'];
  const seen = new Map<string, number>();
  const devKeys = new Map<number, string>();
  for (const f of kept) {
    const editable = INPUT_TYPES.indexOf(f.role) >= 0;
    const flags: string[] = [];
    if (f.role === 'Button' || f.role === 'Image' || f.role === 'Slider' || f.checkable) {
      flags.push('clickable');
    }
    if (f.checkable) {
      flags.push('checkable');
      if (f.checked) {
        flags.push('checked');
      }
    }
    if (editable) {
      flags.push('editable');
      if (f.focused) {
        flags.push('focused');
      }
      if (isHidden(f.text)) {
        flags.push('password');
      }
    }
    const base = f.role + '|' + (editable ? f.hint : f.text !== '' ? f.text : f.key);
    const rank = seen.get(base) ?? 0;
    seen.set(base, rank + 1);
    keys.push(base + '#' + rank);
    const node: RawNode = {
      id: nodes.length, role: f.role, text: f.text, hint: f.hint, bounds: f.bounds, flags: flags, parent: 0
    };
    nodes.push(node);
    if (f.key !== '') {
      devKeys.set(node.id, f.key);
    }
  }
  const screen: RawScreen = { kind: 'ok', app: app, nodes: withKeyHints(nodes, devKeys, words) };
  return new LayoutRead(screen, keys, keyboardShown);
}

export class DriverLookupSource implements ScreenSource, ScreenProbe {
  private driver: Driver;
  private ownBundle: string;
  private words: CommonWords;

  // `words`: the agent's one CommonWords (the same the masker uses), for the icon buttons' key hints.
  constructor(driver: Driver, ownBundle: string, words: CommonWords) {
    this.driver = driver;
    this.ownBundle = ownBundle;
    this.words = words;
  }

  async read(): Promise<LayoutResult> {
    try {
      const w: UiWindow = await this.driver.findWindow({ active: true });
      if (w === null || w === undefined) {
        return failure('no_window', 'no active window');
      }
      const app = await w.getBundleName();
      if (app === this.ownBundle) {
        return failure('no_window', OWN_WINDOW);
      }
      const r = await w.getBounds();
      const window = [r.left, r.top, r.right, r.bottom];
      // Scoped to the app's window where UiTest supports it (the emulator); the Mate finds nothing with inWindow,
      // and its active window spans the whole screen, so there the status bar's texts are read too (clock, battery).
      const scoped = (await this.driver.findComponent(ON.inWindow(app))) !== null;
      const found: Found[] = [];
      const counts: number[] = [];
      const fields: string[] = [];
      for (const t of TEXT_TYPES.concat(INPUT_TYPES)) {
        const editable = INPUT_TYPES.indexOf(t) >= 0;
        const on = scoped ? ON.type(t).inWindow(app) : ON.type(t);
        const comps: Component[] | null = await this.driver.findComponents(on);
        counts.push((comps ?? []).length);
        for (const c of comps ?? []) {
          const b = await c.getBounds();
          const bounds = [b.left, b.top, b.right, b.bottom];
          if (!inside(bounds, window)) {
            continue;
          }
          const text = await c.getText();
          const hint = editable ? await c.getHint() : '';
          const focused = editable ? await c.isFocused() : false;
          const key = t === 'Button' && text === '' ? await c.getId() : '';
          found.push(new Found(t, text, hint, bounds, focused, key));
          if (editable) {
            fields.push(text);
          }
        }
      }
      await this.readControls(scoped, app, window, found, counts);
      const keyboard = await this.keyboardShown();
      const read = lookupScreen(app, window, found, keyboard, this.words);
      read.fingerprint = fingerprintOf(app, window, keyboard, counts, fields);
      return read;
    } catch (e) {
      return failure('failed', errorText(e as Object));
    }
  }

  // The same lookups as read(), without the per-component properties except the fields' bounds and text: about a
  // third of a read on the Mate. '' when it cannot tell (no window, our own window, a failed lookup).
  async fingerprint(): Promise<string> {
    try {
      const w: UiWindow = await this.driver.findWindow({ active: true });
      if (w === null || w === undefined) {
        return '';
      }
      const app = await w.getBundleName();
      if (app === this.ownBundle) {
        return '';
      }
      const r = await w.getBounds();
      const window = [r.left, r.top, r.right, r.bottom];
      const scoped = (await this.driver.findComponent(ON.inWindow(app))) !== null;
      const within = (on: On): On => scoped ? on.inWindow(app) : on;
      const counts: number[] = [];
      const fields: string[] = [];
      for (const t of TEXT_TYPES.concat(INPUT_TYPES)) {
        const comps: Component[] = (await this.driver.findComponents(within(ON.type(t)))) ?? [];
        counts.push(comps.length);
        if (INPUT_TYPES.indexOf(t) >= 0) {
          for (const c of comps) {
            if ((await this.boundsIn(c, window)).length === 4) {
              fields.push(await c.getText());
            }
          }
        }
      }
      counts.push(((await this.driver.findComponents(within(ON.checkable(true)))) ?? []).length);
      counts.push(((await this.driver.findComponents(within(ON.type('Slider')))) ?? []).length);
      counts.push(((await this.driver.findComponents(within(ON.type('Image').clickable(true)))) ?? []).length);
      return fingerprintOf(app, window, await this.keyboardShown(), counts, fields);
    } catch (e) {
      return '';
    }
  }

  // Switches, check boxes and radios (any checkable type), sliders, and clickable images that have a developer key.
  private async readControls(scoped: boolean, app: string, window: number[], found: Found[], counts: number[]):
    Promise<void> {
    const within = (on: On): On => scoped ? on.inWindow(app) : on;
    const checkables: Component[] = (await this.driver.findComponents(within(ON.checkable(true)))) ?? [];
    counts.push(checkables.length);
    for (const c of checkables) {
      const bounds = await this.boundsIn(c, window);
      if (bounds.length === 4) {
        found.push(new Found(await c.getType(), '', '', bounds, false, await c.getId(), true, await c.isChecked()));
      }
    }
    const sliders: Component[] = (await this.driver.findComponents(within(ON.type('Slider')))) ?? [];
    counts.push(sliders.length);
    for (const c of sliders) {
      const bounds = await this.boundsIn(c, window);
      if (bounds.length === 4) {
        found.push(new Found('Slider', await c.getText(), '', bounds, false, await c.getId()));
      }
    }
    const images: Component[] = (await this.driver.findComponents(within(ON.type('Image').clickable(true)))) ?? [];
    counts.push(images.length);
    for (const c of images) {
      const bounds = await this.boundsIn(c, window);
      const key = bounds.length === 4 ? await c.getId() : '';
      if (key !== '') {
        found.push(new Found('Image', '', '', bounds, false, key));
      }
    }
  }

  // The component's bounds when it is inside the window, else [].
  private async boundsIn(c: Component, window: number[]): Promise<number[]> {
    const b = await c.getBounds();
    const bounds = [b.left, b.top, b.right, b.bottom];
    return inside(bounds, window) ? bounds : [];
  }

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
}

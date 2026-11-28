import { Component, Driver, MatchPattern, On, ON, UiWindow } from '@kit.TestKit';
import { inputMethod } from '@kit.IMEKit';
import { CommonWords, NO_PARENT, ObserveError, RawNode, RawScreen, withKeyHints } from 'blindfold_core';
import { isHidden, LayoutRead, LayoutResult, OWN_WINDOW } from './LayoutScreen';
import { ScreenSource } from './UiTestScreenReader';

// A ScreenSource for the Mate, where the test app cannot read a layout dump by any route. One Driver lookup per
// component type, then only the properties the planner needs: text and bounds for every node, hint and focus for
// fields. Each lookup is ~60-80 ms and each property ~45 ms there, one call at a time (phone-uitest-read.md), so
// the chat thread reads in about 1 s; reading every property of every node would take ~20 s.
// Controls are read too: switches, check boxes and radios (one lookup for every checkable component, with its type,
// state and developer key), sliders (value and key) and clickable images that have a developer key (a "+" icon).
// A slider is not flagged scrollable: on a screen without lists it would be the largest scrollable node, and a
// whole-screen scroll would swipe the slider instead of the page.
// Date and time pickers are read with their value (the picker's text, "PM 8:00"); the Texts UiTest finds within one
// (one lookup per picker type, then each one's bounds) become its children: the item in the middle row of each
// column is the current one (flag selected: the phone offers it as no tap target), the others are clickable (a tap
// selects one; the value is taken only by the dialog's OK). A Text that only lies within a picker's bounds stays a
// plain node: on the Mate the form's End time behind Calendar's time dialog does.
// What this source cannot see: containers (rows, lists), so no parents, no clickable rows and no scrollable lists;
// images without a key. Nodes are numbered in reading order under one root, the window. An icon-only button (no
// text: a "+", a check mark) and every control also get their developer key read, one call more, which core's
// withKeyHints turns into their hint; an icon button without one takes the key of the component wrapped around it
// or of the one keyed component inside it.

// Text-bearing and input types. A tap on a row's text lands on the row.
const TEXT_TYPES: string[] = ['Text', 'Button'];
const INPUT_TYPES: string[] = ['TextInput', 'TextArea', 'SearchField'];
const PICKER_TYPES: string[] = ['DatePicker', 'TimePicker'];
// Dialogs and sheets, the topmost kind first: a dialog opens over a sheet (Calendar's time dialog over its form).
const OVERLAY_TYPES: string[] = ['Dialog', 'SheetWrapper'];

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
  item: boolean; // a Text within a date or time picker

  constructor(role: string, text: string, hint: string, bounds: number[], focused: boolean, key: string,
    checkable: boolean = false, checked: boolean = false, item: boolean = false) {
    this.role = role;
    this.text = text;
    this.hint = hint;
    this.bounds = bounds;
    this.focused = focused;
    this.key = key;
    this.checkable = checkable;
    this.checked = checked;
    this.item = item;
  }
}

// A keyed component the source read to name icon buttons: its developer key and bounds.
export class Wrapper {
  key: string;
  bounds: number[];

  constructor(key: string, bounds: number[]) {
    this.key = key;
    this.bounds = bounds;
  }
}

function sameBounds(a: number[], b: number[]): boolean {
  return a.length === 4 && b.length === 4 && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

// An icon button without a key of its own (no text, no key) takes the key of the component wrapped exactly around
// it: Calendar's cancel and save on the Mate carry their keys on a custom component (__Common__) with the button's
// bounds. A larger keyed component (a sidebar holding both) names neither.
export function withWrapperKeys(found: Found[], wrappers: Wrapper[]): Found[] {
  return found.map((f: Found) => {
    if (f.role !== 'Button' || f.text !== '' || f.key !== '') {
      return f;
    }
    const w = wrappers.find((x: Wrapper) => sameBounds(x.bounds, f.bounds));
    return w === undefined ? f : new Found(f.role, f.text, f.hint, f.bounds, f.focused, w.key, f.checkable, f.checked);
  });
}

// An icon button still without a key takes the key of the one keyed component inside it: Contacts' cancel and save
// and Messages' icons on the Mate carry their keys on the SymbolGlyph they show. With none or several inside, the
// button stays unnamed. `inner`: the keyed components within buttons, with their key or '' when it was not read.
export function withInnerKeys(found: Found[], inner: Wrapper[]): Found[] {
  return found.map((f: Found) => {
    if (f.role !== 'Button' || f.text !== '' || f.key !== '') {
      return f;
    }
    const within = inner.filter((x: Wrapper) => inside(x.bounds, f.bounds));
    return within.length !== 1 || within[0].key === '' ? f :
      new Found(f.role, f.text, f.hint, f.bounds, f.focused, within[0].key, f.checkable, f.checked);
  });
}

function inside(b: number[], w: number[]): boolean {
  return b.length === 4 && w.length === 4 && b[2] > b[0] && b[3] > b[1] && b[0] >= w[0] && b[1] >= w[1] &&
    b[2] <= w[2] && b[3] <= w[3];
}

function pickerOf(f: Found, pickers: Found[]): Found | undefined {
  return pickers.find((p: Found) => inside(f.bounds, p.bounds));
}

// The screen from the components found: only those inside the app's window (the lookups also find the status
// bar's and the keyboard's), in reading order (top, then left, the larger first), each a child of the window's
// root but a picker's items, which are children of their picker. The empty padding items and the buttons of the
// selection frame inside a picker are left out. A node's key is its type with its hint (fields: their text changes
// as they are typed into), its text or its developer key, and its rank among equal keys, so the performer finds the
// same node again in the next read.
export function lookupScreen(app: string, window: number[], found: Found[], keyboardShown: boolean,
  words: CommonWords): LayoutRead {
  const pickers = found.filter((f: Found) => PICKER_TYPES.indexOf(f.role) >= 0 && inside(f.bounds, window));
  const kept = found.filter((f: Found) => {
    if (!inside(f.bounds, window)) {
      return false;
    }
    if (f.item) {
      return f.text !== '' && pickerOf(f, pickers) !== undefined;
    }
    return f.role !== 'Button' || pickerOf(f, pickers) === undefined;
  });
  const area = (b: number[]): number => (b[2] - b[0]) * (b[3] - b[1]);
  kept.sort((a: Found, b: Found) => a.bounds[1] !== b.bounds[1] ? a.bounds[1] - b.bounds[1] :
    a.bounds[0] !== b.bounds[0] ? a.bounds[0] - b.bounds[0] : area(b.bounds) - area(a.bounds));
  const root: RawNode = {
    id: 0, role: 'root', text: '', hint: '', bounds: window.slice(), flags: [], parent: NO_PARENT
  };
  const nodes: RawNode[] = [root];
  const keys: string[] = ['root'];
  const seen = new Map<string, number>();
  const devKeys = new Map<number, string>();
  const pickerIds = new Map<Found, number>();
  for (const f of kept) {
    const editable = INPUT_TYPES.indexOf(f.role) >= 0;
    const flags: string[] = [];
    const picker = f.item ? pickerOf(f, pickers) : undefined;
    if (picker !== undefined) {
      const middle = (picker.bounds[1] + picker.bounds[3]) / 2;
      flags.push(f.bounds[1] <= middle && middle < f.bounds[3] ? 'selected' : 'clickable');
    }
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
    const parent = picker === undefined ? 0 : pickerIds.get(picker) ?? 0;
    const node: RawNode = {
      id: nodes.length, role: f.role, text: f.text, hint: f.hint, bounds: f.bounds, flags: flags, parent: parent
    };
    nodes.push(node);
    if (PICKER_TYPES.indexOf(f.role) >= 0) {
      pickerIds.set(f, node.id);
    }
    if (f.key !== '') {
      devKeys.set(node.id, f.key);
    }
  }
  const screen: RawScreen = { kind: 'ok', app: app, nodes: withKeyHints(nodes, devKeys, words) };
  return new LayoutRead(screen, keys, keyboardShown);
}

export class DriverLookupSource implements ScreenSource {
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
      const inApp = (on: On): On => scoped ? on.inWindow(app) : on;
      // With a dialog or sheet open only what is inside it is read: the screen behind it takes no taps, and on the
      // Mate it holds most of the nodes (Contacts' list behind the new-contact sheet: 40-53). With two sheets open
      // (Calendar's location search over the event form) both are read: UiTest cannot look within one of several
      // components of a type (a relative matcher inside another's argument is refused, and isAfter counts the
      // anchor's own children as after it).
      let overlay = '';
      for (const t of OVERLAY_TYPES) {
        if ((await this.driver.findComponent(inApp(ON.type(t)))) !== null) {
          overlay = t;
          break;
        }
      }
      const scope = (on: On): On => overlay === '' ? inApp(on) : inApp(on).within(ON.type(overlay));
      const found: Found[] = [];
      for (const t of PICKER_TYPES) {
        for (const c of (await this.driver.findComponents(scope(ON.type(t)))) ?? []) {
          const bounds = await this.boundsIn(c, window);
          if (bounds.length === 4) {
            found.push(new Found(t, await c.getText(), '', bounds, false, ''));
          }
        }
      }
      const pickers = found.slice();
      for (const t of TEXT_TYPES.concat(INPUT_TYPES)) {
        const editable = INPUT_TYPES.indexOf(t) >= 0;
        const comps: Component[] | null = await this.driver.findComponents(scope(ON.type(t)));
        for (const c of comps ?? []) {
          const b = await c.getBounds();
          const bounds = [b.left, b.top, b.right, b.bottom];
          if (!inside(bounds, window)) {
            continue;
          }
          const text = await c.getText();
          const hint = editable ? await c.getHint() : '';
          const focused = editable ? await c.isFocused() : false;
          const framed = pickerOf(new Found(t, text, '', bounds, false, ''), pickers) !== undefined;
          const key = t === 'Button' && text === '' && !framed ? await c.getId() : '';
          found.push(new Found(t, text, hint, bounds, focused, key));
        }
      }
      await this.markPickerItems(scope, pickers, found);
      await this.readControls(scope, window, found);
      const wrapped = withWrapperKeys(found, await this.readWrappers(scope, found));
      const named = withInnerKeys(wrapped, await this.readInnerKeys(scope, wrapped));
      return lookupScreen(app, window, named, await this.keyboardShown(), this.words);
    } catch (e) {
      return failure('failed', errorText(e as Object));
    }
  }

  // The Texts found that are within a picker on screen (same bounds as one the lookup within the picker finds).
  private async markPickerItems(scope: (on: On) => On, pickers: Found[], found: Found[]): Promise<void> {
    for (const t of PICKER_TYPES) {
      if (!pickers.some((p: Found) => p.role === t)) {
        continue;
      }
      for (const c of (await this.driver.findComponents(scope(ON.type('Text').within(ON.type(t))))) ?? []) {
        const b = await c.getBounds();
        const bounds = [b.left, b.top, b.right, b.bottom];
        const f = found.find((x: Found) => x.role === 'Text' && !x.item && sameBounds(x.bounds, bounds));
        if (f !== undefined) {
          f.item = true;
        }
      }
    }
  }

  // Switches, check boxes and radios (any checkable type), sliders, and clickable images that have a developer key.
  private async readControls(scope: (on: On) => On, window: number[], found: Found[]): Promise<void> {
    for (const c of (await this.driver.findComponents(scope(ON.checkable(true)))) ?? []) {
      const bounds = await this.boundsIn(c, window);
      if (bounds.length === 4) {
        found.push(new Found(await c.getType(), '', '', bounds, false, await c.getId(), true, await c.isChecked()));
      }
    }
    for (const c of (await this.driver.findComponents(scope(ON.type('Slider')))) ?? []) {
      const bounds = await this.boundsIn(c, window);
      if (bounds.length === 4) {
        found.push(new Found('Slider', await c.getText(), '', bounds, false, await c.getId()));
      }
    }
    for (const c of (await this.driver.findComponents(scope(ON.type('Image').clickable(true)))) ?? []) {
      const bounds = await this.boundsIn(c, window);
      const key = bounds.length === 4 ? await c.getId() : '';
      if (key !== '') {
        found.push(new Found('Image', '', '', bounds, false, key));
      }
    }
  }

  // Only when an icon button without a key is on screen: the keyed custom components (__Common__), bounds first and
  // the key only for one with an icon button's exact bounds (Calendar's form has 6 keyed, 2 of them wrappers).
  private async readWrappers(scope: (on: On) => On, found: Found[]): Promise<Wrapper[]> {
    const bare = found.filter((f: Found) => f.role === 'Button' && f.text === '' && f.key === '');
    const out: Wrapper[] = [];
    if (bare.length === 0) {
      return out;
    }
    const on = scope(ON.type('__Common__').id('.+', MatchPattern.REG_EXP));
    for (const c of (await this.driver.findComponents(on)) ?? []) {
      const b = await c.getBounds();
      const bounds = [b.left, b.top, b.right, b.bottom];
      if (bare.some((f: Found) => sameBounds(f.bounds, bounds))) {
        out.push(new Wrapper(await c.getId(), bounds));
      }
    }
    return out;
  }

  // Only when an icon button is still without a key: the keyed components within buttons, bounds first and the key
  // only for one that is the only keyed component inside an unnamed icon button.
  private async readInnerKeys(scope: (on: On) => On, found: Found[]): Promise<Wrapper[]> {
    const bare = found.filter((f: Found) => f.role === 'Button' && f.text === '' && f.key === '');
    if (bare.length === 0) {
      return [];
    }
    const on = scope(ON.id('.+', MatchPattern.REG_EXP).within(ON.type('Button')));
    const comps: Component[] = (await this.driver.findComponents(on)) ?? [];
    const inner: Wrapper[] = [];
    for (const c of comps) {
      const b = await c.getBounds();
      inner.push(new Wrapper('', [b.left, b.top, b.right, b.bottom]));
    }
    for (const f of bare) {
      const within = inner.filter((x: Wrapper) => inside(x.bounds, f.bounds));
      if (within.length === 1) {
        within[0].key = await comps[inner.indexOf(within[0])].getId();
      }
    }
    return inner;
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

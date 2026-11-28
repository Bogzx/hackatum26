import { Component, Driver, MatchPattern, On, ON, UiWindow } from '@kit.TestKit';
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

// The probe's fingerprint: the front app and its window, the keyboard, how many components each lookup finds, and
// the values that change without a count changing: every picker's value (a turned wheel) and every field's text (a
// typed text), in the window.
function fingerprintOf(app: string, window: number[], keyboard: boolean, counts: number[], values: string[]): string {
  return [app, window.join(','), keyboard ? 'kb' : '', counts.join(','), values.join('\u0000')].join('|');
}

function inside(b: number[], w: number[]): boolean {
  return b.length === 4 && w.length === 4 && b[2] > b[0] && b[3] > b[1] && b[0] >= w[0] && b[1] >= w[1] &&
    b[2] <= w[2] && b[3] <= w[3];
}

// Where the lookups look: the app's window where UiTest supports it (the emulator; the Mate finds nothing with
// inWindow, and its active window spans the whole screen, so there the status bar's texts are read too), and with a
// dialog or sheet open only inside it: the screen behind it takes no taps, and on the Mate it holds most of the
// nodes (Contacts' list behind the new-contact sheet: 40-53). With two sheets open (Calendar's location search over
// the event form) both are read: UiTest cannot look within one of several components of a type (a relative matcher
// inside another's argument is refused, and isAfter counts the anchor's own children as after it).
class LookupScope {
  scoped: boolean;
  app: string;
  overlay: string; // the open overlay's type, '' for none

  constructor(scoped: boolean, app: string, overlay: string) {
    this.scoped = scoped;
    this.app = app;
    this.overlay = overlay;
  }

  on(on: On): On {
    const inApp = this.scoped ? on.inWindow(this.app) : on;
    return this.overlay === '' ? inApp : inApp.within(ON.type(this.overlay));
  }
}

// Custom components with a developer key: the wrappers that name icon buttons.
function keyedCommon(scope: LookupScope): On {
  return scope.on(ON.type('__Common__').id('.+', MatchPattern.REG_EXP));
}

// Components with a developer key within buttons: the glyphs that name icon buttons.
function keyedInButtons(scope: LookupScope): On {
  return scope.on(ON.id('.+', MatchPattern.REG_EXP).within(ON.type('Button')));
}

// The Texts within pickers of type `t`.
function pickerItems(scope: LookupScope, t: string): On {
  return scope.on(ON.type('Text').within(ON.type(t)));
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
      const scope = await this.scopeOf(app);
      const found: Found[] = [];
      const counts: number[] = [];
      const values: string[] = [scope.overlay];
      for (const t of PICKER_TYPES) {
        const comps: Component[] = (await this.driver.findComponents(scope.on(ON.type(t)))) ?? [];
        counts.push(comps.length);
        for (const c of comps) {
          const bounds = await this.boundsIn(c, window);
          if (bounds.length === 4) {
            const value = await c.getText();
            found.push(new Found(t, value, '', bounds, false, ''));
            values.push(value);
          }
        }
      }
      const pickers = found.slice();
      for (const t of TEXT_TYPES.concat(INPUT_TYPES)) {
        const editable = INPUT_TYPES.indexOf(t) >= 0;
        const comps: Component[] | null = await this.driver.findComponents(scope.on(ON.type(t)));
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
          const framed = pickerOf(new Found(t, text, '', bounds, false, ''), pickers) !== undefined;
          const key = t === 'Button' && text === '' && !framed ? await c.getId() : '';
          found.push(new Found(t, text, hint, bounds, focused, key));
          if (editable) {
            values.push(text);
          }
        }
      }
      await this.markPickerItems(scope, pickers, found, counts);
      await this.readControls(scope, window, found, counts);
      const wrapped = withWrapperKeys(found, await this.readWrappers(scope, found, counts));
      const named = withInnerKeys(wrapped, await this.readInnerKeys(scope, wrapped, counts));
      const keyboard = await this.keyboardShown();
      const read = lookupScreen(app, window, named, keyboard, this.words);
      read.fingerprint = fingerprintOf(app, window, keyboard, counts, values);
      return read;
    } catch (e) {
      return failure('failed', errorText(e as Object));
    }
  }

  // The Texts found that are within a picker on screen (same bounds as one the lookup within the picker finds).
  private async markPickerItems(scope: LookupScope, pickers: Found[], found: Found[], counts: number[]):
    Promise<void> {
    for (const t of PICKER_TYPES) {
      if (!pickers.some((p: Found) => p.role === t)) {
        continue;
      }
      const items: Component[] = (await this.driver.findComponents(pickerItems(scope, t))) ?? [];
      counts.push(items.length);
      for (const c of items) {
        const b = await c.getBounds();
        const bounds = [b.left, b.top, b.right, b.bottom];
        const f = found.find((x: Found) => x.role === 'Text' && !x.item && sameBounds(x.bounds, bounds));
        if (f !== undefined) {
          f.item = true;
        }
      }
    }
  }

  // The same lookups as read(), in the same order, without the per-component properties except the bounds and text
  // of pickers and fields: about a third of a read on the Mate. '' when it cannot tell (no window, our own window, a
  // failed lookup).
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
      const scope = await this.scopeOf(app);
      const within = (on: On): On => scope.on(on);
      const counts: number[] = [];
      const values: string[] = [scope.overlay];
      const shown: string[] = []; // the picker types with a picker in the window
      for (const t of PICKER_TYPES) {
        const comps: Component[] = (await this.driver.findComponents(within(ON.type(t)))) ?? [];
        counts.push(comps.length);
        for (const c of comps) {
          if ((await this.boundsIn(c, window)).length === 4) {
            values.push(await c.getText());
            shown.push(t);
          }
        }
      }
      for (const t of TEXT_TYPES.concat(INPUT_TYPES)) {
        const comps: Component[] = (await this.driver.findComponents(within(ON.type(t)))) ?? [];
        counts.push(comps.length);
        if (INPUT_TYPES.indexOf(t) >= 0) {
          for (const c of comps) {
            if ((await this.boundsIn(c, window)).length === 4) {
              values.push(await c.getText());
            }
          }
        }
      }
      for (const t of PICKER_TYPES) {
        if (shown.indexOf(t) >= 0) {
          counts.push(((await this.driver.findComponents(pickerItems(scope, t))) ?? []).length);
        }
      }
      counts.push(((await this.driver.findComponents(within(ON.checkable(true)))) ?? []).length);
      counts.push(((await this.driver.findComponents(within(ON.type('Slider')))) ?? []).length);
      counts.push(((await this.driver.findComponents(within(ON.type('Image').clickable(true)))) ?? []).length);
      counts.push(((await this.driver.findComponents(keyedCommon(scope))) ?? []).length);
      counts.push(((await this.driver.findComponents(keyedInButtons(scope))) ?? []).length);
      return fingerprintOf(app, window, await this.keyboardShown(), counts, values);
    } catch (e) {
      return '';
    }
  }

  // Switches, check boxes and radios (any checkable type), sliders, and clickable images that have a developer key.
  private async readControls(scope: LookupScope, window: number[], found: Found[], counts: number[]):
    Promise<void> {
    const within = (on: On): On => scope.on(on);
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

  // The keyed custom components (__Common__), counted for the probe; only when an icon button without a key is on
  // screen, their bounds, and the key only for one with an icon button's exact bounds (Calendar's form has 6 keyed,
  // 2 of them wrappers).
  private async readWrappers(scope: LookupScope, found: Found[], counts: number[]): Promise<Wrapper[]> {
    const keyed: Component[] = (await this.driver.findComponents(keyedCommon(scope))) ?? [];
    counts.push(keyed.length);
    const bare = found.filter((f: Found) => f.role === 'Button' && f.text === '' && f.key === '');
    const out: Wrapper[] = [];
    if (bare.length === 0) {
      return out;
    }
    for (const c of keyed) {
      const b = await c.getBounds();
      const bounds = [b.left, b.top, b.right, b.bottom];
      if (bare.some((f: Found) => sameBounds(f.bounds, bounds))) {
        out.push(new Wrapper(await c.getId(), bounds));
      }
    }
    return out;
  }

  // The keyed components within buttons, counted for the probe; their bounds only when an icon button is still
  // without a key, and the key only for one that is the only keyed component inside such a button.
  private async readInnerKeys(scope: LookupScope, found: Found[], counts: number[]): Promise<Wrapper[]> {
    const comps: Component[] = (await this.driver.findComponents(keyedInButtons(scope))) ?? [];
    counts.push(comps.length);
    const bare = found.filter((f: Found) => f.role === 'Button' && f.text === '' && f.key === '');
    if (bare.length === 0) {
      return [];
    }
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

  // The app's window where UiTest supports it, and the open dialog or sheet (see LookupScope).
  private async scopeOf(app: string): Promise<LookupScope> {
    const scoped = (await this.driver.findComponent(ON.inWindow(app))) !== null;
    const inApp = new LookupScope(scoped, app, '');
    for (const t of OVERLAY_TYPES) {
      if ((await this.driver.findComponent(inApp.on(ON.type(t)))) !== null) {
        return new LookupScope(scoped, app, t);
      }
    }
    return inApp;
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

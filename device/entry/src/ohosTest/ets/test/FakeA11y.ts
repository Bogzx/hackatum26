import { AccessibilityExtensionContext } from '@kit.AccessibilityKit';

// A stand-in for the accessibility service, for tests that must control when a read completes. Elements answer
// attribute reads with the values given; a gated element answers only once its gate is opened.

export class Gate {
  promise: Promise<void>;
  private release: () => void = () => {};

  constructor() {
    this.promise = new Promise<void>((resolve) => {
      this.release = resolve;
    });
  }

  open(): void {
    this.release();
  }
}

export class FakeElement {
  attrs: Record<string, Object>;
  children: FakeElement[];
  gate: Gate | undefined = undefined;
  // The values written to this element with setText, and every action performed on it.
  typed: string[] = [];
  actions: string[] = [];
  // Runs after each action performed on this element: what the system does in answer (Back closing the shade).
  onAction: ((name: string) => void) | undefined = undefined;

  constructor(attrs: Record<string, Object>, children: FakeElement[]) {
    this.attrs = attrs;
    this.children = children;
  }

  attributeValue(name: string): Promise<Object> {
    const v = name === 'children' ? this.children : this.attrs[name];
    return this.gate === undefined ? Promise.resolve(v) : this.gate.promise.then(() => v);
  }

  performAction(name: string, args?: Record<string, string>): Promise<void> {
    this.actions.push(name);
    if (name === 'setText' && args !== undefined) {
      this.typed.push(args['setText']);
      this.attrs['text'] = args['setText']; // a field that takes the text shows it
    }
    if (this.onAction !== undefined) {
      this.onAction(name);
    }
    return Promise.resolve();
  }
}

// A visible element with a rect; `extra` adds or overrides attributes.
export function element(componentId: number, type: string, extra: Record<string, Object>,
  children: FakeElement[]): FakeElement {
  const attrs: Record<string, Object> = {
    'componentId': componentId, 'componentType': type, 'isVisible': true, 'text': '', 'accessibilityText': '',
    'hintText': '', 'rect': { left: 0, top: componentId * 10, width: 720, height: 100 },
  };
  for (const k of Object.keys(extra)) {
    attrs[k] = extra[k];
  }
  return new FakeElement(attrs, children);
}

export class FakeContext {
  // The window in front.
  root: FakeElement;
  // When set, the next window lookup answers only once this gate is opened (and clears it).
  rootGate: Gate | undefined = undefined;
  // Windows that answer the next lookups, one each, before `root` does: an app's window while it is still drawing.
  next: FakeElement[] = [];
  // Windows listed by getWindows (each answers 'rootElement'), and the number of gestures injected.
  windows: FakeElement[] = [];
  gestures: number = 0;

  constructor(root: FakeElement) {
    this.root = root;
  }

  getWindowRootElement(): Promise<FakeElement> {
    const root = this.next.length > 0 ? this.next.shift() as FakeElement : this.root;
    const gate = this.rootGate;
    this.rootGate = undefined;
    return gate === undefined ? Promise.resolve(root) : gate.promise.then(() => root);
  }

  getWindows(): Promise<FakeElement[]> {
    return Promise.resolve(this.windows);
  }

  injectGestureSync(): void {
    this.gestures++;
  }
}

export function asContext(ctx: FakeContext): AccessibilityExtensionContext {
  return ctx as unknown as AccessibilityExtensionContext;
}


// Stands in for the launcher: launch(app) answers with the outcome set for that app ('ok' when none), once the
// gate set for that app (if any) is opened.
export class FakeLauncher {
  outcomes: Record<string, string> = {};
  gates: Record<string, Gate> = {};
  launched: string[] = [];

  launch(app: string): Promise<Object> {
    this.launched.push(app);
    const kind = this.outcomes[app] ?? 'ok';
    const outcome: Object = kind === 'ok' ? { kind: kind } : { kind: kind, message: 'fake launcher: ' + kind };
    const gate = this.gates[app];
    return gate === undefined ? Promise.resolve(outcome) : gate.promise.then(() => outcome);
  }

  // Bringing a running app back from the recent tasks answers like opening it.
  resume(app: string): Promise<Object> {
    return this.launch(app);
  }
}

// Cast to LauncherAppCatalog by the ArkTS caller (a .ts file cannot import the .ets class).
export function launcherObject(launcher: FakeLauncher): Object {
  return launcher;
}

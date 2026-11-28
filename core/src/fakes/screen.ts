// FakeScreenReader: a small state machine over screen snapshots. It is also the ActionPerformer and the
// FakeAppCatalog's target, so taps, types and app launches change what the next observe returns.

import { ActionPerformer, DeviceAction, ScreenReader } from '../ports';
import { ActionOutcome, ObserveError, ObserveErrorCode, ObserveResult, OutcomeFailed, OutcomeNotFound, OutcomeOk, RawNode, RawScreen } from '../result';

// `action` is tap, long_press, back, home or scroll; `target` is ignored for back and home.
export interface FakeTransition {
  from: string;
  action: string;
  target: number;
  to: string;
}

// A node that shows what was typed into a node of another screen, the way a review screen echoes its form.
export interface FakeEcho {
  state: string;
  node: number;
  from: string;
  source: number;
  render: (typed: string) => string; // gets '' when nothing was typed
}

export class FakeScreenReader implements ScreenReader, ActionPerformer {
  readonly performed: DeviceAction[] = [];
  private screens: Map<string, RawScreen>;
  private transitions: FakeTransition[];
  private echoes: FakeEcho[];
  private state: string;
  private failing: number = 0;
  private failCode: ObserveErrorCode = 'timeout';
  private typed: Map<string, string> = new Map<string, string>();

  constructor(screens: Map<string, RawScreen>, start: string, transitions: FakeTransition[], echoes: FakeEcho[] = []) {
    this.screens = screens;
    this.state = start;
    this.transitions = transitions;
    this.echoes = echoes;
  }

  current(): string {
    return this.state;
  }

  goTo(state: string): boolean {
    if (!this.screens.has(state)) {
      return false;
    }
    this.state = state;
    return true;
  }

  // The next n observe() calls fail with this code.
  failNextObserves(n: number, code: ObserveErrorCode): void {
    this.failing = n;
    this.failCode = code;
  }

  // What was typed into a node of a screen, or '' when nothing was.
  typedValue(state: string, node: number): string {
    return this.typed.get(state + '#' + node) ?? '';
  }

  async observe(): Promise<ObserveResult> {
    if (this.failing > 0) {
      this.failing--;
      const err: ObserveError = { kind: 'error', code: this.failCode, message: 'fake observe ' + this.failCode };
      return err;
    }
    const screen = this.screens.get(this.state);
    if (screen === undefined) {
      const err: ObserveError = { kind: 'error', code: 'no_window', message: 'no screen ' + this.state };
      return err;
    }
    const nodes: RawNode[] = [];
    for (const n of screen.nodes) {
      const typed = this.typed.get(this.state + '#' + n.id);
      const copy: RawNode = {
        id: n.id,
        role: n.role,
        text: typed !== undefined ? typed : this.echoed(n),
        hint: n.hint,
        bounds: n.bounds.slice(),
        flags: n.flags.slice(),
        parent: n.parent,
      };
      nodes.push(copy);
    }
    const out: RawScreen = { kind: 'ok', app: screen.app, nodes: nodes };
    return out;
  }

  async perform(action: DeviceAction): Promise<ActionOutcome> {
    this.performed.push(action);
    switch (action.type) {
      case 'set_text': {
        const node = this.node(action.target);
        if (node === undefined) {
          return notFound(action.target);
        }
        if (node.flags.indexOf('editable') < 0) {
          return failed('node ' + action.target + ' is not editable');
        }
        this.typed.set(this.state + '#' + action.target, action.value);
        return ok();
      }
      case 'back':
      case 'home':
        this.follow(action.type, -1);
        return ok();
      default: {
        if (action.target !== -1 && this.node(action.target) === undefined) {
          return notFound(action.target);
        }
        this.follow(action.type, action.target);
        return ok();
      }
    }
  }

  private echoed(n: RawNode): string {
    for (const e of this.echoes) {
      if (e.state === this.state && e.node === n.id) {
        return e.render(this.typedValue(e.from, e.source));
      }
    }
    return n.text;
  }

  private follow(action: string, target: number): void {
    for (const t of this.transitions) {
      if (t.from === this.state && t.action === action && (t.target === target || action === 'back' || action === 'home')) {
        this.state = t.to;
        return;
      }
    }
  }

  private node(id: number): RawNode | undefined {
    const screen = this.screens.get(this.state);
    if (screen === undefined) {
      return undefined;
    }
    for (const n of screen.nodes) {
      if (n.id === id) {
        return n;
      }
    }
    return undefined;
  }
}

function ok(): OutcomeOk {
  const r: OutcomeOk = { kind: 'ok' };
  return r;
}

function notFound(id: number): OutcomeNotFound {
  const r: OutcomeNotFound = { kind: 'not_found', message: 'no node ' + id };
  return r;
}

function failed(message: string): OutcomeFailed {
  const r: OutcomeFailed = { kind: 'failed', message: message };
  return r;
}

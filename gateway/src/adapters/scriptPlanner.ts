// Scripted planner (PLANNER=script SCRIPT_FILE=<jsonl>): a stand-in for the model in e2e runs. Line N
// (blank lines skipped) is the reply for step N:
//   {"thought": "open the chat", "action": {"type": "tap", "target": {"text": "Landlord"}}}
// `target` is a node id or a selector resolved against the current masked screen: `text` and `hint`
// match by substring (an exact text match wins, then an exact hint match), `role` and `flag` must be equal, and
// `parent` is the role of the node's parent (a picker's item: {"text": "29", "parent": "DatePicker"}). A tap or long press on a
// node that is not clickable goes to its nearest clickable ancestor (a label inside a row). Script files live with
// the tests that use them, never in product code. Every reply is labelled as scripted.
// A handle the device numbers at run time is not written literally: `"text": {"capture": "<regex>"}` types the
// first capture group of the first match in a node's text on this session's screens, newest screen first, then in
// the masked task (a value the user gave in the task, such as the phone number of a contact to add):
//   {"action": {"type": "type", "target": {"hint": "IBAN"}, "text": {"capture": "IBAN (<IBAN_[0-9]+>)"}}}
import type { PlanRequest, Screen, WireNode } from '../../../core/src/wire';
import type { PlanScript, ScriptReply } from '../ports';

export const SCRIPTED = 'Scripted planner, no model';

export interface Selector {
  text?: string;
  hint?: string;
  role?: string;
  flag?: string;
  parent?: string;
}

export interface ScriptLine {
  thought: string;
  action: Record<string, unknown>;
}

export type ScriptLoad = { kind: 'ok'; script: FileScript } | { kind: 'invalid'; message: string };

const SELECTOR_KEYS = ['text', 'hint', 'role', 'flag', 'parent'];

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function checkLine(value: unknown): string | ScriptLine {
  if (!isObject(value)) return 'must be a JSON object';
  for (const key of Object.keys(value)) {
    if (key !== 'thought' && key !== 'action') return `unknown field "${key}"`;
  }
  if (value.thought !== undefined && typeof value.thought !== 'string') return '"thought" must be a string';
  const action = value.action;
  if (!isObject(action) || typeof action.type !== 'string') return '"action" must be an object with a "type"';
  const text = action.text;
  if (isObject(text)) {
    if (Object.keys(text).join() !== 'capture' || typeof text.capture !== 'string') {
      return '"text" must be a string or {"capture": "<regex>"}';
    }
    let groups: number;
    try {
      groups = (new RegExp(`${text.capture}|`).exec('') ?? []).length - 1;
    } catch {
      return '"capture" is not a valid regular expression';
    }
    if (groups < 1) return '"capture" needs a group in parentheses: the part that is typed';
  }
  const target = action.target;
  if (isObject(target)) {
    const keys = Object.keys(target);
    if (keys.length === 0) return 'a target selector needs text, hint, role, flag or parent';
    for (const key of keys) {
      if (!SELECTOR_KEYS.includes(key) || typeof target[key] !== 'string') {
        return `target selector field "${key}" must be one of ${SELECTOR_KEYS.join(', ')} with a string value`;
      }
    }
  }
  return { thought: typeof value.thought === 'string' ? value.thought : '', action };
}

export function loadScript(text: string): ScriptLoad {
  const lines: ScriptLine[] = [];
  let number = 0;
  for (const raw of text.split('\n')) {
    number++;
    if (raw.trim() === '') continue;
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      return { kind: 'invalid', message: `script line ${number} is not valid JSON` };
    }
    const line = checkLine(value);
    if (typeof line === 'string') return { kind: 'invalid', message: `script line ${number}: ${line}` };
    lines.push(line);
  }
  if (lines.length === 0) return { kind: 'invalid', message: 'the script has no steps' };
  return { kind: 'ok', script: new FileScript(lines) };
}

function matches(node: WireNode, selector: Selector, nodes: WireNode[]): boolean {
  const has = (value: string, part: string | undefined): boolean =>
    part === undefined || value.toLowerCase().includes(part.toLowerCase());
  const parent = nodes.find((n) => n.id === node.parent);
  return (
    has(node.text, selector.text) &&
    has(node.hint, selector.hint) &&
    (selector.role === undefined || node.role.toLowerCase() === selector.role.toLowerCase()) &&
    (selector.flag === undefined || node.flags.includes(selector.flag)) &&
    (selector.parent === undefined || parent?.role.toLowerCase() === selector.parent.toLowerCase())
  );
}

export function resolveSelector(nodes: WireNode[], selector: Selector): WireNode | undefined {
  const candidates = nodes.filter((node) => matches(node, selector, nodes));
  const exactText = selector.text?.toLowerCase();
  const exactHint = selector.hint?.toLowerCase();
  return (
    candidates.find((node) => node.text.toLowerCase() === exactText) ??
    candidates.find((node) => node.hint.toLowerCase() === exactHint) ??
    candidates[0]
  );
}

/** Where a finger on `node` lands: the node itself if clickable, else its nearest clickable ancestor. */
function clickTarget(nodes: WireNode[], node: WireNode): WireNode {
  const seen = new Set<number>();
  for (let current: WireNode | undefined = node; current !== undefined; ) {
    if (current.flags.includes('clickable')) return current;
    seen.add(current.id);
    const parent: number = current.parent;
    current = seen.has(parent) ? undefined : nodes.find((n) => n.id === parent);
  }
  return node;
}

/**
 * The first capture group of the first match in a node's text, newest screen first, then in the task, then in the
 * owner details the phone offered, one `<handle> <label>` line each.
 */
function capture(screens: Screen[], task: string, details: string[], pattern: string): string | undefined {
  const regex = new RegExp(pattern);
  const texts = [...screens].reverse().flatMap((screen) => screen.nodes.map((node) => node.text));
  for (const text of [...texts, task, ...details]) {
    const match = regex.exec(text);
    if (match?.[1] !== undefined) return match[1];
  }
  return undefined;
}

export class FileScript implements PlanScript {
  /** The masked screens each session has sent, in order. */
  private readonly screens = new Map<string, Screen[]>();

  constructor(readonly lines: ScriptLine[]) {}

  reply(request: PlanRequest): ScriptReply {
    const seen = this.screens.get(request.sessionId) ?? [];
    seen.push(request.screen);
    this.screens.set(request.sessionId, seen);
    const line = this.lines[request.step - 1];
    if (line === undefined) {
      return this.content(`the script has no step ${request.step}`, {
        type: 'fail',
        reason: `script ended after ${this.lines.length} steps`,
      });
    }
    let action = line.action;
    if (isObject(action.text)) {
      const pattern = String(action.text.capture);
      const details = request.handles.filter((h) => h.label !== undefined).map((h) => `${h.handle} ${h.label}`);
      const text = capture(seen, request.task, details, pattern);
      if (text === undefined) {
        return {
          kind: 'no_match',
          message: `${SCRIPTED}: step ${request.step} capture ${JSON.stringify(pattern)} matches no text on this session's screens or in the task`,
        };
      }
      action = { ...action, text };
    }
    const target = action.target;
    if (!isObject(target)) return this.content(line.thought, action);
    const node = resolveSelector(request.screen.nodes, target as Selector);
    if (node === undefined) {
      return {
        kind: 'no_match',
        message: `${SCRIPTED}: step ${request.step} selector ${JSON.stringify(target)} matches no node on the screen`,
      };
    }
    const press = action.type === 'tap' || action.type === 'long_press';
    const resolved = press ? clickTarget(request.screen.nodes, node) : node;
    return this.content(line.thought, { ...action, target: resolved.id });
  }

  private content(thought: string, action: Record<string, unknown>): ScriptReply {
    const label = thought === '' ? SCRIPTED : `${SCRIPTED}: ${thought}`;
    return { kind: 'ok', content: JSON.stringify({ thought: label, action }) };
  }
}

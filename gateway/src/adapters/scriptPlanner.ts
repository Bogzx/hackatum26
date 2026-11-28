// Scripted planner (PLANNER=script SCRIPT_FILE=<jsonl>): a stand-in for the model in e2e runs. Line N
// (blank lines skipped) is the reply for step N:
//   {"thought": "open the chat", "action": {"type": "tap", "target": {"text": "Landlord"}}}
// `target` is a node id or a selector resolved against the current masked screen: `text` and `hint`
// match by substring (an exact text match wins), `role` and `flag` must be equal. Script files live with
// the tests that use them, never in product code. Every reply is labelled as scripted.
import type { PlanRequest, WireNode } from '../../../core/src/wire';
import type { PlanScript, ScriptReply } from '../ports';

export const SCRIPTED = 'Scripted planner, no model';

export interface Selector {
  text?: string;
  hint?: string;
  role?: string;
  flag?: string;
}

export interface ScriptLine {
  thought: string;
  action: Record<string, unknown>;
}

export type ScriptLoad = { kind: 'ok'; script: FileScript } | { kind: 'invalid'; message: string };

const SELECTOR_KEYS = ['text', 'hint', 'role', 'flag'];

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
  const target = action.target;
  if (isObject(target)) {
    const keys = Object.keys(target);
    if (keys.length === 0) return 'a target selector needs text, hint, role or flag';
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

function matches(node: WireNode, selector: Selector): boolean {
  const has = (value: string, part: string | undefined): boolean =>
    part === undefined || value.toLowerCase().includes(part.toLowerCase());
  return (
    has(node.text, selector.text) &&
    has(node.hint, selector.hint) &&
    (selector.role === undefined || node.role.toLowerCase() === selector.role.toLowerCase()) &&
    (selector.flag === undefined || node.flags.includes(selector.flag))
  );
}

export function resolveSelector(nodes: WireNode[], selector: Selector): WireNode | undefined {
  const candidates = nodes.filter((node) => matches(node, selector));
  const exact = selector.text?.toLowerCase();
  return candidates.find((node) => node.text.toLowerCase() === exact) ?? candidates[0];
}

export class FileScript implements PlanScript {
  constructor(readonly lines: ScriptLine[]) {}

  reply(request: PlanRequest): ScriptReply {
    const line = this.lines[request.step - 1];
    if (line === undefined) {
      return this.content(`the script has no step ${request.step}`, {
        type: 'fail',
        reason: `script ended after ${this.lines.length} steps`,
      });
    }
    const target = line.action.target;
    if (!isObject(target)) return this.content(line.thought, line.action);
    const node = resolveSelector(request.screen.nodes, target as Selector);
    if (node === undefined) {
      return {
        kind: 'no_match',
        message: `${SCRIPTED}: step ${request.step} selector ${JSON.stringify(target)} matches no node on the screen`,
      };
    }
    return this.content(line.thought, { ...line.action, target: node.id });
  }

  private content(thought: string, action: Record<string, unknown>): ScriptReply {
    const label = thought === '' ? SCRIPTED : `${SCRIPTED}: ${thought}`;
    return { kind: 'ok', content: JSON.stringify({ thought: label, action }) };
  }
}

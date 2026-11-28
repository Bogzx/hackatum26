// Host-only interim simulation. Gold labels are never an input to capture or matching.
import { WORDS_UI } from '../../../core/src/data/words_ui';
import { isInputNode, nearestLabel } from '../../../core/src/fieldkind';
import { controlLabels } from '../../../core/src/pii-encode';
import type { RawNode, RawScreen } from '../../../core/src/result';

export interface Capture { name: string; node: number; reason: string }
export interface NameMemory {
  capture(raw: RawScreen): Capture[];
  spans(text: string): [number, number][];
  names(): string[];
}
const ui = new Set(WORDS_UI.split(' '));
const letterName = /^\p{L}[\p{L}\p{M}]*(?:[ '\u2019-]\p{L}[\p{L}\p{M}]*)*$/u;
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Narrow person-name labels; generic kindOf also calls Device name/Model name a name field.
export function isPersonNameSlot(n: RawNode, raw: RawScreen): boolean {
  const label = isInputNode(n) ? n.hint || nearestLabel(n, raw) : nearestLabel(n, raw);
  return /^(name|full name|first name|last name|recipient|sender|payee|beneficiary|empfänger|absender|kontoinhaber|imię|nazwisko|odbiorca|nadawca)$/iu.test(label.trim().replace(/:$/, '').trim());
}

export class SimulatedNameMemory implements NameMemory {
  private remembered = new Map<string, string>();

  names(): string[] { return [...this.remembered.values()]; }

  capture(raw: RawScreen): Capture[] {
    const controls = controlLabels(raw);
    const captures: Capture[] = [];
    for (const n of raw.nodes) {
      if (controls.has(n.id)) continue;
      const value = n.text.trim();
      const strong = isPersonNameSlot(n, raw);
      if (!strong || !letterName.test(value)) continue;
      // Conservative guard: reject any component on the dedicated UI list, not the general common-word list.
      if (value.toLowerCase().split(/[ '\u2019-]+/u).some(w => ui.has(w))) continue;
      const key = value.toLowerCase();
      if (this.remembered.has(key)) continue;
      this.remembered.set(key, value);
      captures.push({ name: value, node: n.id, reason: 'explicit-name-slot' });
    }
    return captures;
  }

  spans(text: string): [number, number][] {
    const out: [number, number][] = [];
    for (const name of this.remembered.values()) {
      // Unicode boundaries and original UTF-16 indices; case folding must not shift offsets.
      const pattern = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])${escape(name)}(?![\\p{L}\\p{M}\\p{N}_])`, 'giu');
      for (const match of text.matchAll(pattern)) out.push([match.index, match.index + match[0].length]);
    }
    return out.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  }
}

// @ts-check
// Reading a recorded screen and a model reply for the panel. No DOM here, so the gateway's tests import it.

/**
 * A screen node as the phone sends it (core/src/wire.ts). Recorded bodies are untrusted, so every field is
 * checked before use.
 * @typedef {{ id?: unknown, parent?: unknown, role?: unknown, text?: unknown, hint?: unknown, bounds?: unknown, flags?: unknown }} WireNode
 */

/** @param {unknown} value */
function str(value) {
  return typeof value === 'string' ? value : '';
}

/** @param {WireNode} node @param {string} name */
export function hasFlag(node, name) {
  return Array.isArray(node.flags) && node.flags.includes(name);
}

/** @param {WireNode} node */
function topLeft(node) {
  const b = node.bounds;
  return Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) ? [b[1], b[0]] : [Infinity, Infinity];
}

/**
 * Texts of the nodes under `id`, in reading order: top to bottom, then left to right.
 * @param {WireNode[]} nodes
 * @param {unknown} id
 */
function textsUnder(nodes, id) {
  const found = [];
  const queue = [id];
  const seen = new Set(queue);
  while (queue.length > 0) {
    const parent = queue.shift();
    for (const child of nodes) {
      if (child.parent !== parent || seen.has(child.id)) continue;
      if (str(child.text)) found.push(child);
      seen.add(child.id);
      queue.push(child.id);
    }
  }
  const order = found.map((n) => ({ n, at: topLeft(n) }));
  order.sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]);
  return order.map((o) => str(o.n.text));
}

/**
 * What a person would call a node: its text, its hint, the first text read inside it (past a one-letter mark
 * such as an avatar's initial), or, for an icon with no text of its own (a home-screen app), the one label
 * its parent holds.
 * @param {WireNode[]} nodes
 * @param {WireNode} node
 */
export function nodeLabel(nodes, node) {
  if (str(node.text)) return str(node.text);
  if (str(node.hint)) return str(node.hint);
  const texts = textsUnder(nodes, node.id);
  const inside = texts.find((t) => [...t].length > 1) ?? texts[0];
  if (inside) return inside;
  const parent = nodes.find((n) => n.id === node.parent);
  if (parent) {
    const beside = [str(parent.text), ...textsUnder(nodes, parent.id)].filter(Boolean);
    if (beside.length === 1 && beside[0]) return beside[0];
  }
  return str(node.role);
}

/**
 * The words drawn in a node's box. An empty field reports its placeholder as its text too, so a field whose
 * text equals its hint is drawn as a placeholder, not as typed text.
 * @param {WireNode} node
 * @returns {{ kind: 'text' | 'hint', value: string } | { kind: 'none' }}
 */
export function shownText(node) {
  const text = str(node.text);
  const hint = str(node.hint);
  if (text && !(hasFlag(node, 'editable') && text === hint)) return { kind: 'text', value: text };
  if (hint) return { kind: 'hint', value: hint };
  return { kind: 'none' };
}

const NOTES_START = /^\s*notes\s*:\s*/i;
const LABEL = /^([A-Za-z][\w '-]{0,39}?)\s*=\s*/;
const NEXT_PAIR = /^\s*[,;]\s*(?=[A-Za-z][\w '-]{0,39}?\s*=)/;
// A value runs to the next "label=" after a comma or semicolon, or to the end of the sentence.
const VALUE_END = /[,;]\s*[A-Za-z][\w '-]{0,39}?\s*=|\.(?=\s|$)|[;\n]|\s\|\s/;

/**
 * Splits the planner's labelled notes ("notes: payee=<TEXT_8>, iban=<IBAN_1>. Open the bank.") from the rest
 * of its thought. A thought that doesn't start with notes in that form comes back whole.
 * @param {string} thought
 * @returns {{ kind: 'notes', notes: Array<{ label: string, value: string }>, rest: string } | { kind: 'plain', text: string }}
 */
export function splitNotes(thought) {
  const start = NOTES_START.exec(thought);
  if (!start) return { kind: 'plain', text: thought };
  let at = start[0].length;
  const notes = [];
  for (;;) {
    const label = LABEL.exec(thought.slice(at));
    if (!label) break;
    const tail = thought.slice(at + label[0].length);
    const end = VALUE_END.exec(tail)?.index ?? tail.length;
    const value = tail.slice(0, end).trim();
    if (!value) break;
    notes.push({ label: (label[1] ?? '').trim(), value });
    at += label[0].length + end;
    const next = NEXT_PAIR.exec(thought.slice(at));
    if (!next) break;
    at += next[0].length;
  }
  if (notes.length === 0) return { kind: 'plain', text: thought };
  return { kind: 'notes', notes, rest: thought.slice(at).replace(/^[\s.,;|]+/, '') };
}

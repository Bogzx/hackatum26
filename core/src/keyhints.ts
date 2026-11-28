// Names for icon-only controls from their developer keys. Runs on the device over the raw screen. Knows no app.

import { isInputNode } from './fieldkind';
import { CommonWords } from './masker';
import { RawNode } from './result';

// An icon-only control (clickable, not a field, no text or hint in it or under it: a "+" or a check mark drawn as a
// glyph) gets the common words of its developer key as its hint ("save_click_btn" -> "save"), so the planner and
// the step log can tell such controls apart. `keys` maps node ids to the keys the platform reports (ArkUI's
// inspector key). Only allow-list words pass, so a key adds nothing the masker would hide. Fields are left alone:
// a field's kind, and so the sink policy, comes from what the screen shows, never from a key.
export function withKeyHints(nodes: RawNode[], keys: Map<number, string>, words: CommonWords): RawNode[] {
  const byId = new Map<number, RawNode>();
  for (const n of nodes) {
    byId.set(n.id, n);
  }
  const texted = new Set<number>(); // nodes with a text or hint in them or under them
  for (const n of nodes) {
    if (n.text.trim().length === 0 && n.hint.trim().length === 0) {
      continue;
    }
    let cur: RawNode | undefined = n;
    for (let hops = 0; cur !== undefined && !texted.has(cur.id) && hops <= nodes.length; hops++) {
      texted.add(cur.id);
      cur = byId.get(cur.parent);
    }
  }
  const out: RawNode[] = [];
  for (const n of nodes) {
    const key = keys.get(n.id);
    const hint = key === undefined || texted.has(n.id) || n.flags.indexOf('clickable') < 0 || isInputNode(n) ?
      '' : keyWords(key, words);
    if (hint.length === 0) {
      out.push(n);
      continue;
    }
    const named: RawNode = {
      id: n.id, role: n.role, text: n.text, hint: hint, bounds: n.bounds, flags: n.flags, parent: n.parent,
    };
    out.push(named);
  }
  return out;
}

// Words that only say it is a control.
const KEY_NOISE: string[] = ['btn', 'button', 'click', 'id'];

// The common words of a developer key, lower case, each once: split at anything but a letter and where a
// lower-case letter meets a capital ("titleGuideClick_btn" -> "title guide"). Other words, single letters and
// KEY_NOISE are dropped.
export function keyWords(key: string, words: CommonWords): string {
  const out: string[] = [];
  let word = '';
  const flush = (): void => {
    const w = word.toLowerCase();
    if (w.length > 1 && words.has(w) && KEY_NOISE.indexOf(w) < 0 && out.indexOf(w) < 0) {
      out.push(w);
    }
    word = '';
  };
  for (let i = 0; i < key.length; i++) {
    const c = key.charAt(i);
    if (c.toLowerCase() === c.toUpperCase()) {
      flush();
      continue;
    }
    const prev = word.length > 0 ? word.charAt(word.length - 1) : '';
    if (prev !== '' && prev === prev.toLowerCase() && c !== c.toLowerCase()) {
      flush();
    }
    word += c;
  }
  flush();
  return out.join(' ');
}

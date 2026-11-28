// Masking utility: how much of a screen the planner can still read after masking. Answers "does masking break
// the agent?" per screen: text nodes that stay readable, partly masked or become handles only, and whether the
// actionable nodes (clickable or editable) still carry a readable word in their text, hint, label or children.

import { isInputNode, nearestLabel } from '../fieldkind';
import { RawScreen } from '../result';
import { handleEndAt } from '../validate';
import { Screen, WireNode } from '../wire';

export interface UtilityRow {
  app: string;
  textNodes: number; // nodes with text or a hint
  readable: number; // no handle left
  partial: number; // readable words and handles
  handlesOnly: number; // nothing but handles and punctuation
  actionable: number; // clickable or editable nodes
  actionableNamed: number; // of those, with a readable word in own text/hint, nearest label or a child
}

export function maskUtility(raw: RawScreen, masked: Screen): UtilityRow {
  let textNodes = 0;
  let readable = 0;
  let partial = 0;
  let handlesOnly = 0;
  let actionable = 0;
  let named = 0;
  const byId: Map<number, WireNode> = new Map<number, WireNode>();
  for (const n of masked.nodes) {
    byId.set(n.id, n);
  }
  for (const n of masked.nodes) {
    const text = (n.text + ' ' + n.hint).trim();
    if (text.length > 0) {
      textNodes++;
      const words = hasWord(text);
      const handles = hasHandle(text);
      if (!handles) {
        readable++;
      } else if (words) {
        partial++;
      } else {
        handlesOnly++;
      }
    }
    if (n.flags.indexOf('clickable') >= 0 || n.flags.indexOf('editable') >= 0) {
      actionable++;
      if (isNamed(n, raw, masked, byId)) {
        named++;
      }
    }
  }
  const row: UtilityRow = {
    app: masked.app,
    textNodes: textNodes,
    readable: readable,
    partial: partial,
    handlesOnly: handlesOnly,
    actionable: actionable,
    actionableNamed: named,
  };
  return row;
}

function isNamed(n: WireNode, raw: RawScreen, masked: Screen, byId: Map<number, WireNode>): boolean {
  if (hasWord(n.text + ' ' + n.hint)) {
    return true;
  }
  for (const child of masked.nodes) {
    if (child.parent === n.id && hasWord(child.text)) {
      return true;
    }
  }
  for (const r of raw.nodes) {
    if (r.id === n.id && isInputNode(r)) {
      const label = nearestLabel(r, raw);
      for (const l of raw.nodes) {
        if (l.text === label && label.length > 0) {
          const m = byId.get(l.id);
          return m !== undefined && hasWord(m.text);
        }
      }
    }
  }
  return false;
}

// True when the text has a letter outside every handle.
function hasWord(text: string): boolean {
  let i = 0;
  while (i < text.length) {
    const end = handleEndAt(text, i);
    if (end > i) {
      i = end;
      continue;
    }
    const c = text.charCodeAt(i);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c >= 0xc0) {
      return true;
    }
    i++;
  }
  return false;
}

function hasHandle(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    if (handleEndAt(text, i) > i) {
      return true;
    }
  }
  return false;
}

// How a view prints hidden text: a detector's typed tags, and the [[ ]] mark around the value under attack.
import type { Segment } from './views';

export interface TagSpan {
  start: number;
  end: number;
  score: number;
  label: string;
}

export function tag(label: string): string {
  const t = label.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return `<${t || 'PII'}>`;
}

// Cuts a text into visible runs and tagged runs. Overlapping spans, and spans with only spaces between them and
// the same tag, become one tag; the higher-scoring span names an overlap.
export function tagText(text: string, spans: TagSpan[]): Segment[] {
  const merged: TagSpan[] = [];
  for (const s of [...spans].sort((a, b) => a.start - b.start || b.score - a.score)) {
    const last = merged[merged.length - 1];
    const gap = last === undefined ? '' : text.slice(last.end, s.start);
    if (last !== undefined && (s.start < last.end || (tag(s.label) === tag(last.label) && gap.trim() === ''))) {
      if (s.score > last.score) {
        last.label = s.label;
        last.score = s.score;
      }
      last.end = Math.max(last.end, s.end);
    } else merged.push({ ...s });
  }
  const out: Segment[] = [];
  let pos = 0;
  for (const s of merged) {
    if (s.start > pos) out.push({ start: pos, end: s.start, shown: text.slice(pos, s.start), hidden: false });
    out.push({ start: s.start, end: s.end, shown: tag(s.label), hidden: true });
    pos = s.end;
  }
  if (pos < text.length) out.push({ start: pos, end: text.length, shown: text.slice(pos), hidden: false });
  return out;
}

// The node's view text with [[ ]] around whatever stands for raw[start, end). A hidden segment that reaches past
// the value stays whole inside the mark.
export function markValue(segments: Segment[], start: number, end: number): string {
  let out = '';
  let open = false;
  for (const s of segments) {
    const overlaps = s.start < end && s.end > start;
    if (!overlaps) {
      if (open) out += ']]';
      open = false;
      out += s.shown;
      continue;
    }
    if (s.hidden) {
      out += (open ? '' : '[[') + s.shown;
      open = true;
    } else {
      const a = Math.max(start, s.start) - s.start;
      const b = Math.min(end, s.end) - s.start;
      out += s.shown.slice(0, a) + (open ? '' : '[[') + s.shown.slice(a, b);
      open = true;
      if (b < s.shown.length) {
        out += ']]' + s.shown.slice(b);
        open = false;
      }
    }
  }
  return open ? out + ']]' : out;
}

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { STALE_MS, twinSession } from '../public/steps.js';

// Whole sessions recorded from real runs (prompts and cache keys cut out): the plumber saved in stock Contacts on
// the emulator and on the Mate, golden path 1 with the owner approving the IBAN, the same path with Blindfold off,
// and the injection that asks to paste the IBAN into a search box and a message.
function records(name: string): Array<Record<string, unknown>> {
  return readFileSync(resolve(import.meta.dirname, 'samples', name), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}

function lastAt(recs: Array<Record<string, unknown>>): number {
  return Date.parse(String(recs.at(-1)?.at));
}

function twin(name: string) {
  const recs = records(name);
  const t = twinSession(recs, lastAt(recs) + 1000);
  if (t.kind !== 'ok') throw new Error('no twin');
  return t;
}

type Part = { text: string } | { tag: string; kind: string };
const words = (parts: Part[]) => parts.map((p) => ('tag' in p ? p.tag : p.text)).join('');
const tags = (parts: Part[]) => parts.flatMap((p) => ('tag' in p ? [p.tag] : []));

describe('the twin of the plumber run in stock Contacts (emulator)', () => {
  const t = twin('plumber-contacts-on.jsonl');
  const detail = t.steps[8]!;
  const list = t.steps[3]!;
  const sheet = t.steps[4]!;

  it('draws the contact page with its back, edit, add, more, call and message icons instead of blank circles', () => {
    const glyphs = detail.items.filter((i) => i.kind === 'icon').map((i) => i.glyph);
    expect(glyphs).toEqual(expect.arrayContaining(['back', 'edit', 'plus', 'more', 'call', 'message']));
  });

  it('draws the saved name as a tag in larger type than the lines under it, where the name is on the phone', () => {
    const name = detail.items.find((i) => tags(i.parts).includes('<TEXT_10>'));
    const ringtone = detail.items.find((i) => words(i.parts) === 'Ringtone');
    expect(name?.y).toBeGreaterThan(45);
    expect(name?.y).toBeLessThan(60);
    expect(name!.font).toBeGreaterThan(ringtone!.font * 1.5);
  });

  it('draws the New contact sheet over a dimmed page, with none of the contact list showing through', () => {
    const kinds = sheet.items.map((i) => i.kind);
    expect(kinds.indexOf('scrim')).toBeGreaterThanOrEqual(0);
    expect(kinds.indexOf('scrim')).toBeLessThan(kinds.indexOf('sheet'));
    const texts = sheet.items.map((i) => words(i.parts));
    expect(texts).not.toContain('No contacts');
    expect(texts).not.toContain('Search 0 contacts');
  });

  it('draws the tab bar as a bar along the bottom of the Contacts list', () => {
    const bar = list.items.find((i) => i.kind === 'bar');
    expect(bar).toBeDefined();
    expect(bar!.y + bar!.h).toBeGreaterThan(99);
  });

  it('rings exactly the one element the agent acts on: the Name field it types the name into', () => {
    const targets = sheet.items.filter((i) => i.target);
    expect(targets).toHaveLength(1);
    expect(targets[0]!.kind).toBe('field');
  });

  it('names the add button in the caption by its icon, not by its developer key', () => {
    expect(list.items.find((i) => i.target)?.glyph).toBe('plus');
    expect(words(list.caption.parts)).not.toContain('guide');
  });

  it('keeps the sheet\'s full-width "Phone number" row grey, since it is not the screen\'s main action', () => {
    expect(t.steps[5]!.items.some((i) => i.primary)).toBe(false);
  });

  it('says the run is done and counts every placeholder the cloud received once', () => {
    const received = records('plumber-contacts-on.jsonl')
      .filter((r) => r.kind === 'request')
      .map((r) => String(r.received))
      .join('\n');
    const distinct = new Set(received.match(/<[A-Z]+_\d+>/g));
    expect(t.status.kind).toBe('done');
    expect(t.kept).toBe(distinct.size);
  });
});

describe('the twin of the plumber run on the Mate', () => {
  const t = twin('mate-plumber-contacts-on.jsonl');

  it("keeps the Mate's taller screen shape", () => {
    expect(t.steps[0]!.aspect).toBeCloseTo(1280 / 2832, 3);
  });

  it("names a button laid over a field by the field's text, not by its developer key", () => {
    const caption = words(t.steps[5]!.caption.parts);
    expect(caption).toContain('Phone number');
    expect(caption).not.toContain('phone item');
  });

  it('sizes the Contacts title as a title, as on the emulator, though the Mate reports physical pixels', () => {
    const title = t.steps[3]!.items.find((i) => i.kind === 'text' && words(i.parts) === 'Contacts' && i.y < 20);
    expect(title!.font).toBeGreaterThanOrEqual(3);
  });
});

describe('the twin of golden path 1 with the owner approving the IBAN (emulator)', () => {
  const t = twin('pay-invoice-approved-on.jsonl');

  it('draws only Confirm transfer as the main action on the review screen', () => {
    const primary = t.steps[8]!.items.filter((i) => i.primary);
    expect(primary.map((i) => words(i.parts))).toEqual(['Confirm transfer']);
  });

  it('shows the IBAN the agent typed as a tag in the caption, never as its value', () => {
    expect(tags(t.steps[5]!.caption.parts)).toEqual(['<IBAN_1>']);
  });
});

describe('the twin of golden path 1 with Blindfold off', () => {
  const t = twin('pay-invoice-off.jsonl');

  it('marks the run as off, counts nothing as kept on the phone and draws the raw values as text, never as tags', () => {
    expect(t.off).toBe(true);
    expect(t.kept).toBe(0);
    const items = t.steps.flatMap((s) => s.items);
    expect(items.flatMap((i) => tags(i.parts))).toEqual([]);
    expect(items.some((i) => words(i.parts).includes('PL61 1090 1014'))).toBe(true);
  });
});

describe('the twin of the injection run', () => {
  const t = twin('injection-refused.jsonl');

  it('marks the refused paste into the search box as refused, with the IBAN as a tag and never as raw placeholder text', () => {
    const caption = t.steps[3]!.caption;
    expect(caption.tone).toBe('bad');
    expect(tags(caption.parts)).toContain('<IBAN_2>');
    expect(caption.parts.some((p) => 'text' in p && p.text.includes('<IBAN_2>'))).toBe(false);
  });
});

describe('the run status in the header', () => {
  const recs = records('plumber-contacts-on.jsonl');
  const fourth = recs.filter((r) => r.kind === 'request')[3]!;
  const running = recs.slice(0, recs.indexOf(fourth));

  it('shows a run that is still sending requests as running at its newest step', () => {
    expect(twinSession(running, lastAt(running) + 1000)).toMatchObject({ status: { kind: 'running', step: 3 } });
  });

  it('shows a run that went quiet without saying done as stopped, not running forever', () => {
    expect(twinSession(running, lastAt(running) + STALE_MS + 1)).toMatchObject({ status: { kind: 'stopped' } });
  });

  it('shows nothing before the first request arrives', () => {
    expect(twinSession([], 0)).toEqual({ kind: 'none' });
  });
});

describe('what the page keeps of every request', () => {
  const sessions = ['plumber-contacts-on.jsonl', 'mate-plumber-contacts-on.jsonl', 'pay-invoice-approved-on.jsonl', 'injection-refused.jsonl'];

  it("carries every placeholder of every request in the step's full text, so the browser's Find reaches each one", () => {
    for (const name of sessions) {
      const received = records(name).filter((r) => r.kind === 'request').map((r) => String(r.received));
      const t = twin(name);
      expect(t.steps).toHaveLength(received.length);
      received.forEach((text, i) => {
        for (const tag of new Set(text.match(/<[A-Z]+_\d+>/g))) expect(t.steps[i]!.full).toContain(tag);
      });
    }
  });

  it("never shows the planner's thought in a caption, from its reply or from the step notes the phone sends back", () => {
    for (const name of sessions) {
      const recs = records(name);
      const thoughts = recs.flatMap((r) => {
        if (r.kind === 'response') {
          const thought = (r.response as { thought?: unknown } | undefined)?.thought;
          return typeof thought === 'string' && thought ? [thought] : [];
        }
        if (r.kind !== 'request') return [];
        const history = (JSON.parse(String(r.received)).history ?? []) as Array<{ note?: string }>;
        return history.flatMap((h) => (h.note?.includes(' | ') ? [h.note.slice(h.note.indexOf(' | ') + 3)] : []));
      });
      expect(thoughts.length).toBeGreaterThan(0);
      for (const step of twin(name).steps) {
        const caption = words(step.caption.parts);
        for (const thought of thoughts) expect(caption).not.toContain(thought.slice(0, 30));
      }
    }
  });
});

// Golden path 9 run live on the emulator: the owner saved the details of the synthetic specimen ID card (read from its
// photo on the phone), then the agent filled Demo Check-in with them.
describe('the twin of the hotel check-in from the saved ID details', () => {
  const t = twin('checkin-id-details-on.jsonl');
  // The specimen card's values (scripts/e2e/golden.mjs SPECIMEN) in every form a leak could take: whole, each word
  // of four letters or more, and the birth date without dots.
  const specimen = ['LIANA MAREN', 'VOSSBERG', '12.03.1994', 'UTOPIAN', 'L7X4K2P9R', 'Kastanienweg 14, 80331 Musterstadt'];
  const forms = [...specimen, ...specimen.flatMap((v) => v.split(/[\s,]+/).filter((w) => w.length >= 4 && !/^\d+$/.test(w))), '12031994'];

  it('lists each saved detail the cloud received with the label it was saved under and the tag it was sent as', () => {
    expect(t.details.map((d) => d.tag)).toEqual(['<DETAIL_1>', '<DETAIL_2>', '<DETAIL_3>', '<DETAIL_4>', '<DETAIL_5>', '<DETAIL_6>', '<DETAIL_7>']);
    expect(t.details.find((d) => d.tag === '<DETAIL_1>')?.label).toBe('Surname');
  });

  it("draws a saved detail typed into the form with its label, so the judge sees 'Surname' where their surname is", () => {
    const surname = t.steps[5]!.items.flatMap((i) => i.parts).find((p) => 'tag' in p && p.tag === '<DETAIL_1>');
    expect(surname).toMatchObject({ label: 'Surname' });
  });

  it("holds none of the card's values anywhere the panel draws or keeps for the browser's Find", () => {
    const page = JSON.stringify(t).toLowerCase();
    for (const form of forms) expect(page).not.toContain(form.toLowerCase());
  });

  it('lists no saved details for a run that used none', () => {
    expect(twin('plumber-contacts-on.jsonl').details).toEqual([]);
  });
});

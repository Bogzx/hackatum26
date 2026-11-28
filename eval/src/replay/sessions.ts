import { readFileSync, realpathSync } from 'node:fs';
import { basename, join } from 'node:path';
import { buildScreens, context } from '../testset/build';
import { REALDEV_SET } from '../realdev/sets';
import { liveWordList } from '../testset/wordlist';
import type { GoldSpan, GoldType, TestNode, TestScreen } from '../testset/types';
import type { ReplaySession, ReplayStep } from './replay';

export interface Development { screens: TestScreen[]; nodes: TestNode[] }
export function readDevelopment(dir: string): Development {
  const real = realpathSync(dir);
  if (!['realdev', 'devhard'].includes(basename(real))) throw new Error('Only realdev/devhard inputs are allowed');
  const lines = <T>(file: string): T[] => readFileSync(join(real, file), 'utf8').trim().split('\n').map(s => JSON.parse(s));
  return { screens: lines<TestScreen>('screens.jsonl'), nodes: lines<TestNode>('nodes.jsonl').filter(n => n.kind === 'node') };
}

// File order is deterministic, not inferred live chronology. Variants never share memory.
export function groupByApp(data: Development, origin: string): ReplaySession[] {
  const sessions = new Map<string, ReplaySession>();
  for (const screen of data.screens) {
    const variant = /~v\d+$/.exec(screen.screen)?.[0] ?? '';
    const id = `${origin}/${screen.raw.app}${variant}`;
    if (!sessions.has(id)) sessions.set(id, { id, origin, steps: [] });
    sessions.get(id)!.steps.push({ screen, nodes: data.nodes.filter(n => n.screen === screen.screen), phase: 'target' });
  }
  return [...sessions.values()];
}

// Deliberately synthetic: replay a real Contacts name field for every distinct target NAME before the app's
// screens. Transplanting that form into another app supplies a strong slot that those observed screens lack.
// Labels choose the experimental stimulus, NEVER the memory's capture rule. Target bytes are unchanged.
export function warmupSessions(sessions: ReplaySession[], donor: Development): ReplaySession[] {
  const template = donor.screens.find(s => s.screen === 'contact-new-1');
  const templateNodes = donor.nodes.filter(n => n.screen === template?.screen);
  const nameNode = templateNodes.find(n => n.spans.some(g => g.type === 'NAME'));
  if (!template || !nameNode || nameNode.spans.length !== 1 || nameNode.spans[0].value !== nameNode.text) {
    throw new Error('Missing whole-name Contacts donor');
  }
  return sessions.map(session => {
    const names = new Map<string, GoldSpan>();
    for (const step of session.steps) for (const n of step.nodes) for (const g of n.spans) {
      if (g.type === 'NAME') names.set(g.value, g);
    }
    const warmups: ReplayStep[] = [...names.values()].map((g, i) => {
      const screen = `${session.id}/warmup-${i}`;
      const raw = structuredClone(template.raw);
      raw.app = session.steps[0].screen.raw.app;
      raw.nodes.find(n => n.id === nameNode.node)!.text = g.value;
      const nodes = templateNodes.map(n => {
        const isName = n.node === nameNode.node;
        const text = isName ? g.value : n.text;
        return { ...n, id: `${screen}:${n.node}`, screen, app: raw.app, text,
          spans: isName ? [{ ...g, start: 0, end: g.value.length, source: 'replay:synthetic-warmup' }] : structuredClone(n.spans),
          context: context(raw, raw.nodes.find(r => r.id === n.node)!) };
      });
      return { screen: { ...template, screen, raw, note: 'Synthetic same-app Name-field warmup copied from contact-new-1' }, nodes, phase: 'warmup' };
    });
    return { id: `warm/${session.id}`, origin: `synthetic-warmup:${session.origin}`, steps: [...warmups, ...session.steps] };
  });
}

// The exact four sequences from B8 sessions.ts, read-only branch eval/b8-recurrence at b462158.
export const COHERENT = [
  ['chat-jonas', 'e2e-chat-list.json', 'core-chat-thread-jonas.json'],
  ['chat-anna', 'g7-chat-list-anna.json', 'g7-chat-thread-anna.json'],
  ['shop', 'core-shop-review.json', 'testdata-shop-done.json'],
  ['contacts', 'g7-contacts-saved.json', 'g7-r-saved.json'],
];
// Audited synthetic values on these eight dumps, including timestamps/amounts absent from B8's recurrence-only
// inventory. Initials are conservatively private NAMEs; a product price is public, but the order total is private.
const PRIVATE: [GoldType, string[]][] = [
  ['NAME', ['Jonas Weber', 'Maria Nowak', 'Priya Nair', 'Anna (neighbour)', 'Marek Zielinski', 'Lena', 'JW', 'PN']],
  ['ORG', ['Trattoria Sole']],
  ['ADDRESS', ['Lindenstraße 12, 80331 München', 'Landsberger Str. 12']],
  ['PHONE', ['+49 151 2345 6789', '+49 171 3920017', '+49 1514 8273306']],
  ['IBAN', ['DE89 3704 0044 0532 0130 00']],
  ['AMOUNT', ['850.00 EUR', '14.04 EUR']],
  ['DATE', ['26.11. 13:25', '26.11. 15:02', '27.11. 11:25', '27.11. 12:25', '12:25', '11:25', '14:02', '13:02', '12:02', '10:02', 'Friday 19:30']],
];

export function coherentSessions(): ReplaySession[] {
  const onWordList = liveWordList();
  const values = PRIVATE.flatMap(([type, vs]) => vs.map(value => ({ type, value }))).sort((a, b) => b.value.length - a.value.length);
  return COHERENT.map(([id, ...dumps]) => {
    const built = buildScreens({ ...REALDEV_SET, screens: dumps.map(from => ({ screen: from, from, note: 'Unedited coherent development session', edits: [] })) });
    if (built.kind !== 'ok') throw new Error(built.errors.join('\n'));
    const steps: ReplayStep[] = built.screens.map(screen => {
      // These eight dumps have no on-screen keyboard/status text. Score leaf text occurrences on every step,
      // including repeats; no global app/text dedup, because recurrence is the treatment.
      const nodes = screen.raw.nodes.filter(n => n.text.trim().length > 1 && !screen.raw.nodes.some(c => c.parent === n.id));
      return { screen, phase: 'target', nodes: nodes.map(n => {
        const spans: GoldSpan[] = [];
        for (const { type, value } of values) {
          for (let at = n.text.indexOf(value); at >= 0; at = n.text.indexOf(value, at + value.length)) {
            if (spans.some(g => at < g.end && at + value.length > g.start)) continue;
            spans.push({ start: at, end: at + value.length, type, value, source: 'replay:audited-synthetic-dump',
              wordName: type === 'NAME' && onWordList(value), onWordList: onWordList(value) });
          }
        }
        return { kind: 'node', id: `${screen.screen}:${n.id}`, screen: screen.screen, node: n.id, app: screen.raw.app,
          text: n.text, personal: spans.length > 0, spans: spans.sort((a, b) => a.start - b.start), context: context(screen.raw, n) };
      }) };
    });
    return { id: `coherent/${id}`, origin: 'unedited-realdev-dumps', steps };
  });
}

// A controlled contract probe, not part of the benchmark totals: a name in a Name field, then a person row,
// then the identical word on an unrelated harmless Settings row. Existing screen shapes; explicit relabelling.
export function singleWordProbe(data: Development, value = 'Will'): ReplaySession {
  const specs: [string, number, boolean][] = [['contact-new-1', 32, true], ['contact-1', 17, true], ['settings-about', 24, false]];
  const steps: ReplayStep[] = specs.map(([source, node, personal], i) => {
    const original = data.screens.find(s => s.screen === source);
    const gold = data.nodes.find(n => n.screen === source && n.node === node);
    if (!original || !gold) throw new Error('Missing single-word probe source');
    const raw = structuredClone(original.raw);
    const changed = raw.nodes.find(n => n.id === node)!;
    changed.text = value;
    const screen = `single-word-${value}-${i}`;
    const spans: GoldSpan[] = personal ? [{ type: 'NAME', value, start: 0, end: value.length,
      source: 'replay:controlled-single-word', wordName: liveWordList()(value), onWordList: liveWordList()(value) }] : [];
    return { phase: i === 0 ? 'warmup' : 'target', screen: { ...original, screen, raw, note: 'Authored single-word name/UI collision probe' },
      nodes: [{ ...gold, id: `${screen}:${node}`, screen, text: value, personal, spans, context: context(raw, changed) }] };
  });
  return { id: `controlled/single-word-${value}`, origin: 'authored-contract-probe', steps };
}

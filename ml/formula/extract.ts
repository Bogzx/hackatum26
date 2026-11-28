// The candidates the formula decides on, one JSON line each: the words the phone's floor shows and sends to the
// detector (core's candidateSet minus control labels, in scored nodes, encodable: the same set as
// scripts/ml/frozen_candidates.ts), with the slot kind kappa read from the node and never from the word.
//
//   cd eval && npx tsx ../ml/formula/extract.ts --dir <set dir> [--labels] [--history <screens.jsonl>] > out.jsonl
//   cd eval && npx tsx ../ml/formula/extract.ts --dir <set dir> --nodes > kappa.jsonl   (one {id, kappa} per scored
//   node: kappa depends on the node only, so any detector's candidates in that node get it)
//
// Without --labels only the ids of nodes.jsonl are read (so the packet can run on a frozen set without opening its
// labels). With --labels (development sets only) each line also has y = 1 when the candidate overlaps a gold span.
// With --history, each line also has the device evidence of term 2, counted over the history screens of the same app
// (screens the phone saw earlier): kplus = screens on which the word is part of a name core's name memory captures
// (capturedNames: a name-kind input), kminus = screens on which the word is part of a control label (controlLabels).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isInputNode } from '../../core/src/fieldkind';
import { defaultWords, type CommonWords } from '../../core/src/masker';
import { capturedNames } from '../../core/src/memory';
import { candidateSet, controlLabels, encodeCandidate, VOCAB } from '../../core/src/pii-encode';
import type { RawNode, RawScreen } from '../../core/src/result';

// A sentence, as opposed to a label or a control: at least this many words in the node (B10's MIN_PROSE_WORDS).
export const MIN_PROSE_WORDS = 4;

export type Kappa = 'input' | 'prose' | 'row' | 'static';
export const KAPPAS: Kappa[] = ['input', 'prose', 'row', 'static'];

export interface Candidate {
  id: string;
  start: number;
  end: number;
  word: string;
  kappa: Kappa;
  app: string;
  y?: number;
  kplus?: number;
  kminus?: number;
}

function wordCount(text: string): number {
  return Array.from(text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)).length;
}

// The slot kind: what the node is, from role, flags and the length of its text. The candidate word never enters.
export function kappaOf(n: RawNode): Kappa {
  if (isInputNode(n)) return 'input';
  if (wordCount(n.text) >= MIN_PROSE_WORDS) return 'prose';
  if (n.flags.indexOf('clickable') >= 0) return 'row';
  return 'static';
}

export interface Screen {
  screen: string;
  raw: RawScreen;
}

export interface GoldNode {
  id: string;
  spans: { start: number; end: number }[];
}

function lowerWords(text: string): string[] {
  return Array.from(text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)).map((m) => m[0].toLowerCase());
}

// Per app, per word: on how many history screens it is part of a captured name, and of a control label.
export interface Evidence {
  plus: Map<string, Map<string, number>>;
  minus: Map<string, Map<string, number>>;
}

function bump(m: Map<string, Map<string, number>>, app: string, ws: Set<string>): void {
  let per = m.get(app);
  if (per === undefined) {
    per = new Map<string, number>();
    m.set(app, per);
  }
  for (const w of ws) per.set(w, (per.get(w) ?? 0) + 1);
}

export function evidence(history: Screen[], words: CommonWords): Evidence {
  const ev: Evidence = { plus: new Map(), minus: new Map() };
  for (const s of history) {
    if (s.raw.kind !== 'ok') continue;
    bump(ev.plus, s.raw.app, new Set(capturedNames(s.raw, words).flatMap(lowerWords)));
    const labels = controlLabels(s.raw);
    bump(ev.minus, s.raw.app, new Set(s.raw.nodes.filter((n) => labels.has(n.id)).flatMap((n) => lowerWords(n.text))));
  }
  return ev;
}

export function candidates(screens: Screen[], scored: Map<string, GoldNode | null>, ev?: Evidence): Candidate[] {
  const words = defaultWords();
  const out: Candidate[] = [];
  for (const s of screens) {
    if (s.raw.kind !== 'ok') continue;
    const set = candidateSet(s.raw, words);
    const labels = controlLabels(s.raw);
    const byId = new Map<number, RawNode>(s.raw.nodes.map((n) => [n.id, n]));
    set.candidates.forEach((c, i) => {
      const nodeId = set.nodes[i];
      const id = `${s.screen}:${nodeId}`;
      if (!scored.has(id) || labels.has(nodeId) || encodeCandidate(c, words, VOCAB).kind !== 'ok') return;
      const node = byId.get(nodeId);
      if (node === undefined) return;
      // The scorer counts offsets in code points; candidates count UTF-16 units.
      const start = Array.from(c.nodeText.slice(0, c.start)).length;
      const end = start + Array.from(c.text).length;
      const row: Candidate = { id, start, end, word: c.text, kappa: kappaOf(node), app: s.raw.app };
      const gold = scored.get(id);
      if (gold !== null && gold !== undefined) {
        row.y = gold.spans.some((g) => g.start < end && start < g.end) ? 1 : 0;
      }
      if (ev !== undefined) {
        const w = c.text.toLowerCase();
        row.kplus = ev.plus.get(s.raw.app)?.get(w) ?? 0;
        row.kminus = ev.minus.get(s.raw.app)?.get(w) ?? 0;
      }
      out.push(row);
    });
  }
  return out;
}

function jsonLines(path: string): Record<string, unknown>[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => l.trim() !== '')
    .map((l) => JSON.parse(l));
}

export function loadSet(dir: string, withLabels: boolean): { screens: Screen[]; scored: Map<string, GoldNode | null> } {
  const scored = new Map<string, GoldNode | null>();
  for (const n of jsonLines(resolve(dir, 'nodes.jsonl'))) {
    if (n.kind !== 'node') continue;
    const id = n.id as string;
    scored.set(id, withLabels ? { id, spans: n.spans as GoldNode['spans'] } : null);
  }
  const screens = jsonLines(resolve(dir, 'screens.jsonl'))
    .filter((s) => s.kind === 'screen')
    .map((s) => ({ screen: s.screen as string, raw: s.raw as RawScreen }));
  return { screens, scored };
}

function main(args: string[]): void {
  let dir: string | undefined = undefined;
  let labels = false;
  let history: string | undefined = undefined;
  let nodes = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dir') dir = args[++i];
    else if (args[i] === '--labels') labels = true;
    else if (args[i] === '--history') history = args[++i];
    else if (args[i] === '--nodes') nodes = true;
    else throw new Error(`unknown argument ${args[i]}`);
  }
  if (dir === undefined) throw new Error('usage: extract.ts --dir <set dir> [--labels]');
  const { screens, scored } = loadSet(dir, labels);
  if (nodes) {
    let n = 0;
    for (const s of screens) {
      if (s.raw.kind !== 'ok') continue;
      for (const node of s.raw.nodes) {
        const id = `${s.screen}:${node.id}`;
        if (!scored.has(id)) continue;
        console.log(JSON.stringify({ id, kappa: kappaOf(node) }));
        n++;
      }
    }
    console.error(`extract: ${n} scored nodes on ${screens.length} screens`);
    return;
  }
  const ev =
    history === undefined
      ? undefined
      : evidence(
          jsonLines(history)
            .filter((s) => s.kind === 'screen')
            .map((s) => ({ screen: s.screen as string, raw: s.raw as RawScreen })),
          defaultWords(),
        );
  const rows = candidates(screens, scored, ev);
  for (const r of rows) console.log(JSON.stringify(r));
  console.error(`extract: ${rows.length} candidates on ${screens.length} screens`);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}

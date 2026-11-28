// The tree reviewer's features: one candidate (the same set D1 is asked about) -> a fixed vector of int16.
// Every text is read in the encoder's masked view: a word the floor hides is seen as its shape only.
//
// tsx features.ts <screens.jsonl> <out-prefix> <pi.json> [--keep-neg 1.0] [--seed 0]
// Writes <prefix>.x.bin (int16, N x F, little-endian), <prefix>.labels.bin, <prefix>.meta.jsonl (as ids-cli.ts)
// and <prefix>.features.json (names and which columns are categorical).

import { createReadStream, createWriteStream, readFileSync, writeFileSync, WriteStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { CommonWords, defaultWords } from '../../../core/src/masker';
import { RawNode, RawScreen } from '../../../core/src/result';
import { askedCandidates, NodeCandidate } from '../../model/js/src/candidates';
import { fnv1a32, shapeOf, Tok, tokenize } from '../../model/js/src/encode';
import { peersOf, Peers, SIBLING_NAMES, siblingValues, Tree, tree } from './siblings';

export const WORD_BUCKETS = 4096; // hashed vocabulary of the categorical word slots
const ROLE_BUCKETS = 256;
const BAGS: [string, number][] = [['node', 64], ['label', 48], ['neigh', 128], ['title', 32], ['screen', 128]];
const SPAN_TYPES = ['IBAN', 'CARD', 'AMOUNT', 'PHONE', 'EMAIL', 'DATE', 'URL', 'NUM'];
const FLAGS = ['clickable', 'editable', 'checkable', 'scrollable', 'focused', 'selected', 'checked'];
const Q = ['first', 'sent', 'colon', 'in'];
const NEIGHBOURS = 4;

export type Pi = Map<string, number>;

// The columns whose value comes from the name prior.
export function readsPi(name: string): boolean {
  return /(^|_)pi($|_)/.test(name);
}

// '-' is no table, for a model that reads no prior column (predict.ts checks that).
export function loadPi(path: string): Pi {
  if (path === '-') {
    return new Map();
  }
  return new Map(Object.entries(JSON.parse(readFileSync(path, 'utf8')) as Record<string, number>));
}

function bucket(key: string, n: number): number {
  return 1 + (fnv1a32(key) % (n - 1)); // 0 = nothing there
}

// A token as one categorical value: a kept word by its identity, anything else by kind and shape/type/mark.
function tokCat(t: Tok | undefined): number {
  return t === undefined ? 0 : bucket(t.kind + ':' + t.value, WORD_BUCKETS);
}

const clamp = (v: number): number => Math.max(-32768, Math.min(32767, Math.round(v)));

export interface Spec {
  names: string[];
  categorical: number[];
}

// Builds vectors by name; the first vector fixes the column order, later ones must match it.
class Row {
  names: string[] = [];
  cats: number[] = [];
  v: number[] = [];

  num(name: string, value: number): void {
    this.names.push(name);
    this.v.push(clamp(value));
  }

  cat(name: string, value: number): void {
    this.cats.push(this.v.length);
    this.num(name, value);
  }
}

interface NodeInfo {
  node: RawNode;
  toks: Tok[];
  depth: number;
}

interface ScreenInfo {
  byId: Map<number, NodeInfo>;
  order: NodeInfo[]; // nodes with text, in node order
  siblings: Map<number, number[]>; // parent id -> child ids
  words: Map<string, number[]>; // lowercased kept word -> node ids, one per occurrence
  emails: string; // the lowercased e-mail spans of the screen, joined
  width: number;
  height: number;
  inputs: number;
  nW: number;
  nU: number;
  screenBag: Set<number>;
  tree: Tree;
  peers: Map<number, Peers>;
}

function screenInfo(raw: RawScreen, words: CommonWords): ScreenInfo {
  const s: ScreenInfo = { byId: new Map(), order: [], siblings: new Map(), words: new Map(), emails: '', width: 0,
    height: 0, inputs: 0, nW: 0, nU: 0, screenBag: new Set(), tree: tree(raw), peers: new Map() };
  const parents = new Map<number, number>(raw.nodes.map((n) => [n.id, n.parent]));
  const screenSize = BAGS[4][1];
  for (const n of raw.nodes) {
    let depth = 0;
    for (let p = n.parent; p >= 0 && parents.has(p) && depth < raw.nodes.length; p = parents.get(p) as number) {
      depth++;
    }
    const secret = n.flags.indexOf('password') >= 0;
    const info: NodeInfo = { node: n, toks: secret ? [] : tokenize(n.text, words), depth: depth };
    s.byId.set(n.id, info);
    const sib = s.siblings.get(n.parent) ?? [];
    sib.push(n.id);
    s.siblings.set(n.parent, sib);
    if (n.bounds.length >= 4) {
      s.width = Math.max(s.width, n.bounds[2]);
      s.height = Math.max(s.height, n.bounds[3]);
    }
    if (n.flags.indexOf('editable') >= 0) {
      s.inputs++;
    }
    if (n.text.trim().length > 0) {
      s.order.push(info);
    }
    for (const t of info.toks) {
      if (t.kind === 'w') {
        s.nW++;
        const at = s.words.get(t.value) ?? [];
        at.push(n.id);
        s.words.set(t.value, at);
        s.screenBag.add(fnv1a32(t.value) % screenSize);
      } else if (t.kind === 'u') {
        s.nU++;
      } else if (t.kind === 'y' && t.value === 'EMAIL') {
        s.emails += ' ' + n.text.substring(t.start, t.end).toLowerCase();
      }
    }
  }
  return s;
}

function bag(row: Row, which: number, hits: Set<number>): void {
  const [name, size] = BAGS[which];
  for (let i = 0; i < size; i++) {
    row.num('bag_' + name + i, hits.has(i) ? 1 : 0);
  }
}

function bagAdd(hits: Set<number>, toks: Tok[], which: number, skip: number): void {
  const size = BAGS[which][1];
  for (let i = 0; i < toks.length; i++) {
    if (i !== skip && toks[i].kind === 'w') {
      hits.add(fnv1a32(toks[i].value) % size);
    }
  }
}

// pi(w) x 100 for a kept word; PI_NONE for a masked word, a span, a mark or nothing (the word-blind view).
const PI_NONE = -30000;

function piOf(pi: Pi, t: Tok | undefined): number {
  return t === undefined || t.kind !== 'w' ? PI_NONE : clamp(100 * (pi.get(t.value) ?? 0));
}

function featureRow(nc: NodeCandidate, s: ScreenInfo, words: CommonWords, pi: Pi, nCandidates: number): Row {
  const row = new Row();
  const c = nc.candidate;
  const info = s.byId.get(nc.node) as NodeInfo;
  const n = info.node;
  const toks = info.toks;
  const ci = toks.findIndex((t) => t.start === c.start && (t.kind === 'w' || t.kind === 'u'));
  const lower = c.text.toLowerCase();

  // the candidate
  row.cat('cand_word', bucket('w:' + lower, WORD_BUCKETS));
  row.cat('cand_shape', bucket(shapeOf(c.text), ROLE_BUCKETS));
  row.num('cand_len', c.text.length);
  row.num('cand_allcaps', c.text.length > 1 && c.text === c.text.toUpperCase() ? 1 : 0);
  row.num('cand_pi', clamp(100 * (pi.get(lower) ?? 0)));
  row.num('cand_pi_known', pi.has(lower) ? 1 : 0);

  // position in the node text
  row.cat('pos_q', 1 + Q.indexOf(position(c.nodeText, c.start, ci)));
  row.num('pos_index', ci);
  row.num('pos_from_end', toks.length - 1 - ci);
  row.num('pos_chars', c.start);
  row.num('node_chars', c.nodeText.length);
  row.num('node_tokens', toks.length);
  row.num('node_w', toks.filter((t) => t.kind === 'w').length);
  row.num('node_u', toks.filter((t) => t.kind === 'u').length);
  let piSum = 0;
  let piMax = PI_NONE;
  let capsW = 0;
  for (let i = 0; i < toks.length; i++) {
    if (i !== ci && toks[i].kind === 'w') {
      const p = piOf(pi, toks[i]);
      piSum += p;
      piMax = Math.max(piMax, p);
      const ch = c.nodeText.charAt(toks[i].start);
      capsW += ch !== ch.toLowerCase() ? 1 : 0;
    }
  }
  row.num('node_other_pi_sum', piSum);
  row.num('node_other_pi_max', piMax);
  row.num('node_other_caps', capsW);
  for (const type of SPAN_TYPES) {
    row.num('node_span_' + type, toks.filter((t) => t.kind === 'y' && t.value === type).length);
  }
  for (const d of [-3, -2, -1, 1, 2, 3]) {
    const t = toks[ci + d];
    const tag = d < 0 ? 'prev' + -d : 'next' + d;
    row.cat('tok_' + tag, tokCat(t));
    row.num('tok_' + tag + '_pi', piOf(pi, t));
    // a kept word's shape (tok_* carries the identity only)
    row.cat('tok_' + tag + '_shape', t === undefined || (t.kind !== 'w' && t.kind !== 'u') ? 0 :
      bucket(t.kind === 'u' ? t.value : shapeOf(c.nodeText.substring(t.start, t.end)), ROLE_BUCKETS));
  }
  row.cat('tok_first', tokCat(toks[0]));
  row.cat('tok_last', tokCat(toks[toks.length - 1]));

  // structure
  row.cat('st_role', bucket(c.role.toLowerCase(), ROLE_BUCKETS));
  row.cat('st_parent_role', c.parentRole.length > 0 ? bucket(c.parentRole.toLowerCase(), ROLE_BUCKETS) : 0);
  for (const f of FLAGS) {
    row.num('st_flag_' + f, c.flags.indexOf(f) >= 0 ? 1 : 0);
  }
  row.num('st_parent_clickable', c.parentFlags.indexOf('clickable') >= 0 ? 1 : 0);
  row.num('st_parent_scrollable', c.parentFlags.indexOf('scrollable') >= 0 ? 1 : 0);
  row.cat('st_field_kind', c.fieldKind.length > 0 ? bucket(c.fieldKind, ROLE_BUCKETS) : 0);
  const grand = s.byId.get(s.byId.get(n.parent)?.node.parent ?? -1);
  row.cat('tree_grand_role', grand === undefined ? 0 : bucket(grand.node.role.toLowerCase(), ROLE_BUCKETS));
  row.num('tree_depth', info.depth);
  const sib = s.siblings.get(n.parent) ?? [];
  row.num('tree_siblings', sib.length);
  row.num('tree_sibling_index', sib.indexOf(n.id));
  row.num('tree_children', (s.siblings.get(n.id) ?? []).length);
  row.num('tree_same_role_siblings', sib.filter((id) => s.byId.get(id)?.node.role === n.role).length);
  const b = n.bounds.length >= 4 && s.width > 0 && s.height > 0 ? n.bounds : undefined;
  row.num('geo_x1', b ? (1000 * b[0]) / s.width : -1);
  row.num('geo_y1', b ? (1000 * b[1]) / s.height : -1);
  row.num('geo_w', b ? (1000 * (b[2] - b[0])) / s.width : -1);
  row.num('geo_h', b ? (1000 * (b[3] - b[1])) / s.height : -1);

  // label and hint
  const label = tokenize(c.label, words).filter((t) => t.kind !== 'o');
  const hint = tokenize(n.hint, words).filter((t) => t.kind !== 'o');
  for (let i = 0; i < 3; i++) {
    row.cat('label_' + i, tokCat(label[i]));
  }
  row.cat('label_last', tokCat(label[label.length - 1]));
  row.num('label_tokens', label.length);
  for (let i = 0; i < 2; i++) {
    row.cat('hint_' + i, tokCat(hint[i]));
  }
  row.cat('hint_last', tokCat(hint[hint.length - 1]));

  // the neighbouring text nodes (two before, two after, as candidates.ts picks them) with their roles
  const at = s.order.indexOf(info);
  const before: NodeInfo[] = [];
  const after: NodeInfo[] = [];
  for (let i = at - 1; i >= 0 && before.length < 2; i--) {
    if (!related(s.order[i].node, n, s)) {
      before.push(s.order[i]);
    }
  }
  for (let i = at + 1; i < s.order.length && after.length < 2; i++) {
    if (!related(s.order[i].node, n, s)) {
      after.push(s.order[i]);
    }
  }
  const slots = [before[1], before[0], after[0], after[1]];
  const neighBag = new Set<number>();
  for (let j = 0; j < NEIGHBOURS; j++) {
    const o = slots[j];
    const tag = ['b2', 'b1', 'a1', 'a2'][j];
    const t = o === undefined ? [] : o.toks.filter((x) => x.kind !== 'o');
    row.cat('nb_' + tag + '_role', o === undefined ? 0 : bucket(o.node.role.toLowerCase(), ROLE_BUCKETS));
    row.num('nb_' + tag + '_clickable', o !== undefined && o.node.flags.indexOf('clickable') >= 0 ? 1 : 0);
    row.num('nb_' + tag + '_same_parent', o !== undefined && o.node.parent === n.parent ? 1 : 0);
    row.num('nb_' + tag + '_tokens', t.length);
    row.cat('nb_' + tag + '_first', tokCat(t[0]));
    row.cat('nb_' + tag + '_second', tokCat(t[1]));
    row.cat('nb_' + tag + '_last', tokCat(t[t.length - 1]));
    row.num('nb_' + tag + '_pi', piOf(pi, t[0]));
    row.num('nb_' + tag + '_dy', o !== undefined && b !== undefined && o.node.bounds.length >= 4 ?
      (1000 * (o.node.bounds[1] - b[1])) / s.height : -30000);
    bagAdd(neighBag, t, 2, -1);
  }

  // the screen gist
  const title = tokenize(c.gist.title, words).filter((t) => t.kind === 'w');
  row.cat('gist_t0', tokCat(title[0]));
  row.cat('gist_t1', tokCat(title[1]));
  for (const type of SPAN_TYPES) {
    row.num('gist_has_' + type, c.gist.types.indexOf(type) >= 0 ? 1 : 0);
  }
  row.num('screen_nodes', s.byId.size);
  row.num('screen_text_nodes', s.order.length);
  row.num('screen_inputs', s.inputs);
  row.num('screen_candidates', nCandidates);
  row.num('screen_masked_share', s.nW + s.nU > 0 ? (1000 * s.nU) / (s.nW + s.nU) : 0);

  // the same string elsewhere on the screen
  const occ = s.words.get(lower) ?? [];
  const others = occ.filter((id) => id !== n.id).map((id) => (s.byId.get(id) as NodeInfo).node);
  row.num('same_total', occ.length);
  row.num('same_in_node', occ.length - others.length);
  row.num('same_other_nodes', others.length);
  row.num('same_other_clickable', others.filter((o) => o.flags.indexOf('clickable') >= 0).length);
  row.num('same_other_input', others.filter((o) => o.flags.indexOf('editable') >= 0).length);
  row.num('same_other_alone', others.filter((o) => o.text.trim().toLowerCase() === lower).length);
  row.num('same_other_role', others.filter((o) => o.role !== n.role).length);
  row.num('same_in_title', title.some((t) => t.value === lower) ? 1 : 0);
  row.num('same_in_email', lower.length > 2 && s.emails.indexOf(lower) >= 0 ? 1 : 0);

  // the same slot of the sibling rows
  const peers = s.peers.get(n.id) ?? peersOf(n, s.tree);
  s.peers.set(n.id, peers);
  const values = siblingValues(n, toks, ci, peers, (id) => (s.byId.get(id) as NodeInfo).toks);
  values.forEach((v, i) => row.num(SIBLING_NAMES[i], v));

  // hashed bags of the kept words around the candidate
  const nodeBag = new Set<number>();
  bagAdd(nodeBag, toks, 0, ci);
  bag(row, 0, nodeBag);
  const labelBag = new Set<number>();
  bagAdd(labelBag, label, 1, -1);
  bagAdd(labelBag, hint, 1, -1);
  bag(row, 1, labelBag);
  bag(row, 2, neighBag);
  const titleBag = new Set<number>();
  bagAdd(titleBag, title, 3, -1);
  bag(row, 3, titleBag);
  bag(row, 4, s.screenBag);
  return row;
}

function related(a: RawNode, b: RawNode, s: ScreenInfo): boolean {
  if (a.id === b.id) {
    return true;
  }
  const up = (from: RawNode, to: number): boolean => {
    let p = from.parent;
    for (let hops = 0; hops < s.byId.size && p >= 0; hops++) {
      if (p === to) {
        return true;
      }
      p = s.byId.get(p)?.node.parent ?? -1;
    }
    return false;
  };
  return up(a, b.id) || up(b, a.id);
}

// The encoder's position class: first token, after a sentence end, after a colon, or inside.
function position(text: string, start: number, index: number): string {
  let k = start - 1;
  while (k >= 0 && text.charAt(k).trim().length === 0) {
    k--;
  }
  if (index === 0 || k < 0) {
    return 'first';
  }
  const ch = text.charAt(k);
  if ('.!?'.indexOf(ch) >= 0) {
    return 'sent';
  }
  return ch === ':' ? 'colon' : 'in';
}

export interface ScreenRows {
  candidates: NodeCandidate[];
  rows: number[][];
  spec: Spec;
}

export function screenRows(raw: RawScreen, words: CommonWords, pi: Pi): ScreenRows {
  const candidates = askedCandidates(raw, words);
  const info = candidates.length > 0 ? screenInfo(raw, words) : undefined;
  const rows: number[][] = [];
  let spec: Spec = { names: [], categorical: [] };
  for (const nc of candidates) {
    const r = featureRow(nc, info as ScreenInfo, words, pi, candidates.length);
    rows.push(r.v);
    spec = { names: r.names, categorical: r.cats };
  }
  return { candidates: candidates, rows: rows, spec: spec };
}

interface Value {
  node: number;
  start: number; // code points
  end: number;
  type: string;
}

interface ScreenRecord {
  screen: string;
  template?: string;
  lang?: string;
  raw?: RawScreen;
  values?: Value[];
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

// mulberry32, as ids-cli.ts, so negative sampling is repeatable.
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function write(ws: WriteStream, buf: Buffer): Promise<void> {
  return new Promise((resolve) => {
    if (ws.write(buf)) {
      resolve();
    } else {
      ws.once('drain', () => resolve());
    }
  });
}

async function main(): Promise<void> {
  const [input, prefix, piPath] = process.argv.slice(2, 5);
  const keepNeg = Number(arg('--keep-neg', '1.0'));
  const rand = rng(Number(arg('--seed', '0')));
  const words = defaultWords();
  const pi = loadPi(piPath);
  const x = createWriteStream(prefix + '.x.bin');
  const labels = createWriteStream(prefix + '.labels.bin');
  const meta = createWriteStream(prefix + '.meta.jsonl');
  let spec: Spec | undefined = undefined;
  let n = 0;
  let pos = 0;
  const lines = createInterface({ input: createReadStream(input), crlfDelay: Infinity });
  for await (const line of lines) {
    if (line.trim().length === 0) {
      continue;
    }
    const rec = JSON.parse(line) as ScreenRecord;
    if (rec.raw === undefined) {
      continue;
    }
    const values = rec.values ?? [];
    const sr = screenRows(rec.raw, words, pi);
    const xBuf: number[] = [];
    const labBuf: number[] = [];
    let metaOut = '';
    for (let i = 0; i < sr.candidates.length; i++) {
      const c = sr.candidates[i].candidate;
      const node = sr.candidates[i].node;
      const s = Array.from(c.nodeText.substring(0, c.start)).length;
      const end = s + Array.from(c.text).length;
      let type = '';
      for (const v of values) {
        if (v.node === node && v.start < end && s < v.end) {
          type = v.type;
          break;
        }
      }
      const label = type.length > 0 ? 1 : 0;
      if (label === 0 && keepNeg < 1 && rand() >= keepNeg) {
        continue;
      }
      for (const v of sr.rows[i]) {
        xBuf.push(v);
      }
      labBuf.push(label);
      pos += label;
      n++;
      metaOut += JSON.stringify({ screen: rec.screen, node: node, start: s, end: end, word: c.text, type: type,
        template: rec.template ?? '', lang: rec.lang ?? '' }) + '\n';
    }
    spec = sr.candidates.length > 0 ? sr.spec : spec;
    await write(x, Buffer.from(new Int16Array(xBuf).buffer));
    await write(labels, Buffer.from(new Uint8Array(labBuf).buffer));
    await write(meta, Buffer.from(metaOut));
  }
  for (const ws of [x, labels, meta]) {
    await new Promise<void>((resolve) => ws.end(() => resolve()));
  }
  writeFileSync(prefix + '.features.json', JSON.stringify(spec ?? { names: [], categorical: [] }));
  process.stdout.write(`${n} candidates (${pos} personal), ${spec?.names.length ?? 0} features\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}

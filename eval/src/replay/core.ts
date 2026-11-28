// Snapshot a committed core revision under this harness cache; never modify the source checkout.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { CommonWords } from '../../../core/src/masker';
import type { RawScreen } from '../../../core/src/result';
import type { PiiCandidate } from '../../../core/src/ports';
import type { Screen } from '../../../core/src/wire';
import type { Vault } from '../../../core/src/vault';
import { alignMasked, type Aligned } from '../testset/floor';
import type { Capture, NameMemory } from './memory';
import type { ReplayOptions } from './replay';

type MemoryWords = CommonWords & { withRemembered(names: string[]): MemoryWords };
type Candidate = PiiCandidate & { remembered?: boolean };
interface MemoryApi { MAX_NAMES: number; capturedNames(raw: RawScreen, words: MemoryWords): string[]; mergeNames(known: string[], added: string[], cap: number): string[] }
interface MaskerApi { defaultWords(): MemoryWords; maskScreenWith(raw: RawScreen, vault: Vault, words: MemoryWords, personal: Map<number, number[]>, controls: Set<number>): Screen }
interface EncoderApi {
  VOCAB: number;
  controlLabels(raw: RawScreen): Set<number>;
  candidateSet(raw: RawScreen, words: MemoryWords): { candidates: Candidate[]; nodes: number[] };
  candidateKeys(c: Candidate, words: MemoryWords): { kind: string; keys?: string[] };
  encodeCandidate(c: Candidate, words: MemoryWords, vocab: number): { kind: string; ids?: number[] };
}
export async function loadCore(root: string, revision = 'HEAD') {
  root = resolve(root);
  const git = (args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const commit = git(['rev-parse', '--verify', '--end-of-options', `${revision}^{commit}`]);
  const files = git(['ls-tree', '-r', '--name-only', commit, '--', 'core/src', 'core/test/fixtures/pii-encode-memory.json']).split('\n');
  const snapshot = join(import.meta.dirname, '.cache', 'core', commit);
  const hashes = files.map(file => {
    const contents = execFileSync('git', ['show', `${commit}:${file}`], { cwd: root });
    const target = join(snapshot, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, contents);
    return { file, sha256: createHash('sha256').update(contents).digest('hex') };
  });
  const fingerprint = () => files.map(file => ({ file, sha256: createHash('sha256').update(readFileSync(join(snapshot, file))).digest('hex') }));
  const mod = (file: string) => import(pathToFileURL(join(snapshot, 'core/src', file)).href);
  const memoryApi = await mod('memory.ts') as MemoryApi;
  const masker = await mod('masker.ts') as MaskerApi;
  const encoder = await mod('pii-encode.ts') as EncoderApi;
  const fields = await mod('fieldkind.ts') as typeof import('../../../core/src/fieldkind');
  const { Vault: CoreVault } = await mod('vault.ts') as { Vault: new () => Vault };
  const baseWords = masker.defaultWords();
  if (typeof baseWords.withRemembered !== 'function') throw new Error('Core lacks remembered-name support');
  const golden = JSON.parse(readFileSync(join(snapshot, 'core/test/fixtures/pii-encode-memory.json'), 'utf8')) as {
    nodeText: string; remembered: string[]; keys: string[]; ids: number[]; vocab: number;
  };
  const goldenRaw: RawScreen = { kind: 'ok', app: 'org.example.chat', nodes: [
    { id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 360, 720], flags: [], parent: -1 },
    { id: 1, role: 'Text', text: golden.nodeText, hint: '', bounds: [0, 40, 360, 80], flags: [], parent: 0 },
  ] };
  const goldenWords = baseWords.withRemembered(golden.remembered);
  const goldenCandidate = encoder.candidateSet(goldenRaw, goldenWords).candidates[0];
  const keys = encoder.candidateKeys(goldenCandidate, goldenWords);
  const ids = encoder.encodeCandidate(goldenCandidate, goldenWords, golden.vocab);
  if (keys.kind !== 'ok' || ids.kind !== 'ok' || JSON.stringify(keys.keys) !== JSON.stringify(golden.keys) ||
    JSON.stringify(ids.ids) !== JSON.stringify(golden.ids)) throw new Error('Core m:name golden vector mismatch');
  class CoreMemory implements NameMemory {
    private known: string[] = [];
    names() { return this.known.slice(); }
    capture(raw: RawScreen): Capture[] {
      const lower = new Set(this.known.map(n => n.toLowerCase()));
      const fresh = memoryApi.capturedNames(raw, baseWords.withRemembered(this.known)).filter(n => !lower.has(n.toLowerCase()));
      // TaskRun's in-task merge; persistence limits/owner secrets are separate integration concerns.
      this.known = memoryApi.mergeNames(this.known, fresh, memoryApi.MAX_NAMES + this.known.length);
      return fresh.map(name => ({ name, node: raw.nodes.find(n => n.text.trim().split(' ').filter(Boolean).join(' ') === name)?.id ?? -1, reason: 'core.capturedNames' }));
    }
    spans(_text: string): [number, number][] { throw new Error('Core membership requires the full raw screen'); }
  }
  function hidden(raw: RawScreen, known: string[]): Map<number, Aligned> {
    const vault = new CoreVault();
    const masked = masker.maskScreenWith(raw, vault, baseWords.withRemembered(known), new Map(), encoder.controlLabels(raw));
    return new Map(raw.nodes.map(n => [n.id, alignMasked(n.text, masked.nodes.find(m => m.id === n.id)!.text, handle => {
      const hit = vault.lookup(handle);
      return hit.kind === 'ok' ? hit.entry.value : '';
    })]));
  }
  function candidates(raw: RawScreen, memory: NameMemory) {
    const words = baseWords.withRemembered(memory.names());
    const set = encoder.candidateSet(raw, words);
    const controls = encoder.controlLabels(raw);
    return set.candidates.flatMap((c, i) => {
      if (controls.has(set.nodes[i])) return [];
      const keys = encoder.candidateKeys(c, words), ids = encoder.encodeCandidate(c, words, encoder.VOCAB);
      if (keys.kind !== 'ok' || ids.kind !== 'ok') throw new Error('Core candidate encoding failed');
      return [{ node: set.nodes[i], start: c.start, end: c.start + c.text.length, remembered: c.remembered === true, keys: keys.keys!, ids: ids.ids! }];
    });
  }
  const options: ReplayOptions = {
    captureTiming: 'before', floor: raw => hidden(raw, []), mask: (raw, memory) => hidden(raw, memory.names()), candidates,
    membership: (raw, memory) => {
      const out = new Map<number, [number, number][]>();
      for (const c of candidates(raw, memory)) if (c.remembered) {
        if (!out.has(c.node)) out.set(c.node, []);
        out.get(c.node)!.push([c.start, c.end]);
      }
      return out;
    },
    strongSlot: (node, raw) => fields.isInputNode(node) && fields.classifyField(node, raw) === 'name',
  };
  return { create: () => new CoreMemory(), options, implementation: `core:${commit}:capture-before-mask`,
    source: { root: relative(resolve(import.meta.dirname, '../../..'), root) || '.', commit,
      snapshot: relative(resolve(import.meta.dirname, '../../..'), snapshot), hashes, goldenVerified: true },
    assertUnchanged: () => { if (JSON.stringify(fingerprint()) !== JSON.stringify(hashes)) throw new Error('Core source changed during replay'); },
  };
}

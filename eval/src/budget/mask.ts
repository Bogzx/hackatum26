// An eval-only intervention at the planner boundary, after core has masked the screen.
import { createHash } from 'node:crypto';
import type { Canary } from '../../../core/src/eval/leak';
import type { HandleInfo, PlanRequest } from '../../../core/src/wire';

const TOKENS = /<[A-Z]+_\d+>|\p{L}[\p{L}\p{M}'’\-]*/gu;
const HANDLES = /<[A-Z]+_\d+>/g;

interface Occurrence {
  key: string;
  node: number;
  field: 'text' | 'hint';
  start: number;
  end: number;
  word: string;
  rank: string;
}

export interface MaskStats {
  step: number;
  app: string;
  percent: number;
  eligible: number;
  excludedPrivate: number;
  hidden: number;
  actualPercent: number;
  selected: string[];
}

export class HarmlessMask {
  private readonly privateWords: Set<string>;
  private readonly values = new Map<string, string>();
  private readonly byWord = new Map<string, string>();
  private readonly infos: HandleInfo[] = [];

  constructor(readonly percent: number, readonly seed: number, privateValues: Canary[]) {
    if (!Number.isFinite(percent) || percent < 0 || percent > 100 || !Number.isSafeInteger(seed)) {
      throw new Error('percent must be 0..100 and seed must be a safe integer');
    }
    // Conservative ground truth: even an isolated fragment of a known private value is ineligible.
    // This also excludes a harmless use of that word elsewhere; report the excluded denominator.
    this.privateWords = new Set(privateValues.flatMap((v) =>
      [...v.value.matchAll(TOKENS)].map((m) => m[0].toLowerCase())));
  }

  apply(input: PlanRequest): { request: PlanRequest; stats: MaskStats } {
    if (input.blindfold !== 'on') throw new Error('the budget intervention requires Blindfold on');
    const candidates: Occurrence[] = [];
    let excludedPrivate = 0;
    for (const node of input.screen.nodes) {
      for (const field of ['text', 'hint'] as const) {
        for (const match of node[field].matchAll(TOKENS)) {
          const word = match[0];
          if (word.startsWith('<')) continue;
          if (this.privateWords.has(word.toLowerCase())) {
            excludedPrivate++;
            continue;
          }
          const key = JSON.stringify([input.screen.app, node.id, field, match.index, word]);
          candidates.push({
            key, node: node.id, field, start: match.index, end: match.index + word.length, word,
            rank: createHash('sha256').update(`${this.seed}:${key}`).digest('hex'),
          });
        }
      }
    }
    candidates.sort((a, b) => a.rank.localeCompare(b.rank) || a.key.localeCompare(b.key));
    // Exact cardinality per screen, rounded down. The same seed gives nested sets across k.
    const selected = candidates.slice(0, Math.floor(candidates.length * this.percent / 100));
    const request = structuredClone(input);
    for (const item of selected) {
      if (!this.byWord.has(item.word)) {
        // A disjoint namespace for this short-lived simulator session. Fail on any collision.
        const handle = `<TEXT_${1_000_000_000 + this.values.size}>`;
        this.byWord.set(item.word, handle);
        this.values.set(handle, item.word);
        this.infos.push({ handle, type: 'TEXT', originApp: input.screen.app, source: 'rule' });
      }
    }
    if (input.handles.some((h) => this.values.has(h.handle))) throw new Error('supplemental handle collision');
    for (const node of request.screen.nodes) {
      for (const field of ['text', 'hint'] as const) {
        const spans = selected.filter((c) => c.node === node.id && c.field === field).sort((a, b) => b.start - a.start);
        for (const span of spans) {
          node[field] = node[field].slice(0, span.start) + this.byWord.get(span.word)! + node[field].slice(span.end);
        }
      }
    }
    request.handles.push(...this.infos);
    return {
      request,
      stats: {
        step: input.step, app: input.screen.app, percent: this.percent, eligible: candidates.length,
        excludedPrivate, hidden: selected.length,
        actualPercent: candidates.length === 0 ? 0 : 100 * selected.length / candidates.length,
        selected: selected.map((c) => c.key),
      },
    };
  }

  // Only these ground-truth harmless words are restored locally before core validates a type action.
  // Core's genuine private handles still go through its unchanged vault and sink policy.
  restore(text: string): string {
    return text.replace(HANDLES, (handle) => this.values.get(handle) ?? handle);
  }
}
